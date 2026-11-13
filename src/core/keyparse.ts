import type { QType, Section } from "./papers";

/**
 * Answer key for one question. Official keys sometimes accept several answers; the extras are in `alt`:
 * MCQ: more accepted options; MSQ: more accepted option sets; NAT: more accepted ranges.
 */
export type AnswerKey =
  | { kind: "mcq"; answer: string; alt?: string[] }
  | { kind: "msq"; answers: string[]; alt?: string[][] }
  | { kind: "nat"; min: number; max: number; alt?: { min: number; max: number }[] }
  | { kind: "mta" };

export interface KeyRow {
  number: number;
  type: QType;
  section: Section;
  marks: number;
  key: AnswerKey;
  raw: string;
}

/** A positioned text run from the key PDF (fractions of the page, y from the top). */
export interface KeyItem {
  str: string;
  x: number;
  y: number;
  page: number;
}

const LETTERS = /^[A-D]$/;

function parseNat(c: string): { min: number; max: number } | null {
  const m = /^(-?\d+(?:\.\d+)?)\s*(?:to|-|–)\s*(-?\d+(?:\.\d+)?)$/i.exec(c.trim());
  if (m) {
    const a = Number(m[1]);
    const b = Number(m[2]);
    return a <= b ? { min: a, max: b } : { min: b, max: a };
  }
  return /^-?\d+(?:\.\d+)?$/.test(c.trim()) ? { min: Number(c), max: Number(c) } : null;
}

function parseLetters(c: string): string[] | null {
  const parts = c.split(/[;,\s]+/).filter(Boolean).map((p) => p.toUpperCase());
  if (!parts.length || !parts.every((p) => LETTERS.test(p))) return null;
  return [...new Set(parts)].sort();
}

/** Parse the "Key/Range" cell, including alternatives written as "... or ..." / "... OR ...". Null when not understood. */
export function parseKeyCell(type: QType, cell: string): AnswerKey | null {
  const c = cell.trim().replace(/\s+/g, " ");
  if (/^MTA$/i.test(c)) return { kind: "mta" };
  const alts = c.split(/\s+or\s+/i);
  if (type === "NAT") {
    const r = alts.map(parseNat);
    if (r.some((x) => !x)) return null;
    const [first, ...rest] = r as { min: number; max: number }[];
    return rest.length ? { kind: "nat", ...first, alt: rest } : { kind: "nat", ...first };
  }
  if (type === "MSQ") {
    const r = alts.map(parseLetters);
    if (r.some((x) => !x)) return null;
    const [first, ...rest] = r as string[][];
    return rest.length ? { kind: "msq", answers: first, alt: rest } : { kind: "msq", answers: first };
  }
  // MCQ: "A", "A;C" (either accepted) or "A or C"
  const lists = alts.map(parseLetters);
  if (lists.some((x) => !x)) return null;
  const letters = [...new Set((lists as string[][]).flat())].sort();
  return letters.length === 1 ? { kind: "mcq", answer: letters[0] } : { kind: "mcq", answer: letters[0], alt: letters.slice(1) };
}

function normSection(s: string): Section | null {
  const u = s.toUpperCase();
  if (u === "GA") return "GA";
  if (u === "CS" || /^CS[-\s]?\d$/.test(u)) return "CS";
  return null;
}

/**
 * Parse the official answer-key table. Rows are found by grouping runs on the same line.
 * Layout: Q.No, Session, Type, Section/Subject, Key/Range, Marks.
 */
export function parseKeyItems(items: KeyItem[]): { rows: KeyRow[]; issues: string[] } {
  const issues: string[] = [];
  const byLine = new Map<string, KeyItem[]>();
  for (const it of items) {
    if (!it.str.trim()) continue;
    const bucket = Math.round(it.y / 0.005);
    const near = [bucket, bucket - 1, bucket + 1].map((b) => `${it.page}:${b}`).find((x) => byLine.has(x));
    const key = near ?? `${it.page}:${bucket}`;
    byLine.set(key, [...(byLine.get(key) ?? []), it]);
  }
  const lines = [...byLine.entries()]
    .map(([k, v]) => ({ page: Number(k.split(":")[0]), y: v.reduce((s, i) => s + i.y, 0) / v.length, items: v.sort((a, b) => a.x - b.x) }))
    .sort((a, b) => a.page - b.page || a.y - b.y);

  const rows: KeyRow[] = [];
  const seen = new Set<number>();
  for (const line of lines) {
    const t = line.items.map((i) => i.str.trim());
    if (!/^\d{1,3}$/.test(t[0] ?? "")) continue;
    const number = Number(t[0]);
    const tIdx = t.findIndex((x) => /^(MCQ|MSQ|NAT)$/i.test(x));
    if (tIdx < 0) continue; // not a data row
    const type = t[tIdx].toUpperCase() as QType;
    const section = normSection(t[tIdx + 1] ?? "");
    const marksTok = t[t.length - 1];
    const marks = /^\d$/.test(marksTok) ? Number(marksTok) : NaN;
    const cell = t.slice(tIdx + 2, t.length - 1).join(" ");
    const raw = t.join(" | ");
    if (!section || !Number.isFinite(marks)) {
      issues.push(`Q${number}: could not read section/marks (${raw})`);
      continue;
    }
    const key = parseKeyCell(type, cell);
    if (!key) {
      issues.push(`Q${number}: could not read key "${cell}" (${raw})`);
      continue;
    }
    if (seen.has(number)) {
      issues.push(`Q${number}: duplicate row ignored`);
      continue;
    }
    seen.add(number);
    rows.push({ number, type, section, marks, key, raw });
  }
  rows.sort((a, b) => a.number - b.number);
  return { rows, issues };
}

/** Sanity checks for a full-paper key. */
export function validateKey(rows: KeyRow[]): string[] {
  const issues: string[] = [];
  if (rows.length !== 65) issues.push(`expected 65 rows, found ${rows.length}`);
  for (let n = 1; n <= 65; n++) if (!rows.some((r) => r.number === n)) issues.push(`missing Q${n}`);
  const total = rows.reduce((s, r) => s + r.marks, 0);
  if (rows.length === 65 && total !== 100) issues.push(`marks add up to ${total}, expected 100`);
  const ga = rows.filter((r) => r.section === "GA").reduce((s, r) => s + r.marks, 0);
  if (rows.length === 65 && ga !== 15) issues.push(`GA marks are ${ga}, expected 15`);
  return issues;
}
