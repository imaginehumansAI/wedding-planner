import { describe, expect, it } from "vitest";
import { calcTasks, daysUntil, formatTime, suggestedDue } from "@/lib/calc";
import { task } from "./fixtures";

describe("checklist (matches the sheet's CHECKLIST %)", () => {
  const ts = [
    task({ text: "A", phase: "p24", done: true }),
    task({ text: "B", phase: "p24" }),
    task({ text: "C", phase: "p24", done: true }),
    task({ text: "D", phase: "w1" }),
    task({ text: "  ", phase: "w1", done: true }),
  ];
  const t = calcTasks(ts);
  it("ignores blank tasks", () => expect(t.total).toBe(4));
  it("overall % rounds done/total", () => expect([t.done, t.left, t.pct]).toEqual([2, 2, 50]));
  it("per phase %", () => {
    expect(t.phases.find((p) => p.key === "p24")).toMatchObject({ total: 3, done: 2, pct: 67 });
    expect(t.phases.find((p) => p.key === "p6")).toMatchObject({ total: 0, pct: 0 });
  });
});

describe("dates", () => {
  const today = new Date(2026, 11, 15);
  it("days until the wedding", () => {
    expect(daysUntil("2026-12-25", today)).toBe(10);
    expect(daysUntil("2026-12-15", today)).toBe(0);
    expect(daysUntil(null, today)).toBeNull();
  });
  it("suggested due dates count back from the wedding and skip past dates", () => {
    expect(suggestedDue("2027-12-15", 10, today)).toBe("2027-12-05");
    expect(suggestedDue("2027-01-01", 730, today)).toBeNull();
    expect(suggestedDue(null, 10, today)).toBeNull();
  });
  it("formats 24h times as am/pm", () => {
    expect(formatTime("15:05")).toBe("3:05 pm");
    expect(formatTime("00:30")).toBe("12:30 am");
    expect(formatTime("")).toBe("");
  });
});
