import { beforeEach, describe, expect, it, vi } from "vitest";
import { createSessionToken, SESSION_COOKIE } from "@/lib/auth";

// Fake cookie jar standing in for next/headers.
const jar = new Map<string, string>();
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (k: string) => (jar.has(k) ? { name: k, value: jar.get(k)! } : undefined),
    set: (k: string, v: string) => void jar.set(k, v),
    delete: (k: string) => void jar.delete(k),
  }),
}));

// Fake database so these tests never touch Supabase.
const db = vi.hoisted(() => ({
  loadAll: vi.fn(async () => ({ settings: {}, expenses: [], guests: [], tables: [], tasks: [], events: [] })),
  upsertMany: vi.fn(async (_c: string, rows: unknown[]) => rows),
  deleteRow: vi.fn(async () => undefined),
  saveSettings: vi.fn(async (s: unknown) => s),
  importData: vi.fn(async () => undefined),
}));
vi.mock("@/server/db", () => db);

const post = (body: unknown) => new Request("http://x", { method: "POST", body: JSON.stringify(body) });
const ctx = <T,>(p: T) => ({ params: Promise.resolve(p) });

beforeEach(() => {
  jar.clear();
  vi.clearAllMocks();
  process.env.APP_PASSWORD = "our-secret";
  process.env.SESSION_SECRET = "s";
});
const signIn = () => jar.set(SESSION_COOKIE, createSessionToken("our-secret", "s"));

describe("login", async () => {
  const { POST } = await import("@/app/api/login/route");
  it("wrong password is refused and sets no cookie", async () => {
    const r = await POST(post({ password: "guess" }));
    expect(r.status).toBe(401);
    expect(jar.size).toBe(0);
  }, 5000);
  it("right password sets a session cookie", async () => {
    const r = await POST(post({ password: "our-secret" }));
    expect(r.status).toBe(200);
    expect(jar.get(SESSION_COOKIE)).toBeTruthy();
  });
  it("nobody can sign in until APP_PASSWORD is set", async () => {
    delete process.env.APP_PASSWORD;
    expect((await POST(post({ password: "" }))).status).toBe(503);
  });
});

describe("every data route needs a session", async () => {
  const data = await import("@/app/api/data/route");
  const items = await import("@/app/api/items/[collection]/route");
  const item = await import("@/app/api/items/[collection]/[id]/route");
  const settings = await import("@/app/api/settings/route");
  const imp = await import("@/app/api/import/route");
  const assistant = await import("@/app/api/assistant/route");

  it("returns 401 without signing in and never touches the database", async () => {
    const results = await Promise.all([
      data.GET(),
      items.POST(post({ rows: [{ name: "x" }] }), ctx({ collection: "guests" })),
      item.DELETE(new Request("http://x", { method: "DELETE" }), ctx({ collection: "guests", id: "g1" })),
      settings.PUT(new Request("http://x", { method: "PUT", body: "{}" })),
      imp.POST(post({ backup: { app: "wedding-planner" } })),
      assistant.POST(post({ messages: [{ role: "user", content: "hi" }] })),
    ]);
    expect(results.map((r) => r.status)).toEqual([401, 401, 401, 401, 401, 401]);
    for (const f of Object.values(db)) expect(f).not.toHaveBeenCalled();
  });
  it("old sessions stop working after the password changes", async () => {
    signIn();
    process.env.APP_PASSWORD = "new-password";
    expect((await data.GET()).status).toBe(401);
  });
  it("signed in: loads data", async () => {
    signIn();
    expect((await data.GET()).status).toBe(200);
  });
  it("signed in: validates rows before saving", async () => {
    signIn();
    const bad = await items.POST(post({ rows: [{ name: "x", children: -2 }] }), ctx({ collection: "guests" }));
    expect(bad.status).toBe(400);
    const unknown = await items.POST(post({ rows: [{}] }), ctx({ collection: "secrets" }));
    expect(unknown.status).toBe(404);
    const ok = await items.POST(post({ rows: [{ name: "Priya", children: 1 }] }), ctx({ collection: "guests" }));
    expect(ok.status).toBe(200);
    const saved = db.upsertMany.mock.calls[0][1] as { id: string; name: string }[];
    expect(saved[0]).toMatchObject({ name: "Priya", children: 1 });
    expect(saved[0].id).toBeTruthy();
  });
  it("signed in: rejects odd ids on delete", async () => {
    signIn();
    const r = await item.DELETE(new Request("http://x"), ctx({ collection: "guests", id: "a;drop" }));
    expect(r.status).toBe(404);
  });
  it("signed in: the assistant explains when the Claude key is missing", async () => {
    signIn();
    delete process.env.ANTHROPIC_API_KEY;
    const r = await assistant.POST(post({ messages: [{ role: "user", content: "hi" }] }));
    expect(r.status).toBe(503);
  });
  it("signed in: import rejects files that aren't planner backups", async () => {
    signIn();
    expect((await imp.POST(post({ backup: { hello: 1 } }))).status).toBe(400);
  });
});
