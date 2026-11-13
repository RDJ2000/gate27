import { todayIn } from "@/core/plan/generate";

/**
 * "Today" for the plan: the Asia/Kolkata calendar day on the server clock.
 * PLAN_TODAY=YYYY-MM-DD overrides it, for testing roll-forward only. Never set it in production.
 */
export function serverToday(): string {
  const o = process.env.PLAN_TODAY;
  return o && /^\d{4}-\d{2}-\d{2}$/.test(o) ? o : todayIn();
}
