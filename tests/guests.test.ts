import { describe, expect, it } from "vitest";
import { calcGuests } from "@/lib/calc";
import { guest, settings } from "./fixtures";

describe("guest list (matches the sheet's GUEST LIST summary)", () => {
  const gs = [
    guest({ side: "Bride", children: 2, rsvp: "Yes", saveTheDate: true, inviteSent: true, meal: "Fish", diet: "None" }),
    guest({ side: "Groom", rsvp: "No", saveTheDate: true, meal: "Chicken", diet: "Gluten Free" }),
    guest({ side: "Both", children: 1, rsvp: "Yes", inviteSent: true, meal: "Fish", diet: "Vegetarian" }),
    guest({ side: "", rsvp: "" }),
  ];
  const g = calcGuests(settings, gs);

  it("counts entries per side", () => expect([g.Bride, g.Groom, g.Both, g.unassignedSide]).toEqual([1, 1, 1, 1]));
  it("total guests = entries + children", () => {
    expect(g.children).toBe(3);
    expect(g.total).toBe(7);
  });
  it("counts save the dates and invitations", () => expect([g.saveTheDateSent, g.invitesSent]).toEqual([2, 2]));
  it("RSVP yes/no and waiting = entries - yes - no", () => expect([g.yes, g.no, g.waiting]).toEqual([2, 1, 1]));
  it("people attending includes their children", () => expect(g.attendingPeople).toBe(5));
  it("meal and dietary counts follow the settings lists", () => {
    expect(Object.fromEntries(g.meals)).toEqual({ Fish: 2, Chicken: 1, Beef: 0, Pork: 0, Vegetarian: 0 });
    expect(Object.fromEntries(g.diets)).toMatchObject({ None: 1, "Gluten Free": 1, Vegetarian: 1 });
  });
  it("ignores negative children", () => expect(calcGuests(settings, [guest({ children: -3 })]).total).toBe(1));
});
