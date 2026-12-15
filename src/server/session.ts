import "server-only";
import { cookies } from "next/headers";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/auth";

export const sessionSecret = () => process.env.SESSION_SECRET ?? "";

export async function isSignedIn(): Promise<boolean> {
  const store = await cookies();
  return verifySessionToken(store.get(SESSION_COOKIE)?.value, process.env.APP_PASSWORD, sessionSecret());
}

/** For route handlers: returns a 401 response when the visitor is not signed in. */
export async function requireSession(): Promise<Response | null> {
  if (await isSignedIn()) return null;
  return Response.json({ error: "Please sign in again." }, { status: 401 });
}
