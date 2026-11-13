"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { filterTagOptions, tagOptions, type TagOption } from "@/core/syllabus";

/** Keyboard tag picker: type words ("net tcp"), arrows to move, Enter to choose, Esc to close. */
export function TagPicker({ onPick, onClose }: { onPick: (o: TagOption) => void; onClose: () => void }) {
  const [q, setQ] = useState("");
  const [i, setI] = useState(0);
  const all = useMemo(() => tagOptions(), []);
  const list = useMemo(() => filterTagOptions(q, all).slice(0, 40), [q, all]);
  const input = useRef<HTMLInputElement>(null);
  const active = useRef<HTMLLIElement>(null);

  useEffect(() => {
    input.current?.focus();
  }, []);
  useEffect(() => {
    setI(0);
  }, [q]);
  useEffect(() => {
    active.current?.scrollIntoView({ block: "nearest" });
  }, [i]);

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 p-4 pt-24" role="dialog" aria-modal="true" aria-label="Choose subject and topic" onMouseDown={onClose}>
      <div className="card w-full max-w-md p-3" onMouseDown={(e) => e.stopPropagation()}>
        <input
          ref={input}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Subject and topic, e.g. net tcp"
          aria-label="Search subject and topic"
          className="w-full rounded border px-3 py-2 text-sm"
          style={{ borderColor: "var(--border)", background: "var(--bg)" }}
          onKeyDown={(e) => {
            if (e.key === "Escape") return onClose();
            if (e.key === "ArrowDown") return e.preventDefault(), setI((v) => Math.min(list.length - 1, v + 1));
            if (e.key === "ArrowUp") return e.preventDefault(), setI((v) => Math.max(0, v - 1));
            if (e.key === "Enter" && list[i]) return e.preventDefault(), onPick(list[i]);
          }}
        />
        <ul className="mt-2 max-h-72 overflow-auto text-sm" role="listbox">
          {list.map((o, idx) => (
            <li
              key={o.label}
              ref={idx === i ? active : undefined}
              role="option"
              aria-selected={idx === i}
              className="cursor-pointer rounded px-2 py-1"
              style={idx === i ? { background: "var(--today)" } : undefined}
              onMouseEnter={() => setI(idx)}
              onClick={() => onPick(o)}
            >
              {o.label}
              {!o.in2027 && <span className="muted ml-2 text-xs">out of 2027 syllabus</span>}
            </li>
          ))}
          {list.length === 0 && <li className="muted px-2 py-1">No match</li>}
        </ul>
      </div>
    </div>
  );
}
