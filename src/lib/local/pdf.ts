import type { PDFDocumentProxy } from "pdfjs-dist";
import type { PageText, TextItem } from "@/core/suggest";
import { stitchLayout, type Region } from "@/core/regions";

type PdfJs = typeof import("pdfjs-dist");
let lib: Promise<PdfJs> | null = null;

/** Loaded lazily, in the browser only (pdf.js touches DOM globals at import time). */
export function pdfjs(): Promise<PdfJs> {
  return (lib ??= import("pdfjs-dist").then((m) => {
    m.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
    return m;
  }));
}

export async function openPdf(source: Blob | ArrayBuffer): Promise<PDFDocumentProxy> {
  const m = await pdfjs();
  const buf = source instanceof Blob ? await source.arrayBuffer() : source.slice(0);
  return m.getDocument({ data: new Uint8Array(buf) }).promise;
}

export async function sha256Hex(buf: ArrayBuffer): Promise<string> {
  const d = await crypto.subtle.digest("SHA-256", buf);
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function renderPage(doc: PDFDocumentProxy, pageNumber: number, scale: number): Promise<HTMLCanvasElement> {
  const page = await doc.getPage(pageNumber);
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement("canvas");
  canvas.width = Math.floor(viewport.width);
  canvas.height = Math.floor(viewport.height);
  const ctx = canvas.getContext("2d")!;
  await page.render({ canvas, canvasContext: ctx, viewport }).promise;
  page.cleanup();
  return canvas;
}

/** Page sizes at scale 1 (points), for aspect ratios. */
export async function pageSizes(doc: PDFDocumentProxy): Promise<{ width: number; height: number }[]> {
  const out: { width: number; height: number }[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const v = (await doc.getPage(i)).getViewport({ scale: 1 });
    out.push({ width: v.width, height: v.height });
  }
  return out;
}

/** Text runs as page fractions (y from the top). Used only in the browser to suggest boundaries, then discarded. */
export async function extractPageTexts(doc: PDFDocumentProxy): Promise<PageText[]> {
  const pages: PageText[] = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const { width: W, height: H } = page.getViewport({ scale: 1 });
    const content = await page.getTextContent();
    const items: TextItem[] = [];
    for (const it of content.items) {
      if (!("str" in it) || !it.str.trim()) continue;
      const [, , , , e, f] = it.transform as number[];
      const h = it.height || 10;
      items.push({ str: it.str, x: e / W, y: (H - f - h) / H, w: it.width / W, h: h / H });
    }
    pages.push({ page: p, items });
  }
  return pages;
}

/** Draw the regions from the PDF onto one canvas, stacked vertically. */
export async function renderRegions(doc: PDFDocumentProxy, regions: Region[], scale = 2, gap = 8): Promise<HTMLCanvasElement> {
  const sizes = new Map<number, { width: number; height: number }>();
  for (const r of regions) {
    if (!sizes.has(r.page)) {
      const v = (await doc.getPage(r.page)).getViewport({ scale });
      sizes.set(r.page, { width: Math.floor(v.width), height: Math.floor(v.height) });
    }
  }
  const layout = stitchLayout(regions, (p) => sizes.get(p)!, gap);
  const out = document.createElement("canvas");
  out.width = Math.max(1, layout.width);
  out.height = Math.max(1, layout.height);
  const ctx = out.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, out.width, out.height);
  const cache = new Map<number, HTMLCanvasElement>();
  for (const part of layout.parts) {
    let src = cache.get(part.region.page);
    if (!src) {
      cache.clear(); // keep at most one page canvas alive
      src = await renderPage(doc, part.region.page, scale);
      cache.set(part.region.page, src);
    }
    ctx.drawImage(src, part.src.x, part.src.y, part.src.w, part.src.h, part.dest.x, part.dest.y, part.src.w, part.src.h);
  }
  return out;
}

export const canvasToBlob = (c: HTMLCanvasElement, type = "image/png") =>
  new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("toBlob failed"))), type));
