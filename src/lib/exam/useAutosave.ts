"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { AnswerRec } from "@/lib/server/sittings";

export type SaveStatus = "saved" | "saving" | "offline" | "error";

const lsKey = (id: string) => `gate-pending:${id}`;
const read = (id: string): Record<string, AnswerRec> => {
  try {
    return JSON.parse(localStorage.getItem(lsKey(id)) ?? "{}");
  } catch {
    return {};
  }
};
const write = (id: string, v: Record<string, AnswerRec>) => {
  try {
    if (Object.keys(v).length) localStorage.setItem(lsKey(id), JSON.stringify(v));
    else localStorage.removeItem(lsKey(id));
  } catch {
    /* storage may be blocked; the in-memory queue still works */
  }
};

/**
 * Debounced autosave with retry and an offline indicator.
 * One request in flight at a time; unsent changes are kept (also in localStorage) and merged, newest wins.
 * Each request carries a strictly increasing `seq` so the server ignores reordered or repeated writes.
 */
export function useAutosave(sittingId: string, enabled: boolean, onClosed: () => void) {
  const pending = useRef<Record<string, AnswerRec>>({});
  const inflight = useRef(false);
  const seqRef = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const failures = useRef(0);
  const closed = useRef(onClosed);
  closed.current = onClosed;
  const [status, setStatus] = useState<SaveStatus>("saved");

  const flush = useCallback(
    async (keepalive = false) => {
      if (!enabled || inflight.current || !Object.keys(pending.current).length) return;
      if (timer.current) clearTimeout(timer.current);
      timer.current = null;
      const batch = pending.current;
      pending.current = {};
      inflight.current = true;
      seqRef.current = Math.max(Date.now(), seqRef.current + 1);
      setStatus("saving");
      try {
        const res = await fetch(`/api/sittings/${sittingId}/answers`, {
          method: "PUT",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ seq: seqRef.current, answers: batch }),
          keepalive,
        });
        if (res.status === 409) {
          // expired or already submitted: nothing more can be saved
          write(sittingId, {});
          failures.current = 0;
          closed.current();
          return;
        }
        if (res.status >= 400 && res.status < 500) throw Object.assign(new Error("rejected"), { fatal: true });
        if (!res.ok) throw new Error(`server ${res.status}`);
        failures.current = 0;
        write(sittingId, pending.current);
        setStatus(Object.keys(pending.current).length ? "saving" : "saved");
      } catch (e) {
        // put the batch back underneath anything newer, then retry with backoff
        pending.current = { ...batch, ...pending.current };
        write(sittingId, pending.current);
        failures.current++;
        const fatal = (e as { fatal?: boolean }).fatal;
        setStatus(fatal ? "error" : typeof navigator !== "undefined" && !navigator.onLine ? "offline" : failures.current > 2 ? "offline" : "saving");
        const delay = Math.min(15000, 1000 * 2 ** Math.min(failures.current, 4));
        timer.current = setTimeout(() => void flush(), delay);
      } finally {
        inflight.current = false;
        if (Object.keys(pending.current).length && !timer.current) timer.current = setTimeout(() => void flush(), 150);
      }
    },
    [enabled, sittingId],
  );

  /** Queue the latest state of one question. */
  const queue = useCallback(
    (qid: string, rec: AnswerRec) => {
      pending.current[qid] = rec;
      write(sittingId, pending.current);
      setStatus("saving");
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => void flush(), 400);
    },
    [flush, sittingId],
  );

  // On load: send anything left over from a previous page load; flush on reconnect, tab hide and unload.
  useEffect(() => {
    if (!enabled) return;
    const left = read(sittingId);
    if (Object.keys(left).length) {
      pending.current = { ...left, ...pending.current };
      void flush();
    }
    const onOnline = () => void flush();
    const onHide = () => void flush(true);
    window.addEventListener("online", onOnline);
    window.addEventListener("pagehide", onHide);
    const onVis = () => document.visibilityState === "hidden" && onHide();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("pagehide", onHide);
      document.removeEventListener("visibilitychange", onVis);
      if (timer.current) clearTimeout(timer.current);
    };
  }, [enabled, sittingId, flush]);

  /** Wait until everything queued has been sent (used before submitting). */
  const drain = useCallback(async () => {
    for (let i = 0; i < 20 && (Object.keys(pending.current).length || inflight.current); i++) {
      await flush();
      await new Promise((r) => setTimeout(r, 150));
    }
  }, [flush]);

  return { queue, flush, drain, status };
}
