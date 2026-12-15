import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { DEFAULT_SETTINGS } from "@/lib/constants";
import type { Activity, CollectionName, DayEvent, Expense, Guest, PlannerData, SeatingTable, Settings, Task } from "@/lib/types";

let client: SupabaseClient | null = null;

/**
 * Server-only Supabase client using the project's secret key. The browser never
 * gets this key; browser-facing database roles have no access to any table.
 */
export function db(): SupabaseClient {
  if (client) return client;
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new Error("Database settings are missing (SUPABASE_URL, SUPABASE_SECRET_KEY).");
  client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  return client;
}

type Row = Record<string, unknown>;
const n = (v: unknown) => (v === null || v === undefined ? null : Number(v));

export const TABLE_NAMES: Record<CollectionName, string> = {
  expenses: "expenses",
  guests: "guests",
  tables: "seating_tables",
  tasks: "tasks",
  events: "events",
};

export const mapFromDb = {
  settings: (r: Row): Settings => ({
    title: String(r.title ?? ""),
    bride: String(r.bride ?? ""),
    groom: String(r.groom ?? ""),
    weddingDate: (r.wedding_date as string) ?? null,
    venue: String(r.venue ?? ""),
    currency: String(r.currency ?? "A$"),
    budget: Number(r.budget ?? 0),
    categories: (r.categories as string[]) ?? DEFAULT_SETTINGS.categories,
    meals: (r.meals as string[]) ?? DEFAULT_SETTINGS.meals,
    diets: (r.diets as string[]) ?? DEFAULT_SETTINGS.diets,
  }),
  expenses: (r: Row): Expense => ({
    id: String(r.id), description: String(r.description ?? ""), category: String(r.category ?? ""),
    due: (r.due as string) ?? null, planned: n(r.planned), actual: n(r.actual), paid: n(r.paid),
    vendor: String(r.vendor ?? ""), phone: String(r.phone ?? ""), address: String(r.address ?? ""),
    notes: String(r.notes ?? ""), createdAt: String(r.created_at ?? ""),
  }),
  guests: (r: Row): Guest => ({
    id: String(r.id), name: String(r.name ?? ""), group: String(r.group_name ?? ""), side: (r.side as Guest["side"]) ?? "",
    children: Number(r.children ?? 0), tableId: (r.table_id as string) ?? null, rsvp: (r.rsvp as Guest["rsvp"]) ?? "",
    meal: String(r.meal ?? ""), diet: String(r.diet ?? ""), email: String(r.email ?? ""), phone: String(r.phone ?? ""),
    address: String(r.address ?? ""), state: String(r.state ?? ""), country: String(r.country ?? ""), zip: String(r.zip ?? ""),
    saveTheDate: !!r.save_the_date, inviteSent: !!r.invite_sent, notes: String(r.notes ?? ""), createdAt: String(r.created_at ?? ""),
  }),
  tables: (r: Row): SeatingTable => ({
    id: String(r.id), name: String(r.name ?? ""), capacity: n(r.capacity), sortOrder: Number(r.sort_order ?? 0), notes: String(r.notes ?? ""),
  }),
  tasks: (r: Row): Task => ({
    id: String(r.id), text: String(r.text ?? ""), phase: (r.phase as Task["phase"]) ?? "p24",
    due: (r.due as string) ?? null, done: !!r.done, owner: (r.owner as Task["owner"]) ?? "", createdAt: String(r.created_at ?? ""),
  }),
  events: (r: Row): DayEvent => ({
    id: String(r.id), section: (r.section as DayEvent["section"]) ?? "pre", time: String(r.time ?? ""),
    event: String(r.event ?? ""), notes: String(r.notes ?? ""),
  }),
};

export const mapToDb = {
  settings: (s: Settings): Row => ({
    id: 1, title: s.title, bride: s.bride, groom: s.groom, wedding_date: s.weddingDate, venue: s.venue,
    currency: s.currency, budget: s.budget, categories: s.categories, meals: s.meals, diets: s.diets,
  }),
  expenses: (e: Partial<Expense>): Row => ({
    id: e.id, description: e.description, category: e.category, due: e.due, planned: e.planned, actual: e.actual,
    paid: e.paid, vendor: e.vendor, phone: e.phone, address: e.address, notes: e.notes,
  }),
  guests: (g: Partial<Guest>): Row => ({
    id: g.id, name: g.name, group_name: g.group, side: g.side, children: g.children, table_id: g.tableId, rsvp: g.rsvp, meal: g.meal,
    diet: g.diet, email: g.email, phone: g.phone, address: g.address, state: g.state, country: g.country, zip: g.zip,
    save_the_date: g.saveTheDate, invite_sent: g.inviteSent, notes: g.notes,
  }),
  tables: (t: Partial<SeatingTable>): Row => ({ id: t.id, name: t.name, capacity: t.capacity, sort_order: t.sortOrder, notes: t.notes }),
  tasks: (t: Partial<Task>): Row => ({ id: t.id, text: t.text, phase: t.phase, due: t.due, done: t.done, owner: t.owner }),
  events: (e: Partial<DayEvent>): Row => ({ id: e.id, section: e.section, time: e.time, event: e.event, notes: e.notes }),
};

const stripUndefined = (r: Row) => Object.fromEntries(Object.entries(r).filter(([, v]) => v !== undefined));

function fail(what: string, error: { message: string } | null): never {
  throw new Error(`${what}: ${error?.message ?? "unknown error"}`);
}

export async function loadAll(): Promise<PlannerData> {
  const c = db();
  const [settings, expenses, guests, tables, tasks, events, activity] = await Promise.all([
    c.from("settings").select("*").eq("id", 1).maybeSingle(),
    c.from("expenses").select("*").order("created_at"),
    c.from("guests").select("*").order("name"),
    c.from("seating_tables").select("*").order("sort_order"),
    c.from("tasks").select("*").order("created_at"),
    c.from("events").select("*").order("time"),
    c.from("activity").select("*").order("created_at", { ascending: false }).limit(20),
  ]);
  for (const [name, r] of Object.entries({ settings, expenses, guests, tables, tasks, events })) if (r.error) fail(`Loading ${name}`, r.error);
  return {
    settings: settings.data ? mapFromDb.settings(settings.data) : DEFAULT_SETTINGS,
    expenses: (expenses.data ?? []).map(mapFromDb.expenses),
    guests: (guests.data ?? []).map(mapFromDb.guests),
    tables: (tables.data ?? []).map(mapFromDb.tables),
    tasks: (tasks.data ?? []).map(mapFromDb.tasks),
    events: (events.data ?? []).map(mapFromDb.events),
    // The change log is a nice-to-have: if it can't be read, the planner still opens.
    activity: activity.error ? [] : (activity.data ?? []).map(activityFromDb),
  };
}

const activityFromDb = (r: Row): Activity => ({
  id: String(r.id), who: (r.who as Activity["who"]) ?? "", text: String(r.text ?? ""), createdAt: String(r.created_at ?? ""),
});

export async function addActivity(who: Activity["who"], text: string): Promise<Activity> {
  const { data, error } = await db().from("activity").insert({ who, text }).select().single();
  if (error) fail("Saving the change log", error);
  return activityFromDb(data);
}

export async function saveSettings(s: Settings): Promise<Settings> {
  const { data, error } = await db().from("settings").upsert(mapToDb.settings(s)).select().single();
  if (error) fail("Saving details", error);
  return mapFromDb.settings(data);
}

export async function upsertRow<C extends CollectionName>(collection: C, row: Record<string, unknown>) {
  const toDb = mapToDb[collection] as (r: Record<string, unknown>) => Row;
  const { data, error } = await db().from(TABLE_NAMES[collection]).upsert(stripUndefined(toDb(row))).select().single();
  if (error) fail("Saving", error);
  return (mapFromDb[collection] as (r: Row) => unknown)(data);
}

export async function upsertMany<C extends CollectionName>(collection: C, rows: Record<string, unknown>[]) {
  if (!rows.length) return [];
  const toDb = mapToDb[collection] as (r: Record<string, unknown>) => Row;
  const { data, error } = await db().from(TABLE_NAMES[collection]).upsert(rows.map((r) => stripUndefined(toDb(r)))).select();
  if (error) fail("Saving", error);
  return (data ?? []).map(mapFromDb[collection] as (r: Row) => unknown);
}

export async function deleteRow(collection: CollectionName, id: string) {
  const { error } = await db().from(TABLE_NAMES[collection]).delete().eq("id", id);
  if (error) fail("Deleting", error);
}

/** Restore a backup: replace (delete rows not in the backup) or merge (add and update only). */
export async function importData(data: Omit<PlannerData, "activity">, mode: "replace" | "merge") {
  await saveSettings(data.settings);
  // Tables first so guests can point at them.
  const order: CollectionName[] = ["tables", "guests", "expenses", "tasks", "events"];
  for (const c of order) {
    const rows = data[c] as unknown as Record<string, unknown>[];
    await upsertMany(c, rows);
  }
  if (mode === "replace") {
    for (const c of [...order].reverse()) {
      const keep = (data[c] as { id?: string }[]).map((r) => r.id).filter(Boolean) as string[];
      let q = db().from(TABLE_NAMES[c]).delete();
      q = keep.length ? q.not("id", "in", `(${keep.map((k) => `"${k}"`).join(",")})`) : q.neq("id", "");
      const { error } = await q;
      if (error) fail("Clearing old rows", error);
    }
  }
}
