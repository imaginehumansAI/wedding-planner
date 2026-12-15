import { describe, expect, it } from "vitest";
import { describeRemove, describeSave, describeSettings, timeAgo } from "@/lib/activity";
import { daysUntil, monthsUntil, parseDate } from "@/lib/calc";
import { activitySchema, taskSchema } from "@/lib/schemas";
import { fromAppBackup, toBackup } from "@/lib/importer";
import { expense, guest, samplePlanner, task } from "./fixtures";

describe("home countdown", () => {
  it("matches the mockup: 16 Dec 2026 to Fri 20 Aug 2027 is 247 days, 35 weeks, 8 months", () => {
    const today = new Date(2026, 11, 16, 0, 44);
    const days = daysUntil("2027-08-20", today)!;
    expect(days).toBe(247);
    expect(Math.floor(days / 7)).toBe(35);
    expect(monthsUntil(parseDate("2027-08-20")!, today)).toBe(8);
  });
  it("counts a month only once the day of the month is reached", () => {
    expect(monthsUntil(parseDate("2027-01-15")!, new Date(2026, 11, 16))).toBe(0);
    expect(monthsUntil(parseDate("2027-01-16")!, new Date(2026, 11, 16))).toBe(1);
  });
});

describe("recent changes text", () => {
  const d = samplePlanner();
  d.tables.push({ id: "t3", name: "Table 3", capacity: 10, sortOrder: 3, notes: "" });

  it("seats a whole family as one line", () => {
    const fam = [guest({ id: "a", name: "Asha", group: "Dissanayake family" }), guest({ id: "b", name: "Kumar", group: "Dissanayake family" })];
    const before = { ...d, guests: [...d.guests, ...fam] };
    expect(describeSave("guests", fam.map((g) => ({ ...g, tableId: "t3" })), before)).toBe("seated the Dissanayake family at Table 3");
    expect(describeSave("guests", [{ ...fam[0], tableId: "t3" }], before)).toBe("seated Asha at Table 3");
  });
  it("adds guests from one side", () => {
    const rows = [1, 2, 3, 4].map((i) => guest({ name: `G${i}`, side: "Bride" }));
    expect(describeSave("guests", rows, d)).toBe("added 4 guests from Malithi's side");
  });
  it("adds an expense with its amount", () => {
    expect(describeSave("expenses", [expense({ description: "Wedding rings", actual: 3900 })], d)).toBe("added Wedding rings for A$3,900");
  });
  it("records a payment", () => {
    const e = d.expenses[0];
    expect(describeSave("expenses", [{ ...e, paid: 7000 }], d)).toBe("paid A$2,000 for Venue hire");
  });
  it("ticks off a task", () => {
    const t = d.tasks[1];
    expect(describeSave("tasks", [{ ...t, done: true }], d)).toBe("ticked off “Book the photographer”");
  });
  it("describes deletes and settings", () => {
    expect(describeRemove("guests", guest({ name: "Nimal" }))).toBe("removed Nimal from the guest list");
    expect(describeSettings(d.settings, { ...d.settings, budget: 60000 })).toBe("set the budget to A$60,000");
  });
  it("says when", () => {
    const now = new Date(2026, 11, 16, 14, 0);
    expect(timeAgo(new Date(2026, 11, 16, 12, 0).toISOString(), now)).toBe("2 hours ago");
    expect(timeAgo(new Date(2026, 11, 15, 20, 0).toISOString(), now)).toBe("Yesterday");
  });
});

describe("task owner and change log input", () => {
  it("defaults owner to empty so older saves and backups still work", () => {
    expect(taskSchema.parse({ text: "x" }).owner).toBe("");
    expect(taskSchema.safeParse({ text: "x", owner: "Someone" }).success).toBe(false);
  });
  it("keeps the owner through a backup round trip", () => {
    const d = samplePlanner();
    d.tasks = [task({ id: "k1", text: "Book cars", owner: "Groom" })];
    const back = fromAppBackup(JSON.parse(JSON.stringify(toBackup(d))));
    expect(back.data.tasks[0].owner).toBe("Groom");
  });
  it("only accepts the two of you, and short text", () => {
    expect(activitySchema.safeParse({ who: "Bride", text: "added a guest" }).success).toBe(true);
    expect(activitySchema.safeParse({ who: "Mallory", text: "x" }).success).toBe(false);
    expect(activitySchema.safeParse({ who: "", text: "x".repeat(301) }).success).toBe(false);
  });
});
