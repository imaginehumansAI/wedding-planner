import { describe, expect, it } from "vitest";
import { expenseSchema, guestSchema, settingsSchema, tableSchema } from "@/lib/schemas";

describe("input validation", () => {
  it("rejects negative or non-numeric amounts", () => {
    expect(expenseSchema.safeParse({ description: "x", actual: -5 }).success).toBe(false);
    expect(expenseSchema.safeParse({ description: "x", actual: "abc" }).success).toBe(false);
  });
  it("rounds amounts to cents and treats blanks as empty", () => {
    expect(expenseSchema.parse({ description: "x", actual: "10.005", planned: "" })).toMatchObject({ actual: 10.01, planned: null });
  });
  it("older guest rows and backups without a family or group still load", () => {
    expect(guestSchema.parse({ name: "Danushka Perera" }).group).toBe("");
    expect(guestSchema.parse({ name: "Danushka Perera", group: "Perera family" }).group).toBe("Perera family");
  });
  it("guest defaults and limits", () => {
    expect(guestSchema.parse({ name: " Priya " })).toMatchObject({ name: "Priya", children: 0, tableId: null, country: "Australia" });
    expect(guestSchema.safeParse({ name: "x", children: -1 }).success).toBe(false);
    expect(guestSchema.safeParse({ name: "x", rsvp: "Maybe" }).success).toBe(false);
    expect(guestSchema.parse({ name: "x", tableId: "" }).tableId).toBeNull();
  });
  it("rejects ids that could break a query", () => {
    expect(guestSchema.safeParse({ id: "a,b)", name: "x" }).success).toBe(false);
  });
  it("table capacity is a whole number or empty", () => {
    expect(tableSchema.parse({ name: "T1", capacity: "10" }).capacity).toBe(10);
    expect(tableSchema.parse({ name: "T1", capacity: "" }).capacity).toBeNull();
    expect(tableSchema.safeParse({ name: "T1", capacity: 2.5 }).success).toBe(false);
  });
  it("settings drop empty list lines", () => {
    const s = settingsSchema.parse({ title: "M & T", bride: "", groom: "", weddingDate: "", venue: "", currency: "A$", budget: "100", categories: ["Venue", " ", ""], meals: [], diets: [] });
    expect(s).toMatchObject({ weddingDate: null, budget: 100, categories: ["Venue"] });
  });
});
