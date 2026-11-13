import { SignJWT, jwtVerify } from "jose";

export const SESSION_COOKIE = "tl_session";
export const SESSION_MAX_AGE_S = 30 * 24 * 60 * 60;

function key(secret: string): Uint8Array {
  if (secret.length < 32) throw new Error("SESSION_SECRET must be at least 32 characters");
  return new TextEncoder().encode(secret);
}

export async function signSession(secret: string, now = Date.now()): Promise<string> {
  const iat = Math.floor(now / 1000);
  return new SignJWT({ sub: "owner" })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt(iat)
    .setExpirationTime(iat + SESSION_MAX_AGE_S)
    .sign(key(secret));
}

export async function verifySession(token: string | undefined, secret: string | undefined, now = Date.now()): Promise<boolean> {
  if (!token || !secret || secret.length < 32) return false;
  try {
    await jwtVerify(token, key(secret), { algorithms: ["HS256"], currentDate: new Date(now) });
    return true;
  } catch {
    return false;
  }
}

export function cookieOptions(secure: boolean) {
  return { httpOnly: true, secure, sameSite: "strict" as const, path: "/", maxAge: SESSION_MAX_AGE_S };
}
