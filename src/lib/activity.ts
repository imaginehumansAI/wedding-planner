import { fmt } from "./budget";
import { has, num } from "./calc";
import type { CollectionName, DayEvent, Expense, Guest, PlannerData, RowOf, SeatingTable, Settings, Task } from "./types";

/**
 * One short line for the home page's "Recent changes", written from the person's point of view
 * ("seated the Perera family at Table 3"). Returns "" when the change isn't worth a line.
 */
export function describeSave<C extends CollectionName>(c: C, rows: RowOf<C>[], before: PlannerData): string {
  if (!rows.length) return "";
  const old = new Map((before[c] as { id: string }[]).map((r) => [r.id, r]));
  const added = rows.filter((r) => !old.has(r.id));
  const changed = rows.filter((r) => old.has(r.id));
  const cur = before.settings.currency;
  switch (c) {
    case "guests":
      return describeGuests(added as Guest[], changed as Guest[], old as Map<string, Guest>, before);
    case "expenses": {
      const list = added as Expense[];
      if (list.length === 1) {
        const e = list[0];
        const amount = has(e.actual) ? num(e.actual) : has(e.planned) ? num(e.planned) : null;
        return `added ${label(e.description, "an expense")}${amount !== null ? ` for ${fmt(amount, cur)}` : ""}`;
      }
      if (list.length > 1) return `added ${list.length} expenses`;
      const e = changed[0] as Expense;
      const prev = old.get(e.id) as Expense;
      if (changed.length === 1 && num(e.paid) > num(prev.paid)) return `paid ${fmt(num(e.paid) - num(prev.paid), cur)} for ${label(e.description, "an expense")}`;
      return changed.length === 1 ? `updated ${label(e.description, "an expense")}` : `updated ${changed.length} expenses`;
    }
    case "tasks": {
      const list = added as Task[];
      if (list.length === 1) return `added the task ${quote(list[0].text)}`;
      if (list.length > 1) return `added ${list.length} tasks to the checklist`;
      const t = changed[0] as Task;
      const prev = old.get(t.id) as Task;
      if (changed.length === 1 && t.done && !prev.done) return `ticked off ${quote(t.text)}`;
      if (changed.length === 1 && !t.done && prev.done) return `reopened ${quote(t.text)}`;
      return changed.length === 1 ? `updated ${quote(t.text)}` : `updated ${changed.length} tasks`;
    }
    case "tables": {
      const list = added as SeatingTable[];
      if (list.length === 1) return `added ${label(list[0].name, "a table")}`;
      if (list.length > 1) return `added ${list.length} tables`;
      // Reordering or renaming tables is noise on the home page.
      return changed.length === 1 ? `updated ${label((changed[0] as SeatingTable).name, "a table")}` : "";
    }
    case "events":
      return added.length ? `added ${quote((added[0] as DayEvent).event || "an item")} to the wedding day` : "updated the wedding day schedule";
  }
  return "";
}

function describeGuests(added: Guest[], changed: Guest[], old: Map<string, Guest>, before: PlannerData): string {
  const st = before.settings;
  if (added.length === 1) return `added ${label(added[0].name, "a guest")}`;
  if (added.length > 1) {
    const side = added.every((g) => g.side === added[0].side) ? added[0].side : "";
    const from = side === "Bride" ? ` from ${st.bride || "the bride"}'s side` : side === "Groom" ? ` from ${st.groom || "the groom"}'s side` : "";
    return `added ${added.length} guests${from}`;
  }
  const tables = new Map(before.tables.map((t) => [t.id, t.name]));
  const seated = changed.filter((g) => g.tableId && g.tableId !== old.get(g.id)?.tableId);
  if (seated.length && seated.length === changed.length && seated.every((g) => g.tableId === seated[0].tableId)) {
    const at = tables.get(seated[0].tableId!) || "a table";
    const group = seated[0].group.trim();
    if (seated.length > 1 && group && seated.every((g) => g.group.trim() === group)) return `seated ${theGroup(group)} at ${at}`;
    return seated.length === 1 ? `seated ${label(seated[0].name, "a guest")} at ${at}` : `seated ${seated.length} guests at ${at}`;
  }
  const unseated = changed.filter((g) => !g.tableId && old.get(g.id)?.tableId);
  if (unseated.length === changed.length && unseated.length) {
    const from = tables.get(old.get(unseated[0].id)!.tableId!) || "their table";
    return unseated.length === 1 ? `took ${label(unseated[0].name, "a guest")} off ${from}` : `took ${unseated.length} guests off their tables`;
  }
  if (changed.length === 1) {
    const g = changed[0];
    const prev = old.get(g.id)!;
    if (g.rsvp !== prev.rsvp) {
      if (g.rsvp === "Yes") return `marked ${label(g.name, "a guest")} as coming`;
      if (g.rsvp === "No") return `marked ${label(g.name, "a guest")} as not coming`;
      return `marked ${label(g.name, "a guest")} as waiting to reply`;
    }
    return `updated ${label(g.name, "a guest")}`;
  }
  return `updated ${changed.length} guests`;
}

export function describeRemove(c: CollectionName, row: { id: string } | undefined): string {
  if (!row) return "";
  const r = row as Partial<Guest & Expense & Task & SeatingTable & DayEvent>;
  switch (c) {
    case "guests": return `removed ${label(r.name, "a guest")} from the guest list`;
    case "expenses": return `deleted ${label(r.description, "an expense")}`;
    case "tasks": return `deleted the task ${quote(r.text ?? "")}`;
    case "tables": return `deleted ${label(r.name, "a table")}`;
    case "events": return "updated the wedding day schedule";
  }
}

export function describeSettings(prev: Settings, next: Settings): string {
  if (prev.budget !== next.budget) return `set the budget to ${fmt(next.budget, next.currency)}`;
  if (prev.weddingDate !== next.weddingDate || prev.venue !== next.venue) return "updated the wedding date and venue";
  return "updated the wedding details";
}

const label = (s: string | undefined, fallback: string) => (s ?? "").trim() || fallback;
const quote = (s: string) => {
  const t = s.trim();
  return t ? `“${t.length > 60 ? t.slice(0, 57) + "…" : t}”` : "a task";
};
/** "Dissanayake family" reads as "the Dissanayake family"; "Uni friends" stays as written. */
const theGroup = (g: string) => (/^the\s/i.test(g) ? g : /\b(family|families)$/i.test(g) ? `the ${g}` : g);

/** "2 hours ago", "Yesterday", "3 days ago", or a date. */
export function timeAgo(iso: string, now = new Date()): string {
  const t = new Date(iso);
  if (Number.isNaN(t.getTime())) return "";
  const mins = Math.floor((now.getTime() - t.getTime()) / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins} minute${mins > 1 ? "s" : ""} ago`;
  const hours = Math.floor(mins / 60);
  const day = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((day(now) - day(t)) / 86_400_000);
  if (days === 0) return `${hours} hour${hours > 1 ? "s" : ""} ago`;
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days} days ago`;
  return t.toLocaleDateString("en-AU", { day: "numeric", month: "short" });
}
