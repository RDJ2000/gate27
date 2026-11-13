/** Server-authoritative timer maths. All times are epoch milliseconds. */
export const MS_PER_MIN = 60_000;
export const FULL_PAPER_MS = 180 * MS_PER_MIN;

export type SittingPhase = "prepared" | "running" | "expired" | "submitted";

export interface TimedSitting {
  status: "prepared" | "active" | "submitted";
  deadlineAt?: number | null;
}

/** Phase from stored fields and the server clock. An active sitting past its deadline is `expired` until it is finalized. */
export function phaseOf(s: TimedSitting, serverNow: number): SittingPhase {
  if (s.status === "submitted") return "submitted";
  if (s.status === "prepared" || s.deadlineAt == null) return "prepared";
  return serverNow >= s.deadlineAt ? "expired" : "running";
}

/**
 * Estimate (server clock - client clock) from one round trip. The server stamped `serverNow` somewhere between
 * the client sending and receiving, so assume the midpoint.
 */
export function clockOffset(serverNow: number, clientSent: number, clientReceived: number): number {
  return serverNow - (clientSent + clientReceived) / 2;
}

/** Offset from the sample with the smallest round trip (the most trustworthy one). */
export function bestOffset(samples: { serverNow: number; sent: number; received: number }[]): number {
  if (!samples.length) return 0;
  const best = samples.reduce((a, b) => (b.received - b.sent < a.received - a.sent ? b : a));
  return clockOffset(best.serverNow, best.sent, best.received);
}

export const serverTimeAt = (clientNow: number, offset: number) => clientNow + offset;

/** Milliseconds left, never negative. */
export function remainingMs(deadlineAt: number, clientNow: number, offset: number): number {
  return Math.max(0, deadlineAt - serverTimeAt(clientNow, offset));
}

export function formatClock(ms: number): string {
  const total = Math.ceil(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(h)}:${p(m)}:${p(s)}`;
}
