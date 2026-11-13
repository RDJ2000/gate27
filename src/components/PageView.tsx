"use client";

import { useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { clamp01, type Region } from "@/core/regions";
import { renderPage } from "@/lib/local/pdf";

export interface Box {
  idx: number;
  region: Region;
}
export interface Ghost {
  number: number;
  region: Region;
}

type Handle = "nw" | "n" | "ne" | "e" | "se" | "s" | "sw" | "w";
const HANDLES: Handle[] = ["nw", "n", "ne", "e", "se", "s", "sw", "w"];
const MIN = 0.008;

type Drag =
  | { mode: "draw"; sx: number; sy: number }
  | { mode: "move"; idx: number; sx: number; sy: number; orig: Region }
  | { mode: "resize"; idx: number; handle: Handle; sx: number; sy: number; orig: Region };

const handlePos = (h: Handle): React.CSSProperties => ({
  left: h.includes("w") ? 0 : h.includes("e") ? "100%" : "50%",
  top: h.includes("n") ? 0 : h.includes("s") ? "100%" : "50%",
  cursor: `${h}-resize`,
});

/** One PDF page rendered at 2x (lazily, only near the viewport) with an editable region overlay. */
export function PageView(props: {
  doc: PDFDocumentProxy;
  pageNumber: number;
  aspect: number; // width / height
  boxes: Box[];
  activeIdx: number;
  ghosts: Ghost[];
  onSelect: (idx: number) => void;
  onUpdate: (idx: number, region: Region) => void;
  onDraw: (region: Region) => void;
  elRef: (el: HTMLDivElement | null) => void;
}) {
  const { doc, pageNumber, aspect, boxes, activeIdx, ghosts, onSelect, onUpdate, onDraw } = props;
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const overlay = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const [drawing, setDrawing] = useState<Region | null>(null);

  // Lazy render at 2x near the viewport; release the bitmap when far away to keep memory bounded.
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    let rendered = false;
    let alive = true;
    const io = new IntersectionObserver(
      ([e]) => {
        const c = canvas.current;
        if (!c) return;
        if (e.isIntersecting && !rendered) {
          rendered = true;
          renderPage(doc, pageNumber, 2)
            .then((src) => {
              if (!alive || !canvas.current) return;
              c.width = src.width;
              c.height = src.height;
              c.getContext("2d")!.drawImage(src, 0, 0);
            })
            .catch(() => (rendered = false));
        } else if (!e.isIntersecting && rendered) {
          rendered = false;
          c.width = 1;
          c.height = 1;
        }
      },
      { rootMargin: "1500px 0px" },
    );
    io.observe(el);
    return () => {
      alive = false;
      io.disconnect();
    };
  }, [doc, pageNumber]);

  const frac = (e: React.PointerEvent) => {
    const r = overlay.current!.getBoundingClientRect();
    return { x: clamp01((e.clientX - r.left) / r.width), y: clamp01((e.clientY - r.top) / r.height) };
  };

  const startBg = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    const p = frac(e);
    drag.current = { mode: "draw", sx: p.x, sy: p.y };
    overlay.current!.setPointerCapture(e.pointerId);
    setDrawing({ page: pageNumber, x: p.x, y: p.y, w: 0, h: 0 });
  };
  const startMove = (e: React.PointerEvent, b: Box) => {
    e.stopPropagation();
    if (e.button !== 0) return;
    onSelect(b.idx);
    const p = frac(e);
    drag.current = { mode: "move", idx: b.idx, sx: p.x, sy: p.y, orig: b.region };
    overlay.current!.setPointerCapture(e.pointerId);
  };
  const startResize = (e: React.PointerEvent, b: Box, handle: Handle) => {
    e.stopPropagation();
    if (e.button !== 0) return;
    onSelect(b.idx);
    const p = frac(e);
    drag.current = { mode: "resize", idx: b.idx, handle, sx: p.x, sy: p.y, orig: b.region };
    overlay.current!.setPointerCapture(e.pointerId);
  };

  const move = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const p = frac(e);
    if (d.mode === "draw") {
      setDrawing({ page: pageNumber, x: Math.min(d.sx, p.x), y: Math.min(d.sy, p.y), w: Math.abs(p.x - d.sx), h: Math.abs(p.y - d.sy) });
    } else if (d.mode === "move") {
      const o = d.orig;
      const x = Math.min(1 - o.w, Math.max(0, o.x + p.x - d.sx));
      const y = Math.min(1 - o.h, Math.max(0, o.y + p.y - d.sy));
      onUpdate(d.idx, { ...o, x, y });
    } else {
      const o = d.orig;
      let x0 = o.x, y0 = o.y, x1 = o.x + o.w, y1 = o.y + o.h;
      const dx = p.x - d.sx, dy = p.y - d.sy;
      if (d.handle.includes("w")) x0 = Math.min(x1 - MIN, clamp01(x0 + dx));
      if (d.handle.includes("e")) x1 = Math.max(x0 + MIN, clamp01(x1 + dx));
      if (d.handle.includes("n")) y0 = Math.min(y1 - MIN, clamp01(y0 + dy));
      if (d.handle.includes("s")) y1 = Math.max(y0 + MIN, clamp01(y1 + dy));
      onUpdate(d.idx, { ...o, x: x0, y: y0, w: x1 - x0, h: y1 - y0 });
    }
  };

  const end = () => {
    const d = drag.current;
    drag.current = null;
    if (d?.mode === "draw" && drawing && drawing.w > 0.02 && drawing.h > 0.01) onDraw(drawing);
    setDrawing(null);
  };

  const css = (r: Region): React.CSSProperties => ({ left: `${r.x * 100}%`, top: `${r.y * 100}%`, width: `${r.w * 100}%`, height: `${r.h * 100}%` });

  return (
    <div ref={(el) => {
      props.elRef(el);
      wrap.current = el;
    }} className="relative mx-auto w-full select-none bg-white shadow" style={{ aspectRatio: String(aspect) }} data-page={pageNumber}>
      <canvas ref={canvas} className="absolute inset-0 h-full w-full" aria-label={`PDF page ${pageNumber}`} />
      <div ref={overlay} className="absolute inset-0 touch-none" style={{ cursor: "crosshair" }} onPointerDown={startBg} onPointerMove={move} onPointerUp={end} onPointerCancel={end}>
        {ghosts.map((g) => (
          <div key={`g${g.number}`} className="pointer-events-none absolute border border-green-600/60 bg-green-500/10" style={css(g.region)}>
            <span className="absolute left-0 top-0 bg-green-700 px-1 text-[10px] text-white">{g.number}</span>
          </div>
        ))}
        {boxes.map((b) => {
          const active = b.idx === activeIdx;
          return (
            <div
              key={b.idx}
              className="absolute"
              style={{ ...css(b.region), border: `2px solid ${active ? "#2457d6" : "#7a9cf0"}`, background: active ? "rgba(36,87,214,.12)" : "rgba(36,87,214,.06)", cursor: "move" }}
              onPointerDown={(e) => startMove(e, b)}
            >
              <span className="pointer-events-none absolute -top-5 left-0 rounded bg-blue-700 px-1 text-[10px] text-white">region {b.idx + 1}</span>
              {active &&
                HANDLES.map((h) => (
                  <span key={h} onPointerDown={(e) => startResize(e, b, h)} className="absolute h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-sm border border-white bg-blue-700" style={handlePos(h)} />
                ))}
            </div>
          );
        })}
        {drawing && <div className="pointer-events-none absolute border-2 border-dashed border-blue-700 bg-blue-500/10" style={css(drawing)} />}
      </div>
    </div>
  );
}
