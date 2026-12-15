import { describe, expect, it } from "vitest";
import { fromAppBackup, fromPrototypeBackup, isPrototypeBackup, toBackup } from "@/lib/importer";
import { calcSeating } from "@/lib/calc";
import { samplePlanner } from "./fixtures";

const prototypeBackup = {
  app: "wedding-planner",
  version: 1,
  settings: { title: "Malithi & Timal", date: "2027-11-20", currency: "$", budget: 30000, categories: ["Venue"], meals: ["Fish"], diets: ["None"] },
  tables: [
    { id: "mxlj2hrtbro717", name: "Table 1", capacity: 20, order: 1 },
    { id: "mxlj2hrueagkvn", name: "Table 2", capacity: "", order: 2 },
  ],
  guests: [
    { id: "g1", name: "Priya", side: "Bride", children: "2", table: "mxlj2hrtbro717", rsvp: "Yes", std: true, invite: false, meal: "Fish" },
    { id: "g2", name: "Ghost", table: "missing-table", rsvp: "Maybe", side: "Cousin" },
  ],
  expenses: [{ id: "x1", desc: "Venue hire", category: "Venue", planned: "12000", actual: "12500", paid: 5000 }, { id: "x2", desc: "Flowers", planned: "", actual: "" }],
  tasks: [{ id: "k1", text: "Book venue", phase: "p24", done: true }, { id: "k2", text: "" }],
  events: [{ id: "e1", section: "cer", time: "15:00", event: "Ceremony" }],
};

describe("importing data from the first planner", () => {
  it("recognises planner backups only", () => {
    expect(isPrototypeBackup(prototypeBackup)).toBe(true);
    expect(isPrototypeBackup({ app: "other" })).toBe(false);
    expect(isPrototypeBackup(null)).toBe(false);
  });
  const { data } = fromPrototypeBackup(prototypeBackup);
  it("maps settings, turning plain $ into A$", () => {
    expect(data.settings).toMatchObject({ title: "Malithi & Timal", weddingDate: "2027-11-20", currency: "A$", budget: 30000 });
  });
  it("keeps table ids and capacity, blank capacity becomes null", () => {
    expect(data.tables).toEqual([
      expect.objectContaining({ id: "mxlj2hrtbro717", capacity: 20, sortOrder: 1 }),
      expect.objectContaining({ id: "mxlj2hrueagkvn", capacity: null, sortOrder: 2 }),
    ]);
  });
  it("maps guest fields and keeps seat assignments", () => {
    expect(data.guests[0]).toMatchObject({ id: "g1", children: 2, tableId: "mxlj2hrtbro717", saveTheDate: true, inviteSent: false, side: "Bride", rsvp: "Yes" });
    expect(calcSeating(data.tables, data.guests).tables[0].assigned).toBe(3);
  });
  it("cleans up bad values instead of failing", () => {
    expect(data.guests[1]).toMatchObject({ tableId: null, rsvp: "", side: "" });
  });
  it("maps expenses with blank amounts as empty", () => {
    expect(data.expenses[0]).toMatchObject({ description: "Venue hire", planned: 12000, actual: 12500, paid: 5000 });
    expect(data.expenses[1]).toMatchObject({ planned: null, actual: null });
  });
  it("drops blank tasks and keeps the rest", () => expect(data.tasks.map((t) => t.text)).toEqual(["Book venue"]));
  it("gives every row an id so 'replace' never deletes imported rows", () => {
    const r = fromPrototypeBackup({ app: "wedding-planner", guests: [{ name: "No id" }] });
    expect(r.data.guests[0].id).toMatch(/^[0-9a-f-]{36}$/);
  });
});

describe("backups from this app", () => {
  it("round-trip without losing data", () => {
    const original = samplePlanner();
    const { data } = fromAppBackup(JSON.parse(JSON.stringify(toBackup(original))));
    expect(data.guests.map((g) => [g.id, g.tableId, g.children, g.rsvp])).toEqual(original.guests.map((g) => [g.id, g.tableId, g.children, g.rsvp]));
    expect(data.tables).toEqual(original.tables);
    expect(data.expenses.map((e) => e.actual)).toEqual(original.expenses.map((e) => e.actual));
    expect(data.settings.weddingDate).toBe(original.settings.weddingDate);
  });
});
