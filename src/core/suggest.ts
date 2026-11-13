import type { PaperFormat } from "./papers";
import type { Region } from "./regions";

/** A text run from the pdf.js text layer, as fractions of the page, y measured from the top. */
export interface TextItem {
  str: string;
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface PageText {
  page: number; // 1-based
  items: TextItem[];
}

export interface Suggestion {
  number: number; // 1..65
  regions: Region[];
}

export const MARGIN_TOP = 0.055;
export const MARGIN_BOTTOM = 0.94;
export const MARGIN_X = 0.05;
const LABEL_MAX_X = 0.25;
const PAD = 0.004;
const MIN_H = 0.012;

const LABEL = /^Q\s*\.?\s*(\d{1,2})\s*(?:\.|\)|:)?(?:\s|$)/i;

interface Label {
  page: number;
  y: number;
  num: number;
}

/** Find "Q.n" labels in reading order, in the left margin of each page. */
export function findLabels(pages: PageText[]): Label[] {
  const out: Label[] = [];
  for (const p of [...pages].sort((a, b) => a.page - b.page)) {
    const items = [...p.items].sort((a, b) => a.y - b.y || a.x - b.x);
    for (const it of items) {
      if (it.x > LABEL_MAX_X || it.y < MARGIN_TOP - 0.02 || it.y > MARGIN_BOTTOM) continue;
      const m = LABEL.exec(it.str.trim());
      if (m) out.push({ page: p.page, y: it.y, num: Number(m[1]) });
    }
  }
  return out;
}

/**
 * Suggest question regions from "Q.n" labels. Each question runs from its label to the next label,
 * continuing across page breaks. For papers up to 2020 the numbering restarts at CS (GA 1-10, CS 1-55),
 * detected when a label is not greater than the previous one.
 */
export function suggestQuestions(pages: PageText[], format: PaperFormat): Suggestion[] {
  const labels = findLabels(pages);
  if (!labels.length) return [];

  // Global numbers
  const numbered: { label: Label; number: number }[] = [];
  let offset = 0;
  let prev = 0;
  for (const l of labels) {
    if (format === "ga-cs" && offset === 0 && l.num <= prev && prev > 0) offset = 10;
    numbered.push({ label: l, number: l.num + offset });
    prev = l.num;
  }

  // Drop duplicates (same global number seen twice, e.g. "Q.1" in a footnote): keep the first.
  const seen = new Set<number>();
  const uniq = numbered.filter((n) => (n.number >= 1 && n.number <= 65 && !seen.has(n.number) ? (seen.add(n.number), true) : false));

  const pageNumbers = [...new Set(pages.map((p) => p.page))].sort((a, b) => a - b);
  const out: Suggestion[] = [];

  uniq.forEach((cur, i) => {
    const next = uniq[i + 1]?.label;
    const regions: Region[] = [];
    const start = cur.label;
    const endPage = next ? next.page : pageNumbers[pageNumbers.length - 1];
    for (const pg of pageNumbers) {
      if (pg < start.page || pg > endPage) continue;
      const top = pg === start.page ? Math.max(MARGIN_TOP, start.y - PAD) : MARGIN_TOP;
      const bottom = next && pg === next.page ? Math.min(MARGIN_BOTTOM, next.y - PAD) : MARGIN_BOTTOM;
      if (bottom - top < MIN_H) continue;
      regions.push({ page: pg, x: MARGIN_X, y: top, w: 1 - 2 * MARGIN_X, h: bottom - top });
    }
    if (regions.length) out.push({ number: cur.number, regions });
  });
  return out;
}
