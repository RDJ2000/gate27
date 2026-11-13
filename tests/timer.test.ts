import { describe, expect, it } from "vitest";
import { FULL_PAPER_MS, MS_PER_MIN, bestOffset, clockOffset, formatClock, phaseOf, remainingMs } from "@/core/timer";

describe("phaseOf", () => {
  const deadline = 1_000_000;
  it("moves prepared -> running -> expired, and submitted wins", () => {
    expect(phaseOf({ status: "prepared" }, 5)).toBe("prepared");
    expect(phaseOf({ status: "active", deadlineAt: deadline }, deadline - 1)).toBe("running");
    expect(phaseOf({ status: "active", deadlineAt: deadline }, deadline)).toBe("expired");
    expect(phaseOf({ status: "active", deadlineAt: deadline }, deadline + 9999)).toBe("expired");
    expect(phaseOf({ status: "submitted", deadlineAt: deadline }, 0)).toBe("submitted");
  });
});

describe("clock offset", () => {
  it("assumes the server stamped the midpoint of the round trip", () => {
    // client sent at 1000 and received at 1100; server said 5050 => server is ~4000 ahead
    expect(clockOffset(5050, 1000, 1100)).toBe(4000);
  });
  it("trusts the smallest round trip", () => {
    const off = bestOffset([
      { serverNow: 9_000, sent: 1000, received: 3000 }, // slow, noisy
      { serverNow: 5_010, sent: 1000, received: 1020 }, // fast: offset 4000
    ]);
    expect(off).toBe(4000);
    expect(bestOffset([])).toBe(0);
  });
  it("remaining time follows the server clock, not the device clock", () => {
    const deadline = 10_000_000;
    // device clock is 5 minutes slow: offset = +300000
    expect(remainingMs(deadline, 9_000_000, 300_000)).toBe(700_000);
    // the same device clock without the offset would wrongly show 1,000,000
    expect(remainingMs(deadline, 9_000_000, 0)).toBe(1_000_000);
    expect(remainingMs(deadline, 11_000_000, 0)).toBe(0);
  });
  it("a refresh gives the same remaining time (no pause, no restart)", () => {
    const startedAt = 1_700_000_000_000;
    const deadline = startedAt + FULL_PAPER_MS;
    const beforeRefresh = remainingMs(deadline, startedAt + 20 * MS_PER_MIN, 0);
    const afterReopen = remainingMs(deadline, startedAt + 35 * MS_PER_MIN, 0);
    expect(beforeRefresh - afterReopen).toBe(15 * MS_PER_MIN);
  });
});

describe("formatClock", () => {
  it("formats hh:mm:ss, rounding partial seconds up", () => {
    expect(formatClock(FULL_PAPER_MS)).toBe("03:00:00");
    expect(formatClock(61_000)).toBe("00:01:01");
    expect(formatClock(59_001)).toBe("00:01:00");
    expect(formatClock(0)).toBe("00:00:00");
  });
});
