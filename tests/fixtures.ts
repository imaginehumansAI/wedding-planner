import { DEFAULT_SETTINGS } from "@/lib/constants";
import type { Expense, Guest, PlannerData, SeatingTable, Task } from "@/lib/types";

export const settings = { ...DEFAULT_SETTINGS, budget: 30000, weddingDate: "2027-11-20" };

export const expense = (o: Partial<Expense>): Expense => ({
  id: crypto.randomUUID(), description: "", category: "", due: null, planned: null, actual: null, paid: null,
  vendor: "", phone: "", address: "", notes: "", ...o,
});
export const guest = (o: Partial<Guest>): Guest => ({
  id: crypto.randomUUID(), name: "", group: "", side: "", children: 0, tableId: null, rsvp: "", meal: "", diet: "",
  email: "", phone: "", address: "", state: "", country: "Australia", zip: "", saveTheDate: false, inviteSent: false, notes: "", ...o,
});
export const table = (o: Partial<SeatingTable>): SeatingTable => ({ id: crypto.randomUUID(), name: "", capacity: null, sortOrder: 0, notes: "", ...o });
export const task = (o: Partial<Task>): Task => ({ id: crypto.randomUUID(), text: "", phase: "p24", due: null, done: false, owner: "", ...o });

export function samplePlanner(): PlannerData {
  const t1 = table({ id: "t1", name: "Table 1", capacity: 10, sortOrder: 1 });
  const t2 = table({ id: "t2", name: "Table 2", capacity: 4, sortOrder: 2 });
  return {
    settings,
    tables: [t1, t2],
    guests: [
      guest({ id: "g1", name: "Priya Perera", side: "Bride", rsvp: "Yes", tableId: "t1", meal: "Fish", diet: "None", notes: "Malithi's aunt" }),
      guest({ id: "g2", name: "Sam and Jo Lee", side: "Groom", rsvp: "Yes", children: 2, tableId: "t2", meal: "Chicken", diet: "Gluten Free" }),
      guest({ id: "g3", name: "Alex Brown", side: "Both", rsvp: "No", tableId: "t2", email: "alex@example.com" }),
      guest({ id: "g4", name: "Nimal Silva", side: "Bride", rsvp: "", meal: "Vegetarian", diet: "Vegetarian" }),
    ],
    expenses: [
      expense({ description: "Venue hire", category: "Venue", planned: 12000, actual: 12500, paid: 5000 }),
      expense({ description: "Photographer", category: "Photography", planned: 4000, actual: 3800, paid: 3800 }),
      expense({ description: "Flowers", category: "Flowers & Decoration", planned: 2000 }),
    ],
    tasks: [task({ text: "Book the venue", done: true }), task({ text: "Book the photographer", phase: "p10" }), task({ text: "   " })],
    events: [{ id: "e1", section: "cer", time: "15:00", event: "Ceremony begins", notes: "" }],
    activity: [],
  };
}
