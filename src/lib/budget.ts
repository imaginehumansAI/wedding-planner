import { cents, expenseBalance, has, num } from "./calc";
import type { Expense } from "./types";

export type Status = "owing" | "overdue" | "paid" | "notbooked";

/** Whole dollars when there are no cents (A$29,500), otherwise two decimals (A$650.50). */
export function fmt(n: number, currency = "A$") {
  const v = Math.abs(cents(n));
  const whole = Number.isInteger(v);
  const s = v.toLocaleString("en-AU", { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: whole ? 0 : 2 });
  return (n < 0 ? "-" : "") + currency + s;
}

/** Where each expense stands, used for the status pill, filters and the upcoming list. */
export function expenseStatus(e: Expense, today: string): Status {
  if (!has(e.actual)) return "notbooked";
  const owed = expenseBalance(e) ?? 0;
  if (owed <= 0) return "paid";
  return e.due && e.due < today ? "overdue" : "owing";
}

/**
 * The remaining-budget bar: paid + still to pay + planned cost of things not booked yet + free.
 * Remaining budget itself follows the sheet: planned budget - total actual.
 */
export function budgetBreakdown(budget: number, expenses: Expense[]) {
  const paid = cents(expenses.filter((e) => has(e.actual)).reduce((a, e) => a + Math.min(num(e.paid), num(e.actual)), 0));
  const owed = cents(expenses.reduce((a, e) => a + Math.max(0, expenseBalance(e) ?? 0), 0));
  const notBooked = cents(expenses.filter((e) => !has(e.actual)).reduce((a, e) => a + num(e.planned), 0));
  const free = cents(Math.max(0, budget - paid - owed - notBooked));
  const over = expenses.filter((e) => has(e.actual) && has(e.planned) && num(e.actual) > num(e.planned));
  const overBy = cents(over.reduce((a, e) => a + num(e.actual) - num(e.planned), 0));
  return { paid, owed, notBooked, free, overCount: over.length, overBy };
}

