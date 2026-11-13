/** Region maths. Regions are fractions (0..1) of a page, independent of render scale. */
export interface Region {
  page: number; // 1-based
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface PageSize {
  width: number;
  height: number;
}
export interface PixelRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

export function normalizeRegion(r: Region): Region {
  const x = clamp01(r.x);
  const y = clamp01(r.y);
  return { page: r.page, x, y, w: Math.min(clamp01(r.w), 1 - x), h: Math.min(clamp01(r.h), 1 - y) };
}

export function isValidRegion(r: Region): boolean {
  return (
    Number.isInteger(r.page) && r.page >= 1 &&
    [r.x, r.y, r.w, r.h].every((v) => Number.isFinite(v)) &&
    r.x >= 0 && r.y >= 0 && r.w > 0 && r.h > 0 && r.x + r.w <= 1 + 1e-9 && r.y + r.h <= 1 + 1e-9
  );
}

/** Fractions to pixels for a page rendered at `page` size. Edges are snapped outward so nothing is clipped. */
export function regionToPixels(r: Region, page: PageSize): PixelRect {
  const x0 = Math.floor(r.x * page.width);
  const y0 = Math.floor(r.y * page.height);
  const x1 = Math.ceil((r.x + r.w) * page.width);
  const y1 = Math.ceil((r.y + r.h) * page.height);
  return { x: x0, y: y0, w: Math.max(1, x1 - x0), h: Math.max(1, y1 - y0) };
}

export function pixelsToRegion(rect: PixelRect, page: PageSize, pageNumber: number): Region {
  return normalizeRegion({ page: pageNumber, x: rect.x / page.width, y: rect.y / page.height, w: rect.w / page.width, h: rect.h / page.height });
}

export interface StitchPart {
  region: Region;
  src: PixelRect;
  dest: { x: number; y: number };
}
export interface StitchLayout {
  width: number;
  height: number;
  parts: StitchPart[];
}

/**
 * Stack regions vertically (left-aligned) with `gap` pixels between them.
 * `pageSize(pageNumber)` gives that page's pixel size at the chosen render scale.
 */
export function stitchLayout(regions: Region[], pageSize: (page: number) => PageSize, gap = 8): StitchLayout {
  let y = 0;
  let width = 0;
  const parts: StitchPart[] = [];
  regions.forEach((region, i) => {
    const src = regionToPixels(region, pageSize(region.page));
    if (i > 0) y += gap;
    parts.push({ region, src, dest: { x: 0, y } });
    y += src.h;
    width = Math.max(width, src.w);
  });
  return { width, height: y, parts };
}

/** Stable short hash of regions, used in the crop cache key so re-marking invalidates old crops. */
export function regionsHash(regions: Region[]): string {
  const s = regions.map((r) => [r.page, r.x, r.y, r.w, r.h].map((v) => (typeof v === "number" ? v.toFixed(5) : v)).join(",")).join("|");
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}

export function cropKey(paperId: string, sha256: string, questionId: string, regions: Region[], scale: number): string {
  return `${paperId}:${sha256.slice(0, 16)}:${questionId}:${regionsHash(regions)}:${scale}`;
}
