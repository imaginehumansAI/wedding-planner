/**
 * Converts a backup from the first planner (the Claude artifact prototype,
 * `{ app: "wedding-planner", version: 1 }`) into rows for this app.
 * Field names differ (desc → description, table → tableId, std → saveTheDate, ...).
 */
import { DEFAULT_SETTINGS } from "./constants";
import { collectionSchemas, settingsSchema } from "./schemas";
import type { PlannerData } from "./types";

type Loose = Record<string, unknown>;
const s = (v: unknown) => (v === undefined || v === null ? "" : String(v));
const idOf = (v: unknown) => s(v).replace(/[^A-Za-z0-9_-]/g, "").slice(0, 64) || undefined;
const list = (o: Loose, k: string): Loose[] => (Array.isArray(o[k]) ? (o[k] as Loose[]).filter((x) => x && typeof x === "object") : []);

export interface ImportResult {
  data: Omit<PlannerData, "activity">;
  skipped: number;
}

export function isPrototypeBackup(o: unknown): o is Loose {
  return !!o && typeof o === "object" && (o as Loose).app === "wedding-planner";
}

export function fromPrototypeBackup(o: Loose): ImportResult {
  let skipped = 0;
  const parse = <T>(schema: { safeParse: (v: unknown) => { success: boolean; data?: T } }, v: unknown): T | null => {
    const r = schema.safeParse(v);
    if (!r.success) { skipped++; return null; }
    const row = r.data as T & { id?: string };
    if (!row.id) row.id = globalThis.crypto.randomUUID();
    return row as T;
  };

  const st = (o.settings ?? {}) as Loose;
  const settingsIn = {
    title: s(st.title) || DEFAULT_SETTINGS.title,
    bride: s(st.bride),
    groom: s(st.groom),
    weddingDate: s(st.date) || s(st.weddingDate) || null,
    venue: s(st.venue),
    currency: s(st.currency) === "$" || !st.currency ? "A$" : s(st.currency),
    budget: Number(st.budget) || 0,
    categories: Array.isArray(st.categories) ? st.categories.map(s) : DEFAULT_SETTINGS.categories,
    meals: Array.isArray(st.meals) ? st.meals.map(s) : DEFAULT_SETTINGS.meals,
    diets: Array.isArray(st.diets) ? st.diets.map(s) : DEFAULT_SETTINGS.diets,
  };
  const settings = settingsSchema.safeParse(settingsIn).success
    ? settingsSchema.parse(settingsIn)
    : DEFAULT_SETTINGS;

  const tables = list(o, "tables")
    .map((t) => parse(collectionSchemas.tables, {
      id: idOf(t.id), name: s(t.name), capacity: t.capacity === "" || t.capacity == null ? null : Number(t.capacity),
      sortOrder: Number(t.order) || 0, notes: s(t.notes),
    }))
    .filter((x): x is NonNullable<typeof x> => !!x);
  const tableIds = new Set(tables.map((t) => t.id));

  const guests = list(o, "guests")
    .map((g) => parse(collectionSchemas.guests, {
      id: idOf(g.id), name: s(g.name),
      side: ["Bride", "Groom", "Both"].includes(s(g.side)) ? s(g.side) : "",
      children: Math.max(0, Math.floor(Number(g.children) || 0)),
      tableId: tableIds.has(idOf(g.table) ?? "") ? idOf(g.table) : null,
      rsvp: ["Yes", "No"].includes(s(g.rsvp)) ? s(g.rsvp) : "",
      meal: s(g.meal), diet: s(g.diet), email: s(g.email), phone: s(g.phone), address: s(g.address),
      state: s(g.state), country: s(g.country) || "Australia", zip: s(g.zip),
      saveTheDate: !!g.std, inviteSent: !!g.invite, notes: s(g.notes),
    }))
    .filter((x): x is NonNullable<typeof x> => !!x);

  const money = (v: unknown) => (v === "" || v == null ? null : Number(v));
  const expenses = list(o, "expenses")
    .map((e) => parse(collectionSchemas.expenses, {
      id: idOf(e.id), description: s(e.desc ?? e.description), category: s(e.category), due: s(e.due) || null,
      planned: money(e.planned), actual: money(e.actual), paid: money(e.paid),
      vendor: s(e.vendor), phone: s(e.phone), address: s(e.address), notes: s(e.notes),
    }))
    .filter((x): x is NonNullable<typeof x> => !!x);

  const tasks = list(o, "tasks")
    .filter((t) => s(t.text).trim())
    .map((t) => parse(collectionSchemas.tasks, { id: idOf(t.id), text: s(t.text), phase: s(t.phase) || "p24", due: s(t.due) || null, done: !!t.done, owner: ["Bride", "Groom", "Both"].includes(s(t.owner)) ? s(t.owner) : "" }))
    .filter((x): x is NonNullable<typeof x> => !!x);

  const events = list(o, "events")
    .map((e) => parse(collectionSchemas.events, { id: idOf(e.id), section: s(e.section) || "pre", time: s(e.time), event: s(e.event), notes: s(e.notes) }))
    .filter((x): x is NonNullable<typeof x> => !!x);

  return { data: { settings, tables, guests, expenses, tasks, events } as ImportResult["data"], skipped };
}

/** Backup produced by this app. */
export function toBackup(data: PlannerData) {
  return { app: "wedding-planner", version: 2, exported: new Date().toISOString(), ...data };
}

export function fromAppBackup(o: Loose): ImportResult {
  // Version 2 backups use this app's field names; map them to the v1 names and reuse the same validation.
  if (o.version !== 2) return fromPrototypeBackup(o);
  const st = (o.settings ?? {}) as Loose;
  return fromPrototypeBackup({
    app: "wedding-planner",
    settings: { ...st, date: st.weddingDate },
    tables: list(o, "tables").map((t) => ({ ...t, order: t.sortOrder })),
    guests: list(o, "guests").map((g) => ({ ...g, table: g.tableId, std: g.saveTheDate, invite: g.inviteSent })),
    expenses: list(o, "expenses").map((e) => ({ ...e, desc: e.description })),
    tasks: list(o, "tasks"),
    events: list(o, "events"),
  });
}
