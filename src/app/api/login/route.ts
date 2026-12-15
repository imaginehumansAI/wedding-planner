import { cookies } from "next/headers";
import { checkPassword, createSessionToken, SESSION_COOKIE, SESSION_DAYS } from "@/lib/auth";
import { sessionSecret } from "@/server/session";

export async function POST(request: Request) {
  const password = process.env.APP_PASSWORD;
  if (!password) {
    return Response.json({ error: "The planner password hasn't been set up yet. Add APP_PASSWORD in Vercel." }, { status: 503 });
  }
  const body = (await request.json().catch(() => ({}))) as { password?: unknown };
  const attempt = typeof body.password === "string" ? body.password : "";
  if (!checkPassword(attempt, password)) {
    // Slow down guessing.
    await new Promise((r) => setTimeout(r, 1200));
    return Response.json({ error: "That password isn't right. Try again." }, { status: 401 });
  }
  const store = await cookies();
  store.set(SESSION_COOKIE, createSessionToken(password, sessionSecret()), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DAYS * 86_400,
  });
  return Response.json({ ok: true });
}
