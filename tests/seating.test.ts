import { describe, expect, it } from "vitest";
import { calcSeating, fitsAtTable, seatsFor } from "@/lib/calc";
import { guest, table } from "./fixtures";

describe("seating (matches the sheet's SEATING CHART)", () => {
  const t1 = table({ id: "t1", name: "Table 1", capacity: 8, sortOrder: 2 });
  const t2 = table({ id: "t2", name: "Table 2", capacity: 4, sortOrder: 1 });
  const t3 = table({ id: "t3", name: "Table 3", capacity: null, sortOrder: 3 });
  const gs = [
    guest({ id: "a", name: "Zoe", tableId: "t1", children: 2, rsvp: "Yes" }),
    guest({ id: "b", name: "Adam", tableId: "t1", rsvp: "Yes" }),
    guest({ id: "c", name: "Ben", tableId: "t2", children: 4, rsvp: "No" }),
    guest({ id: "d", name: "Cara", tableId: null }),
    guest({ id: "e", name: "Dan", tableId: "deleted-table" }),
  ];
  const s = calcSeating([t1, t2, t3], gs);

  it("each guest takes 1 seat plus their children", () => {
    expect(seatsFor(gs[0])).toBe(3);
    expect(seatsFor(guest({}))).toBe(1);
  });
  it("orders tables by their order and guests by name", () => {
    expect(s.tables.map((t) => t.id)).toEqual(["t2", "t1", "t3"]);
    expect(s.tables[1].guests.map((g) => g.name)).toEqual(["Adam", "Zoe"]);
  });
  it("assigned seats per table", () => expect(s.tables.map((t) => t.assigned)).toEqual([5, 4, 0]));
  it("seats total / occupied / available", () => {
    expect(s.totalSeats).toBe(12);
    expect(s.occupied).toBe(9);
    expect(s.available).toBe(3);
  });
  it("flags tables over capacity", () => {
    expect(s.overCapacity.map((t) => t.id)).toEqual(["t2"]);
    expect(s.overCapacity[0].over).toBe(1);
  });
  it("guests with no table or a deleted table are unassigned", () => {
    expect(s.unassigned.map((g) => g.name)).toEqual(["Cara", "Dan"]);
  });
  it("flags guests who said No but still have a seat", () => expect(s.declinedButSeated.map((g) => g.name)).toEqual(["Ben"]));
  it("fitsAtTable checks capacity including children", () => {
    expect(fitsAtTable(t1, gs, guest({ children: 3 }))).toBe(true); // 4 used + 4 = 8
    expect(fitsAtTable(t1, gs, guest({ children: 4 }))).toBe(false); // 4 used + 5 = 9
    expect(fitsAtTable(t3, gs, guest({ children: 30 }))).toBe(true); // no capacity set
  });
  it("moving a guest within the same table doesn't double count them", () => {
    expect(fitsAtTable(t1, gs, gs[0])).toBe(true);
  });
});
