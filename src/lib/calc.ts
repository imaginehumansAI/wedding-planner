/**
 * Planner calculations. Each one mirrors a formula from the original Google Sheet
 * ("Malithi & Timal") so the app and the sheet agree:
 *
 * Budget
 *   total spent        = SUM(actual cost)
 *   remaining budget   = planned budget - total spent
 *   balance (per row)  = actual - paid   (blank when actual is blank)
 *   total balance      = SUM(balance)
 *   per category       = SUMIF(category, planned) / SUMIF(category, actual), difference = planned - actual
 * Guests
 *   total guests       = guest entries + SUM(children)
 *   waiting on RSVP    = entries - yes - no
 * Seating
 *   seats per guest    = 1 + children
 *   seats available    = SUM(capacity) - SUM(seats assigned)
 * Checklist
 *   % complete         = ROUND(done / total * 100), per phase and overall
 */
import { PHASES } from "./constants";
import type { Expense, Guest, PlannerData, SeatingTable, Settings, Task } from "./types";

export const num = (v: unknown): number => {
  const n = typeof v === "number" ? v : parseFloat(String(v ?? ""));
  return Number.isFinite(n) ? n : 0;
};
export const has = (v: unknown) => v !== "" && v !== null && v !== undefined;
export const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : 0);
/** Round to cents to avoid floating point drift like 0.1 + 0.2. */
export const cents = (n: number) => Math.round(n * 100) / 100;

export function money(n: number, currency = "A$"): string {
  const abs = Math.abs(n).toLocaleString("en-AU", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return (n < 0 ? "-" : "") + currency + abs;
}

export function expenseBalance(e: Pick<Expense, "actual" | "paid">): number | null {
  return has(e.actual) ? cents(num(e.actual) - num(e.paid)) : null;
}

export interface CategoryRow { category: string; planned: number; actual: number; difference: number; count: number }
export interface BudgetSummary {
  budget: number;
  planned: number;
  actual: number;
  paid: number;
  balance: number;
  spent: number;
  remaining: number;
  percentSpent: number;
  overBudget: boolean;
  byCategory: CategoryRow[];
}

export function calcBudget(settings: Settings, expenses: Expense[]): BudgetSummary {
  const planned = cents(expenses.reduce((a, r) => a + num(r.planned), 0));
  const actual = cents(expenses.reduce((a, r) => a + num(r.actual), 0));
  const paid = cents(expenses.reduce((a, r) => a + num(r.paid), 0));
  const balance = cents(expenses.reduce((a, r) => a + (expenseBalance(r) ?? 0), 0));
  const cats = [...settings.categories];
  for (const r of expenses) if (r.category && !cats.includes(r.category)) cats.push(r.category);
  if (expenses.some((r) => !r.category)) cats.push("");
  const byCategory = cats.map((c) => {
    const rows = expenses.filter((r) => (r.category || "") === c);
    const p = cents(rows.reduce((a, r) => a + num(r.planned), 0));
    const ac = cents(rows.reduce((a, r) => a + num(r.actual), 0));
    return { category: c || "Uncategorised", planned: p, actual: ac, difference: cents(p - ac), count: rows.length };
  });
  const budget = num(settings.budget);
  return {
    budget, planned, actual, paid, balance,
    spent: actual,
    remaining: cents(budget - actual),
    percentSpent: pct(actual, budget),
    overBudget: budget > 0 && actual > budget,
    byCategory,
  };
}

export const seatsFor = (g: Pick<Guest, "children">) => 1 + Math.max(0, num(g.children));

export interface GuestSummary {
  Bride: number; Groom: number; Both: number; unassignedSide: number;
  children: number; entries: number; total: number;
  saveTheDateSent: number; invitesSent: number;
  yes: number; no: number; waiting: number; attendingPeople: number;
  meals: [string, number][]; diets: [string, number][];
}

export function calcGuests(settings: Settings, guests: Guest[]): GuestSummary {
  const s = { Bride: 0, Groom: 0, Both: 0, unassignedSide: 0 };
  let children = 0, std = 0, inv = 0, yes = 0, no = 0, attending = 0;
  for (const g of guests) {
    if (g.side === "Bride" || g.side === "Groom" || g.side === "Both") s[g.side]++;
    else s.unassignedSide++;
    children += Math.max(0, num(g.children));
    if (g.saveTheDate) std++;
    if (g.inviteSent) inv++;
    if (g.rsvp === "Yes") { yes++; attending += seatsFor(g); }
    if (g.rsvp === "No") no++;
  }
  return {
    ...s, children, entries: guests.length, total: guests.length + children,
    saveTheDateSent: std, invitesSent: inv, yes, no, waiting: guests.length - yes - no,
    attendingPeople: attending,
    meals: settings.meals.map((m) => [m, guests.filter((g) => g.meal === m).length]),
    diets: settings.diets.map((d) => [d, guests.filter((g) => g.diet === d).length]),
  };
}

export interface TableRow extends SeatingTable { guests: Guest[]; assigned: number; cap: number; free: number; over: number }
export interface SeatingSummary {
  tables: TableRow[]; totalSeats: number; occupied: number; available: number;
  unassigned: Guest[]; overCapacity: TableRow[]; declinedButSeated: Guest[];
}

const byName = (a: Guest, b: Guest) => (a.name || "").localeCompare(b.name || "");

export function calcSeating(tables: SeatingTable[], guests: Guest[]): SeatingSummary {
  const ids = new Set(tables.map((t) => t.id));
  const rows: TableRow[] = [...tables]
    .sort((a, b) => num(a.sortOrder) - num(b.sortOrder))
    .map((t) => {
      const gs = guests.filter((g) => g.tableId === t.id).sort(byName);
      const assigned = gs.reduce((a, g) => a + seatsFor(g), 0);
      const cap = num(t.capacity);
      return { ...t, guests: gs, assigned, cap, free: cap - assigned, over: cap > 0 ? Math.max(0, assigned - cap) : 0 };
    });
  const totalSeats = rows.reduce((a, r) => a + r.cap, 0);
  const occupied = rows.reduce((a, r) => a + r.assigned, 0);
  return {
    tables: rows, totalSeats, occupied, available: totalSeats - occupied,
    unassigned: guests.filter((g) => !g.tableId || !ids.has(g.tableId)).sort(byName),
    overCapacity: rows.filter((r) => r.over > 0),
    declinedButSeated: guests.filter((g) => g.rsvp === "No" && g.tableId && ids.has(g.tableId)).sort(byName),
  };
}

/** Can this guest (with their children) sit at the table without going over capacity? Tables with no capacity set accept anyone. */
export function fitsAtTable(table: SeatingTable, guests: Guest[], guest: Guest): boolean {
  const cap = num(table.capacity);
  if (cap <= 0) return true;
  const used = guests.filter((g) => g.tableId === table.id && g.id !== guest.id).reduce((a, g) => a + seatsFor(g), 0);
  return used + seatsFor(guest) <= cap;
}

export interface PhaseRow { key: string; label: string; total: number; done: number; pct: number }
export interface TaskSummary { phases: PhaseRow[]; total: number; done: number; left: number; pct: number }

export function calcTasks(tasks: Task[]): TaskSummary {
  const all = tasks.filter((t) => (t.text || "").trim());
  const phases = PHASES.map(({ key, label }) => {
    const ts = all.filter((t) => t.phase === key);
    const d = ts.filter((t) => t.done).length;
    return { key, label, total: ts.length, done: d, pct: pct(d, ts.length) };
  });
  const done = all.filter((t) => t.done).length;
  return { phases, total: all.length, done, left: all.length - done, pct: pct(done, all.length) };
}

/** Parse YYYY-MM-DD as a local calendar date. */
export function parseDate(s: string | null | undefined): Date | null {
  if (!s) return null;
  const [y, m, d] = s.split("-").map(Number);
  return y && m && d ? new Date(y, m - 1, d) : null;
}
export const isoDate = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** Whole days from `today` to the wedding (negative after the day). Null when no date is set. */
export function daysUntil(weddingDate: string | null, today = new Date()): number | null {
  const d = parseDate(weddingDate);
  if (!d) return null;
  const t = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((d.getTime() - t.getTime()) / 86_400_000);
}

/** Suggested due date for a checklist phase: N days before the wedding, or empty if that is already past. */
export function suggestedDue(weddingDate: string | null, daysBefore: number, today = new Date()): string | null {
  const d = parseDate(weddingDate);
  if (!d) return null;
  d.setDate(d.getDate() - daysBefore);
  const t = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return d >= t ? isoDate(d) : null;
}

export function formatDate(s: string | null | undefined): string {
  const d = parseDate(s);
  return d ? d.toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" }) : "";
}

export function formatTime(t: string): string {
  if (!t) return "";
  const [h, m] = t.split(":").map(Number);
  if (Number.isNaN(h)) return t;
  return `${((h + 11) % 12) + 1}:${String(m || 0).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
}

export function summarise(data: PlannerData, today = new Date()) {
  return {
    budget: calcBudget(data.settings, data.expenses),
    guests: calcGuests(data.settings, data.guests),
    seating: calcSeating(data.tables, data.guests),
    tasks: calcTasks(data.tasks),
    daysToGo: daysUntil(data.settings.weddingDate, today),
  };
}

/** Whole calendar months from today to the day (20 Aug from 16 Dec is 8). */
export function monthsUntil(target: Date, today: Date): number {
  let m = (target.getFullYear() - today.getFullYear()) * 12 + target.getMonth() - today.getMonth();
  if (target.getDate() < today.getDate()) m--;
  return Math.max(0, m);
}
