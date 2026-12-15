import { describe, expect, it } from "vitest";
import { calcBudget, expenseBalance, money } from "@/lib/calc";
import { expense, settings } from "./fixtures";

describe("budget (matches the sheet's BUDGET PLANNER formulas)", () => {
  const rows = [
    expense({ category: "Venue", planned: 12000, actual: 12500, paid: 5000 }),
    expense({ category: "Photography", planned: 4000, actual: 3800, paid: 3800 }),
    expense({ category: "Flowers & Decoration", planned: 2000 }),
    expense({ category: "", planned: 100.1, actual: 100.2, paid: 0 }),
  ];
  const b = calcBudget(settings, rows);

  it("total spent is the sum of actual costs", () => expect(b.spent).toBe(16400.2));
  it("remaining = planned budget - total spent", () => expect(b.remaining).toBe(30000 - 16400.2));
  it("sums planned and paid", () => {
    expect(b.planned).toBe(18100.1);
    expect(b.paid).toBe(8800);
  });
  it("row balance = actual - paid, and blank when actual is blank", () => {
    expect(expenseBalance(rows[0])).toBe(7500);
    expect(expenseBalance(rows[1])).toBe(0);
    expect(expenseBalance(rows[2])).toBeNull();
  });
  it("total balance sums only rows with an actual cost", () => expect(b.balance).toBe(7600.2));
  it("per-category SUMIF and difference = planned - actual", () => {
    const venue = b.byCategory.find((c) => c.category === "Venue")!;
    expect(venue).toMatchObject({ planned: 12000, actual: 12500, difference: -500, count: 1 });
    const flowers = b.byCategory.find((c) => c.category === "Flowers & Decoration")!;
    expect(flowers).toMatchObject({ planned: 2000, actual: 0, difference: 2000 });
  });
  it("lists every default category, plus Uncategorised for blank categories", () => {
    expect(b.byCategory.map((c) => c.category)).toEqual([...settings.categories, "Uncategorised"]);
  });
  it("adds categories that are used but not in the settings list", () => {
    const x = calcBudget(settings, [expense({ category: "Honeymoon", actual: 10 })]);
    expect(x.byCategory.at(-1)).toMatchObject({ category: "Honeymoon", actual: 10 });
  });
  it("avoids floating point drift", () => {
    const x = calcBudget(settings, [expense({ actual: 0.1 }), expense({ actual: 0.2 })]);
    expect(x.spent).toBe(0.3);
  });
  it("flags going over budget, and handles no budget", () => {
    expect(calcBudget({ ...settings, budget: 1000 }, rows).overBudget).toBe(true);
    const none = calcBudget({ ...settings, budget: 0 }, rows);
    expect(none.overBudget).toBe(false);
    expect(none.percentSpent).toBe(0);
    expect(none.remaining).toBe(-16400.2);
  });
  it("empty budget is all zeros", () => {
    const e = calcBudget(settings, []);
    expect([e.spent, e.planned, e.paid, e.balance]).toEqual([0, 0, 0, 0]);
    expect(e.remaining).toBe(30000);
  });
  it("formats money in the planner currency", () => {
    expect(money(1234.5)).toBe("A$1,234.50");
    expect(money(-500, "$")).toBe("-$500.00");
  });
});
