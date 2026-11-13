import { describe, expect, it } from "vitest";
import { SignJWT } from "jose";
import { signSession, verifySession, SESSION_MAX_AGE_S, cookieOptions } from "@/lib/auth/session";
import { passwordMatches, safeNext } from "@/lib/auth/password";

const SECRET = "a".repeat(40);

describe("session", () => {
  it("round-trips", async () => {
    const t = await signSession(SECRET);
    expect(await verifySession(t, SECRET)).toBe(true);
  });
  it("rejects wrong secret, tampering, missing and short secrets", async () => {
    const t = await signSession(SECRET);
    expect(await verifySession(t, "b".repeat(40))).toBe(false);
    expect(await verifySession(t.slice(0, -2) + "xx", SECRET)).toBe(false);
    expect(await verifySession(undefined, SECRET)).toBe(false);
    expect(await verifySession(t, undefined)).toBe(false);
    expect(await verifySession(t, "short")).toBe(false);
  });
  it("expires after 30 days", async () => {
    const now = Date.now();
    const t = await signSession(SECRET, now);
    expect(await verifySession(t, SECRET, now + (SESSION_MAX_AGE_S - 60) * 1000)).toBe(true);
    expect(await verifySession(t, SECRET, now + (SESSION_MAX_AGE_S + 60) * 1000)).toBe(false);
  });
  it("rejects alg none / other algorithms", async () => {
    const hs512 = await new SignJWT({}).setProtectedHeader({ alg: "HS512" }).setExpirationTime("1h").sign(new TextEncoder().encode(SECRET));
    expect(await verifySession(hs512, SECRET)).toBe(false);
    const none = `${Buffer.from('{"alg":"none"}').toString("base64url")}.${Buffer.from("{}").toString("base64url")}.`;
    expect(await verifySession(none, SECRET)).toBe(false);
  });
  it("cookie is httpOnly, strict, secure when asked", () => {
    expect(cookieOptions(true)).toMatchObject({ httpOnly: true, secure: true, sameSite: "strict", path: "/" });
  });
});

describe("password", () => {
  it("matches only the exact password", () => {
    expect(passwordMatches("hunter2", "hunter2")).toBe(true);
    expect(passwordMatches("hunter3", "hunter2")).toBe(false);
    expect(passwordMatches("", "hunter2")).toBe(false);
    expect(passwordMatches("x", undefined)).toBe(false);
  });
  it("safeNext only allows same-site relative paths", () => {
    expect(safeNext("/papers?x=1")).toBe("/papers?x=1");
    expect(safeNext("//evil.com")).toBe("/");
    expect(safeNext("https://evil.com")).toBe("/");
    expect(safeNext("/\\evil.com")).toBe("/");
    expect(safeNext(null)).toBe("/");
  });
});
