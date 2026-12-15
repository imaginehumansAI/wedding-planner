/**
 * Shared-password login. The password lives only in the APP_PASSWORD env var.
 * A session cookie holds an expiry time plus an HMAC signed with a key derived
 * from APP_PASSWORD and SESSION_SECRET, so changing either one signs everyone out.
 */
import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export const SESSION_COOKIE = "wp_session";
export const SESSION_DAYS = 30;

function signingKey(password: string, secret: string) {
  return createHash("sha256").update(`wedding-planner|${secret}|${password}`).digest();
}

function safeEqual(a: string, b: string) {
  const ha = createHash("sha256").update(a).digest();
  const hb = createHash("sha256").update(b).digest();
  return timingSafeEqual(ha, hb) && a.length === b.length;
}

export function checkPassword(attempt: string, password: string | undefined): boolean {
  if (!password) return false;
  return safeEqual(attempt, password);
}

export function createSessionToken(password: string, secret: string, now = Date.now()): string {
  const exp = now + SESSION_DAYS * 86_400_000;
  const sig = createHmac("sha256", signingKey(password, secret)).update(String(exp)).digest("base64url");
  return `${exp}.${sig}`;
}

export function verifySessionToken(token: string | undefined, password: string | undefined, secret: string, now = Date.now()): boolean {
  if (!token || !password) return false;
  const [expStr, sig] = token.split(".");
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp < now || !sig) return false;
  const expected = createHmac("sha256", signingKey(password, secret)).update(expStr).digest("base64url");
  return safeEqual(sig, expected);
}
