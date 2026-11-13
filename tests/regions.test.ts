import { describe, expect, it } from "vitest";
import { cropKey, isValidRegion, normalizeRegion, pixelsToRegion, regionToPixels, regionsHash, stitchLayout, type Region } from "@/core/regions";

const A4_1X = { width: 595, height: 842 };
const scaled = (s: number) => ({ width: Math.round(595 * s), height: Math.round(842 * s) });

describe("regionToPixels", () => {
  const r: Region = { page: 1, x: 0.1, y: 0.25, w: 0.5, h: 0.2 };
  it("maps fractions at different render scales", () => {
    const p1 = regionToPixels(r, A4_1X);
    expect(p1).toEqual({ x: 59, y: 210, w: 298, h: 169 });
    const p2 = regionToPixels(r, scaled(2));
    const p3 = regionToPixels(r, scaled(3));
    // x and y scale linearly (within a pixel of rounding)
    expect(Math.abs(p2.x - p1.x * 2)).toBeLessThanOrEqual(2);
    expect(Math.abs(p3.y - p1.y * 3)).toBeLessThanOrEqual(3);
    expect(Math.abs(p3.w - p1.w * 3)).toBeLessThanOrEqual(4);
  });
  it("round-trips back to the same fractions within one pixel", () => {
    for (const s of [1, 1.5, 2, 3]) {
      const page = scaled(s);
      const back = pixelsToRegion(regionToPixels(r, page), page, 1);
      expect(Math.abs(back.x - r.x)).toBeLessThan(1 / page.width + 1e-9);
      expect(Math.abs(back.y - r.y)).toBeLessThan(1 / page.height + 1e-9);
      expect(back.w).toBeGreaterThanOrEqual(r.w - 1e-9); // snapped outward, never clipped
      expect(back.h).toBeGreaterThanOrEqual(r.h - 1e-9);
    }
  });
  it("never returns an empty rect or leaves the page", () => {
    const px = regionToPixels({ page: 1, x: 0.999, y: 0.999, w: 0.001, h: 0.001 }, A4_1X);
    expect(px.w).toBeGreaterThanOrEqual(1);
    expect(px.h).toBeGreaterThanOrEqual(1);
    expect(px.x + px.w).toBeLessThanOrEqual(A4_1X.width);
    expect(px.y + px.h).toBeLessThanOrEqual(A4_1X.height);
  });
});

describe("normalize/validate", () => {
  it("clamps to the page", () => {
    expect(normalizeRegion({ page: 1, x: -0.1, y: 0.9, w: 0.5, h: 0.5 })).toEqual({ page: 1, x: 0, y: 0.9, w: 0.5, h: expect.closeTo(0.1, 9) });
  });
  it("validates", () => {
    expect(isValidRegion({ page: 1, x: 0, y: 0, w: 1, h: 1 })).toBe(true);
    expect(isValidRegion({ page: 0, x: 0, y: 0, w: 1, h: 1 })).toBe(false);
    expect(isValidRegion({ page: 1, x: 0.5, y: 0, w: 0.6, h: 1 })).toBe(false);
    expect(isValidRegion({ page: 1, x: 0, y: 0, w: 0, h: 1 })).toBe(false);
    expect(isValidRegion({ page: 1, x: NaN, y: 0, w: 1, h: 1 })).toBe(false);
  });
});

describe("stitchLayout", () => {
  const regions: Region[] = [
    { page: 1, x: 0.05, y: 0.8, w: 0.9, h: 0.15 },
    { page: 2, x: 0.05, y: 0.05, w: 0.8, h: 0.3 },
    { page: 3, x: 0.2, y: 0.4, w: 0.5, h: 0.1 },
  ];
  it("stacks vertically with a gap, widest part sets the width", () => {
    const page = scaled(2);
    const l = stitchLayout(regions, () => page, 10);
    expect(l.parts).toHaveLength(3);
    expect(l.parts[0].dest).toEqual({ x: 0, y: 0 });
    expect(l.parts[1].dest.y).toBe(l.parts[0].src.h + 10);
    expect(l.parts[2].dest.y).toBe(l.parts[0].src.h + 10 + l.parts[1].src.h + 10);
    expect(l.height).toBe(l.parts.reduce((s, p) => s + p.src.h, 0) + 20);
    expect(l.width).toBe(Math.max(...l.parts.map((p) => p.src.w)));
  });
  it("single region has no gap and equals its pixel rect", () => {
    const page = scaled(2);
    const l = stitchLayout([regions[0]], () => page);
    expect(l.height).toBe(regionToPixels(regions[0], page).h);
    expect(l.parts[0].dest).toEqual({ x: 0, y: 0 });
  });
  it("uses each page's own size", () => {
    const l = stitchLayout(regions.slice(0, 2), (p) => (p === 1 ? scaled(1) : scaled(2)), 0);
    expect(l.parts[0].src.w).toBe(regionToPixels(regions[0], scaled(1)).w);
    expect(l.parts[1].src.w).toBe(regionToPixels(regions[1], scaled(2)).w);
  });
  it("empty input gives an empty layout", () => {
    expect(stitchLayout([], () => A4_1X)).toEqual({ width: 0, height: 0, parts: [] });
  });
});

describe("cache keys", () => {
  const regions: Region[] = [{ page: 1, x: 0.1, y: 0.1, w: 0.5, h: 0.2 }];
  it("changes when regions, hash or scale change", () => {
    const k = cropKey("p", "a".repeat(64), "p:1", regions, 2);
    expect(cropKey("p", "a".repeat(64), "p:1", regions, 2)).toBe(k);
    expect(cropKey("p", "a".repeat(64), "p:1", [{ ...regions[0], h: 0.21 }], 2)).not.toBe(k);
    expect(cropKey("p", "b".repeat(64), "p:1", regions, 2)).not.toBe(k);
    expect(cropKey("p", "a".repeat(64), "p:1", regions, 3)).not.toBe(k);
    expect(regionsHash(regions)).toBe(regionsHash([...regions]));
  });
});
