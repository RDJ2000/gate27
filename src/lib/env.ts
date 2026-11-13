/** Lazy env access so `next build` works without secrets. */
export function env() {
  const MONGODB_URI = process.env.MONGODB_URI;
  const MONGODB_DB = process.env.MONGODB_DB ?? "gate_cs_2027";
  const APP_PASSWORD = process.env.APP_PASSWORD;
  const SESSION_SECRET = process.env.SESSION_SECRET;
  return { MONGODB_URI, MONGODB_DB, APP_PASSWORD, SESSION_SECRET };
}

export function requireEnv(name: "MONGODB_URI" | "APP_PASSWORD" | "SESSION_SECRET"): string {
  const v = env()[name];
  if (!v) throw new Error(`Missing environment variable ${name}`);
  return v;
}
