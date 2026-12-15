import { describe, expect, it } from "vitest";
import { calcBudget } from "@/lib/calc";
import { budgetBreakdown, expenseStatus, fmt } from "@/lib/budget";
import { DEFAULT_SETTINGS } from "@/lib/constants";
import { expense } from "./fixtures";

// The 13 expenses from the budget design, with a A$60,000 planned budget.
const rows = [
  ["Venue and catering", 28000, 29500, 8000, "2027-05-01"],
  ["Photographer", 4500, 4200, 1000, "2027-03-15"],
  ["Videographer", 3500, 3800, 0, "2026-12-10"],
  ["Bridal saree and outfit", 3000, 2600, 2600, null],
  ["Groom suit", 1500, 1350, 1350, null],
  ["Flowers and styling", 4000, null, 0, null],
  ["DJ and MC", 2500, 2400, 500, "2027-06-01"],
  ["Wedding cake", 900, 950, 200, "2027-07-15"],
  ["Invitations and save the dates", 800, 640, 640, null],
  ["Wedding rings", 3500, 3900, 3900, null],
  ["Hair and makeup", 1800, 1650, 0, "2027-02-10"],
  ["Wedding cars", 1200, null, 0, null],
  ["Celebrant", 900, 850, 300, "2027-07-01"],
] as const;
const expenses = rows.map(([description, planned, actual, paid, due]) => expense({ description, planned, actual, paid, due }));
const TODAY = "2026-12-16";

describe("budget page numbers (match the design)", () => {
  it("remaining budget follows the sheet: planned budget - total actual", () => {
    const b = calcBudget({ ...DEFAULT_SETTINGS, budget: 60000 }, expenses);
    expect(b.actual).toBe(51840);
    expect(b.remaining).toBe(8160);
    expect(b.planned).toBe(56100);
  });
  it("splits the budget into paid, still to pay, not booked yet and free", () => {
    expect(budgetBreakdown(60000, expenses)).toEqual({ paid: 18490, owed: 33350, notBooked: 5200, free: 2960, overCount: 4, overBy: 2250 });
  });
  it("gives each expense a status", () => {
    const count = (s: string) => expenses.filter((e) => expenseStatus(e, TODAY) === s).length;
    expect([count("owing"), count("overdue"), count("paid"), count("notbooked")]).toEqual([6, 1, 4, 2]);
    expect(expenseStatus(expenses[2], TODAY)).toBe("overdue");
    expect(expenseStatus(expenses[2], "2026-12-10")).toBe("owing"); // due today is not overdue yet
  });
  it("free never goes below zero when spending passes the budget", () => {
    expect(budgetBreakdown(1000, expenses).free).toBe(0);
  });
  it("formats whole dollars without cents and keeps cents when there are some", () => {
    expect(fmt(29500)).toBe("A$29,500");
    expect(fmt(650.5)).toBe("A$650.50");
    expect(fmt(-120)).toBe("-A$120");
  });
});
