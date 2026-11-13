"use client";

import { useEffect, useState } from "react";

/** Rough work for one sitting. Stays on this device (localStorage), never sent anywhere. */
export function Scratchpad({ sittingId, onClose }: { sittingId: string; onClose: () => void }) {
  const key = `gate-scratch:${sittingId}`;
  const [text, setText] = useState("");

  useEffect(() => {
    try {
      setText(localStorage.getItem(key) ?? "");
    } catch {
      /* storage blocked */
    }
  }, [key]);

  return (
    <div className="card fixed bottom-2 left-2 z-40 w-80 max-w-[calc(100vw-1rem)] space-y-1 p-3 shadow-lg" role="dialog" aria-label="Scratchpad">
      <div className="flex items-center justify-between">
        <strong className="text-sm">Scratchpad</strong>
        <button onClick={onClose} aria-label="Close scratchpad" className="px-1">
          ✕
        </button>
      </div>
      <textarea
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          try {
            localStorage.setItem(key, e.target.value);
          } catch {
            /* ignore */
          }
        }}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === "Escape") onClose();
        }}
        rows={10}
        aria-label="Scratchpad text"
        className="w-full rounded border p-2 font-mono text-sm"
        style={{ borderColor: "var(--border)", background: "var(--bg)" }}
        autoFocus
      />
      <p className="muted text-xs">Kept on this device only.</p>
    </div>
  );
}
