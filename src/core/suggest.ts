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
export const MARGIN_BOTTOM = 0.915; // GATE footers ("Page x of y", organising institute) sit at about 0.925 to 0.945
export const MARGIN_X = 0.05;
const LABEL_MAX_X = 0.25;
const PAD = 0.004;
/** Gap before the next question label: also clears the top border of its table box (about 0.012 above the label). */
const END_PAD = 0.014;
const MIN_H = 0.012;

const LABEL = /^Q\s*\.?\s*(\d{1,2})\s*(?:\.|\)|:)?(?:\s|$)/i;

/** Section headings such as "Q.1 – Q.5 Carry ONE mark Each" are not questions. */
const HEADING = /^Q\s*\.?\s*\d{1,2}\s*(?:–|—|-|to)\s*(?:Q\s*\.?\s*)?\d|carry\s+(?:one|two|1|2)\s+mark/i;
const RANGE_TAIL = /^\s*(?:–|—|-|to)\s*(?:Q\s*\.?\s*)?\d/i;

interface Label {
  page: number;
  y: number;
  num: number;
}

export interface PageLimits {
  top: number;
  bottom: number;
  /** Lowest y at which a question label can start (just above the footer text, without the safety band). */
  labelBottom: number;
  /** Page has no question content (blank or "rough work"). */
  blank: boolean;
}

/** Question labels and option letters repeat on many pages too, but they are content. */
const CONTENT_TOKEN = /^(?:\(?[A-Da-d]\)?|Q\s*\.?\s*\d{1,2}\.?|\d{1,2}\.)$/;
const FOOTER_Y = 0.87;
const HEADER_Y = 0.12;
/** Footer art (banner, logo) sits above the footer text and is not in the text layer, so keep this much clear of it. */
const FOOTER_BAND = 0.025;

const fold = (it: TextItem) => it.str.replace(/\d+/g, "#").replace(/\s+/g, " ").trim().toLowerCase();
/** Footer text repeats on many pages, but page-number lines sit at slightly different heights, so match on text only. */
const footerKey = (it: TextItem) => fold(it);
/** Header text must repeat at the same height: the first lines of body text also start near the top and share common words. */
const headerKey = (it: TextItem) => fold(it) + "|" + Math.round(it.y / 0.01);
const isFooterZone = (it: TextItem) => it.y > FOOTER_Y && !CONTENT_TOKEN.test(it.str.trim());
const isHeaderZone = (it: TextItem) => it.y < HEADER_Y && it.str.trim().length >= 4 && !CONTENT_TOKEN.test(it.str.trim());

/**
 * Per-page content limits. Headers and footers are found as text that repeats on many pages
 * ("Page 3 of 36", organising institute, paper title); questions never extend into them. "Rough work" ends the content.
 */
export function pageLimits(pages: PageText[]): Map<number, PageLimits> {
  const footer = new Map<string, Set<number>>();
  const header = new Map<string, Set<number>>();
  if (pages.length >= 4) {
    const add = (m: Map<string, Set<number>>, k: string, page: number) => (m.get(k) ?? m.set(k, new Set()).get(k)!).add(page);
    for (const p of pages) {
      for (const it of p.items) {
        if (isFooterZone(it)) add(footer, footerKey(it), p.page);
        else if (isHeaderZone(it)) add(header, headerKey(it), p.page);
      }
    }
  }
  const needFooter = Math.max(3, pages.length * 0.25);
  const needHeader = Math.max(3, pages.length * 0.5);
  const isFooter = (it: TextItem) => isFooterZone(it) && (footer.get(footerKey(it))?.size ?? 0) >= needFooter;
  const isHeader = (it: TextItem) => isHeaderZone(it) && (header.get(headerKey(it))?.size ?? 0) >= needHeader;

  const out = new Map<number, PageLimits>();
  for (const p of pages) {
    let top = MARGIN_TOP;
    let bottom = MARGIN_BOTTOM;
    let labelBottom = MARGIN_BOTTOM;
    let rough = false;
    for (const it of p.items) {
      if (isFooter(it)) {
        bottom = Math.min(bottom, it.y - FOOTER_BAND);
        labelBottom = Math.min(labelBottom, it.y - 0.006);
      }
      if (isHeader(it)) top = Math.max(top, it.y + it.h + 0.006);
      if (/rough\s*work/i.test(it.str) && it.y > 0.05) {
        rough = true;
        bottom = Math.min(bottom, it.y - 0.01);
        labelBottom = Math.min(labelBottom, it.y - 0.01);
      }
    }
    const hasContent = p.items.some((it) => it.y >= top && it.y + it.h <= bottom + 0.005 && !isFooter(it) && !isHeader(it));
    out.set(p.page, { top, bottom, labelBottom, blank: !hasContent || (rough && bottom - top < 0.05) });
  }
  return out;
}

/** Find "Q.n" labels in reading order, in the left margin of each page. */
export function findLabels(pages: PageText[], limits = pageLimits(pages)): Label[] {
  const out: Label[] = [];
  for (const p of [...pages].sort((a, b) => a.page - b.page)) {
    const items = [...p.items].sort((a, b) => a.y - b.y || a.x - b.x);
    const lim = limits.get(p.page);
    items.forEach((it, idx) => {
      if (it.x > LABEL_MAX_X || it.y < (lim?.top ?? MARGIN_TOP) - 0.02 || it.y > (lim?.labelBottom ?? MARGIN_BOTTOM)) return;
      const text = it.str.trim();
      const m = LABEL.exec(text);
      if (!m || HEADING.test(text)) return;
      // "Q.6" followed on the same line by a separate run like "– Q.10 Carry TWO marks Each"
      const rest = items.slice(idx + 1, idx + 4).filter((o) => Math.abs(o.y - it.y) < 0.008 && o.x > it.x);
      if (rest.length && (RANGE_TAIL.test(rest[0].str) || HEADING.test(rest.map((o) => o.str).join(" ")))) return;
      out.push({ page: p.page, y: it.y, num: Number(m[1]) });
    });
  }
  return out;
}

/**
 * Suggest question regions from "Q.n" labels. Each question runs from its label to the next label,
 * continuing across page breaks. For papers up to 2020 the numbering restarts at CS (GA 1-10, CS 1-55),
 * detected when a label is not greater than the previous one.
 */
export function suggestQuestions(pages: PageText[], format: PaperFormat): Suggestion[] {
  const limits = pageLimits(pages);
  const labels = findLabels(pages, limits);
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
      const lim = limits.get(pg) ?? { top: MARGIN_TOP, bottom: MARGIN_BOTTOM, labelBottom: MARGIN_BOTTOM, blank: false };
      if (!next && pg > start.page && lim.blank) break; // trailing blank / rough-work pages are not part of the last question
      const top = pg === start.page ? Math.max(0, start.y - PAD) : lim.top;
      const bottom = next && pg === next.page ? Math.min(lim.bottom, next.y - END_PAD) : lim.bottom;
      if (bottom - top < MIN_H) continue;
      regions.push({ page: pg, x: MARGIN_X, y: top, w: 1 - 2 * MARGIN_X, h: bottom - top });
    }
    if (regions.length) out.push({ number: cur.number, regions });
  });
  return out;
}
