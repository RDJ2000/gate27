/**
 * Local extraction. Reads GATE question-paper and answer-key PDFs from a folder and writes, on this machine only:
 *   local-data/<paperId>/paper.json   regions + keys + tags + hash   (the only file the app imports; no text or images)
 *   local-data/<paperId>/text.json    question text               (local only, used for auto-tagging and checks)
 *   local-data/<paperId>/crops/Qn.png rendered question images    (local only, for checking boundaries)
 *   local-data/_report.txt            what was found and what needs attention
 *
 * Usage: npx tsx scripts/extract.mts "<folder with PDFs>" [--out local-data] [--map map.json] [--only 2024-cs1] [--no-crops]
 * Nothing is uploaded; nothing leaves this machine.
 */
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { createCanvas } from "@napi-rs/canvas";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { PAPERS } from "../src/core/plan/generate.ts";
import { defaultsFor, type PaperFormat } from "../src/core/papers.ts";
import { suggestQuestions, type PageText, type TextItem } from "../src/core/suggest.ts";
import { textInRegion, toTextItems } from "../src/core/pdftext.ts";
import { parseKeyItems, validateKey, type KeyItem, type KeyRow } from "../src/core/keyparse.ts";
import { autoTag } from "../src/core/autotag.ts";
import { stitchLayout, type Region } from "../src/core/regions.ts";

// ---------- args ----------
const args = process.argv.slice(2);
const flag = (n: string) => args.includes(`--${n}`);
const opt = (n: string) => {
  const i = args.indexOf(`--${n}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const folder = args.find((a, i) => !a.startsWith("--") && (i === 0 || !args[i - 1].startsWith("--")));
if (!folder) {
  console.error('Usage: npx tsx scripts/extract.mts "<folder with PDFs>" [--out local-data] [--map map.json] [--only 2024-cs1] [--no-crops]');
  process.exit(1);
}
const outDir = path.resolve(opt("out") ?? "local-data");
const only = opt("only");
const noCrops = flag("no-crops");
const mapFile = opt("map");
const overrides: Record<string, { paperId?: string; role?: "paper" | "key" }> = mapFile ? JSON.parse(fs.readFileSync(mapFile, "utf8")) : {};

// ---------- pdf helpers ----------
type Doc = Awaited<ReturnType<typeof getDocument>["promise"]>;
async function open(file: string): Promise<{ doc: Doc; bytes: Buffer }> {
  const bytes = fs.readFileSync(file);
  const doc = await getDocument({ data: new Uint8Array(bytes), useSystemFonts: true, verbosity: 0 }).promise;
  return { doc, bytes };
}
async function pageTexts(doc: Doc): Promise<PageText[]> {
  const pages: PageText[] = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const v = page.getViewport({ scale: 1 });
    pages.push({ page: p, items: toTextItems((await page.getTextContent()).items as never, v.width, v.height) });
  }
  return pages;
}

// ---------- classify files ----------
interface FileInfo {
  file: string;
  name: string;
  role: "paper" | "key";
  year: number | null;
  set: number | null;
  paperId: string | null;
  pageCount: number;
  firstText: string;
}

const INSTITUTE_YEAR: Record<string, number> = { "IISc Bengaluru": 2024, "IIT Kanpur": 2023, "IIT Kharagpur": 2022 };

function yearFrom(name: string, text: string): number | null {
  const m1 = /(20[12]\d)/.exec(name);
  if (m1) return Number(m1[1]);
  const m2 = /CS[12](\d\d)S\d/i.exec(name);
  if (m2) return 2000 + Number(m2[1]);
  const m3 = /GATE\s*(20[12]\d)/i.exec(text);
  if (m3) return Number(m3[1]);
  for (const [k, y] of Object.entries(INSTITUTE_YEAR)) if (text.includes(k)) return y;
  return null;
}
function setFrom(name: string, text: string): number | null {
  const m = /\(CS([12])\)/i.exec(text) ?? /Set[\s_-]*([12])\b/i.exec(name) ?? /(?:^|[^a-z])CS[\s_-]?([12])(?!\d{3})/i.exec(name) ?? /Information Technology Set ([12])/i.exec(text) ?? /Technology\s+([12])\s*\(CS/i.exec(text);
  return m ? Number(m[1]) : null;
}
function idFor(year: number | null, set: number | null): string | null {
  if (!year) return null;
  const c = PAPERS.filter((p) => p.startsWith(String(year)));
  if (c.length === 1) return c[0];
  if (c.length > 1 && set) return c.find((p) => p.endsWith(String(set))) ?? null;
  return null;
}

const pdfFiles = fs.readdirSync(folder).filter((f) => /\.pdf$/i.test(f)).sort();
const infos: FileInfo[] = [];
for (const name of pdfFiles) {
  const full = path.join(folder, name);
  const { doc } = await open(full);
  const p1 = (await pageTexts({ numPages: 1, getPage: (n: number) => doc.getPage(n) } as never))[0];
  const firstText = p1.items.map((i) => i.str).join(" ").replace(/\s+/g, " ");
  const isKey = /Q\.\s*No\./i.test(firstText) && /Session/i.test(firstText) && doc.numPages <= 4;
  const ov = overrides[name] ?? {};
  const role = ov.role ?? (isKey ? "key" : "paper");
  const year = ov.paperId ? Number(ov.paperId.slice(0, 4)) : yearFrom(name, firstText);
  const set = setFrom(name, firstText);
  infos.push({ file: full, name, role, year, set, paperId: ov.paperId ?? idFor(year, set), pageCount: doc.numPages, firstText });
  await doc.loadingTask.destroy();
}

// Pair keys without a resolved id with papers that still lack a key, by set number.
const papers = infos.filter((i) => i.role === "paper");
const keys = infos.filter((i) => i.role === "key");
for (const k of keys.filter((k) => !k.paperId)) {
  const cand = papers.filter((p) => p.paperId && !keys.some((o) => o.paperId === p.paperId) && (k.set === null || p.set === k.set));
  if (cand.length === 1) k.paperId = cand[0].paperId;
}

const report: string[] = [];
const log = (s: string) => {
  console.log(s);
  report.push(s);
};
log(`File mapping (edit with --map if wrong):`);
for (const i of infos) log(`  ${i.role.padEnd(5)} ${i.paperId ?? "??"}  <- ${i.name}  (${i.pageCount} pages)`);

// ---------- build ----------
fs.mkdirSync(outDir, { recursive: true });
let okCount = 0;
for (const p of papers) {
  if (!p.paperId) {
    log(`\nSKIP ${p.name}: could not tell which paper this is. Add it to a --map file.`);
    continue;
  }
  if (only && p.paperId !== only) continue;
  const id = p.paperId;
  const format: PaperFormat = Number(id.slice(0, 4)) <= 2020 ? "ga-cs" : "q65";
  const keyInfo = keys.find((k) => k.paperId === id);
  const issues: string[] = [];
  log(`\n=== ${id} (${format}) <- ${p.name}${keyInfo ? ` + ${keyInfo.name}` : " (NO KEY FILE)"}`);

  const { doc, bytes } = await open(p.file);
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  const pages = await pageTexts(doc);
  const suggestions = suggestQuestions(pages, format);
  const found = new Set(suggestions.map((s) => s.number));
  for (let n = 1; n <= 65; n++) if (!found.has(n)) issues.push(`no boundary found for Q${n}`);
  if (suggestions.length > 65) issues.push(`found ${suggestions.length} questions (>65)`);

  // key
  let keyRows: KeyRow[] = [];
  if (keyInfo) {
    const { doc: kd } = await open(keyInfo.file);
    const items: KeyItem[] = [];
    for (const pg of await pageTexts(kd)) for (const it of pg.items) items.push({ str: it.str, x: it.x, y: it.y, page: pg.page });
    const parsed = parseKeyItems(items);
    keyRows = parsed.rows;
    issues.push(...parsed.issues, ...validateKey(parsed.rows).map((m) => `key: ${m}`));
    await kd.loadingTask.destroy();
  } else issues.push("no answer key file found");

  // questions
  const outPaper = path.join(outDir, id);
  fs.mkdirSync(path.join(outPaper, "crops"), { recursive: true });
  const textByNumber: Record<number, string> = {};
  const questions: unknown[] = [];
  const pageItems = new Map<number, TextItem[]>(pages.map((pg) => [pg.page, pg.items]));
  const canvasCache = new Map<number, ReturnType<typeof createCanvas>>();
  const scale = 2;
  const renderPage = async (n: number) => {
    const hit = canvasCache.get(n);
    if (hit) return hit;
    const page = await doc.getPage(n);
    const vp = page.getViewport({ scale });
    const canvas = createCanvas(Math.floor(vp.width), Math.floor(vp.height));
    await page.render({ canvas: canvas as never, canvasContext: canvas.getContext("2d") as never, viewport: vp }).promise;
    canvasCache.set(n, canvas);
    if (canvasCache.size > 3) canvasCache.delete(canvasCache.keys().next().value as number);
    return canvas;
  };

  let tagged = 0;
  let confSum = 0;
  for (const s of suggestions.filter((x) => x.number <= 65)) {
    const key = keyRows.find((r) => r.number === s.number);
    const def = defaultsFor(format, s.number);
    const type = key?.type ?? "MCQ";
    const section = key?.section ?? def.section;
    const marks = key?.marks ?? def.marks;
    if (key && (key.marks !== def.marks || key.section !== def.section)) issues.push(`Q${s.number}: key says ${key.section}/${key.marks} marks, layout default is ${def.section}/${def.marks}`);

    const text = s.regions.map((r) => textInRegion(pageItems.get(r.page) ?? [], r)).join("\n");
    textByNumber[s.number] = text;
    if (text.replace(/\s/g, "").length < 15) issues.push(`Q${s.number}: very little text found in its region`);
    const tag = autoTag(text, section);
    if (tag) {
      tagged++;
      confSum += tag.confidence;
    }
    questions.push({
      number: s.number,
      ...(def.label ? { label: def.label } : {}),
      section,
      marks,
      type,
      regions: s.regions.map((r: Region) => ({ page: r.page, x: round(r.x), y: round(r.y), w: round(r.w), h: round(r.h) })),
      key: key?.key ?? null,
      subject: tag?.subject ?? null,
      topic: tag?.topic ?? null,
      tagConfidence: tag?.confidence,
    });

    if (!noCrops) {
      const sizes = new Map<number, { width: number; height: number }>();
      for (const r of s.regions) {
        const v = (await doc.getPage(r.page)).getViewport({ scale });
        sizes.set(r.page, { width: Math.floor(v.width), height: Math.floor(v.height) });
      }
      const layout = stitchLayout(s.regions, (pg) => sizes.get(pg)!, 8);
      const out = createCanvas(Math.max(1, layout.width), Math.max(1, layout.height));
      const ctx = out.getContext("2d");
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, out.width, out.height);
      for (const part of layout.parts) {
        const src = await renderPage(part.region.page);
        ctx.drawImage(src, part.src.x, part.src.y, part.src.w, part.src.h, part.dest.x, part.dest.y, part.src.w, part.src.h);
      }
      fs.writeFileSync(path.join(outPaper, "crops", `Q${s.number}.png`), out.toBuffer("image/png"));
    }
  }

  // key rows with no question found
  for (const r of keyRows) if (!found.has(r.number)) issues.push(`key has Q${r.number} but no boundary was found`);

  const importFile = {
    version: 1,
    paperId: id,
    format,
    filename: p.name,
    sha256,
    pageCount: doc.numPages,
    questions,
    issues,
  };
  fs.writeFileSync(path.join(outPaper, "paper.json"), JSON.stringify(importFile, null, 1));
  fs.writeFileSync(path.join(outPaper, "text.json"), JSON.stringify(textByNumber, null, 1));
  log(`  questions ${suggestions.length}/65 | keys ${keyRows.length}/65 | auto-tagged ${tagged} (avg confidence ${tagged ? (confSum / tagged).toFixed(2) : "-"})`);
  if (issues.length) {
    log(`  ${issues.length} issue(s):`);
    for (const m of issues.slice(0, 25)) log(`    - ${m}`);
    if (issues.length > 25) log(`    ... and ${issues.length - 25} more (see paper.json)`);
  } else okCount++;
  await doc.loadingTask.destroy();
}

fs.writeFileSync(path.join(outDir, "_report.txt"), report.join("\n") + "\n");
log(`\nDone. ${okCount} paper(s) with no issues. Output: ${outDir}`);

function round(v: number) {
  return Math.round(v * 10000) / 10000;
}
