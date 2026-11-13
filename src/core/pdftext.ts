import type { TextItem } from "./suggest";

/** The bits of a pdf.js text item we use (works with the browser and Node builds). */
export interface RawTextItem {
  str?: string;
  transform?: number[];
  width?: number;
  height?: number;
}

/** pdf.js items to page fractions (y measured from the top). Empty runs are dropped. */
export function toTextItems(items: RawTextItem[], pageWidth: number, pageHeight: number): TextItem[] {
  const out: TextItem[] = [];
  for (const it of items) {
    if (typeof it.str !== "string" || !it.str.trim() || !it.transform) continue;
    const e = it.transform[4];
    const f = it.transform[5];
    const h = it.height || 10;
    out.push({ str: it.str, x: e / pageWidth, y: (pageHeight - f - h) / pageHeight, w: (it.width ?? 0) / pageWidth, h: h / pageHeight });
  }
  return out;
}

/** Text that falls inside a region, in reading order, lines joined by newlines. Used locally only. */
export function textInRegion(items: TextItem[], r: { x: number; y: number; w: number; h: number }): string {
  const inside = items.filter((i) => i.x >= r.x - 0.005 && i.x <= r.x + r.w && i.y >= r.y - 0.005 && i.y + i.h <= r.y + r.h + 0.01);
  inside.sort((a, b) => a.y - b.y || a.x - b.x);
  const lines: { y: number; parts: TextItem[] }[] = [];
  for (const it of inside) {
    const last = lines[lines.length - 1];
    if (last && Math.abs(it.y - last.y) < 0.008) last.parts.push(it);
    else lines.push({ y: it.y, parts: [it] });
  }
  return lines.map((l) => l.parts.sort((a, b) => a.x - b.x).map((p) => p.str).join(" ")).join("\n");
}
