"use client";

import { useRef, useState } from "react";
import { CalcError, evaluate, formatResult } from "@/core/calc";

const KEYS: string[][] = [
  ["sin(", "cos(", "tan(", "ln(", "log("],
  ["asin(", "acos(", "atan(", "sqrt(", "^"],
  ["7", "8", "9", "(", ")"],
  ["4", "5", "6", "×", "÷"],
  ["1", "2", "3", "+", "−"],
  ["0", ".", "π", "e", "%"],
];

/** On-screen scientific calculator (no eval: uses the safe parser in core/calc). */
export function Calculator({ onClose }: { onClose: () => void }) {
  const [expr, setExpr] = useState("");
  const [result, setResult] = useState("");
  const [deg, setDeg] = useState(true);
  const [error, setError] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const add = (s: string) => {
    setExpr((e) => e + s);
    setError(false);
    input.current?.focus();
  };
  const equals = () => {
    if (!expr.trim()) return;
    try {
      const v = formatResult(evaluate(expr, deg));
      setResult(v);
      setExpr(v);
      setError(false);
    } catch (e) {
      setError(true);
      setResult(e instanceof CalcError ? e.message : "error");
    }
  };

  const btn = "rounded border px-2 py-1 text-sm";
  return (
    <div className="card fixed bottom-2 right-2 z-40 w-72 space-y-2 p-3 shadow-lg" role="dialog" aria-label="Calculator">
      <div className="flex items-center justify-between">
        <strong className="text-sm">Calculator</strong>
        <div className="flex items-center gap-2 text-xs">
          <button className="underline" onClick={() => setDeg((d) => !d)} aria-pressed={deg}>
            {deg ? "DEG" : "RAD"}
          </button>
          <button onClick={onClose} aria-label="Close calculator" className="px-1">
            ✕
          </button>
        </div>
      </div>
      <input
        ref={input}
        aria-label="Expression"
        value={expr}
        onChange={(e) => {
          setExpr(e.target.value);
          setError(false);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") (e.preventDefault(), equals());
          if (e.key === "Escape") onClose();
          e.stopPropagation();
        }}
        className="w-full rounded border px-2 py-1 text-right font-mono"
        style={{ borderColor: "var(--border)", background: "var(--bg)" }}
        autoFocus
      />
      <div className="h-5 text-right font-mono text-sm" style={{ color: error ? "#c0392b" : undefined }} role="status">
        {result}
      </div>
      <div className="grid grid-cols-5 gap-1">
        {KEYS.flat().map((k) => (
          <button key={k} className={btn} style={{ borderColor: "var(--border)" }} onClick={() => add(k)}>
            {k.replace("(", "")}
          </button>
        ))}
        <button className={btn} style={{ borderColor: "var(--border)" }} onClick={() => setExpr((e) => e.slice(0, -1))} aria-label="Backspace">
          ⌫
        </button>
        <button className={btn} style={{ borderColor: "var(--border)" }} onClick={() => (setExpr(""), setResult(""), setError(false))}>
          C
        </button>
        <button className="btn col-span-3 !py-1" onClick={equals}>
          =
        </button>
      </div>
    </div>
  );
}
