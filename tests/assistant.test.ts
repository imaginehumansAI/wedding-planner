import { describe, expect, it } from "vitest";
import { ASSISTANT_MODEL, buildPlannerContext, SYSTEM_PROMPT } from "@/lib/assistant/prompt";
import { buildRequest } from "@/server/assistant";
import { samplePlanner } from "./fixtures";

describe("Claude assistant context", () => {
  const data = samplePlanner();
  const ctx = buildPlannerContext(data, new Date(2026, 11, 15));

  it("includes every guest with RSVP, seats, table, meal and diet", () => {
    for (const g of data.guests) expect(ctx).toContain(g.name);
    expect(ctx).toContain("Sam and Jo Lee | side: Groom | RSVP: Yes | children: 2 | seats: 3 | table: Table 2 | meal: Chicken | diet: Gluten Free");
    expect(ctx).toContain("Nimal Silva | side: Bride | RSVP: waiting");
  });
  it("includes tables with capacity and who sits there", () => {
    expect(ctx).toContain("- Table 2: capacity 4, 4 seats assigned");
    expect(ctx).toMatch(/Not seated yet:\n {2}- Nimal Silva/);
  });
  it("flags seating problems for Claude", () => {
    expect(ctx).toContain("Said No but still seated: Alex Brown");
  });
  it("includes budget totals computed by the app", () => {
    expect(ctx).toContain("Total spent (actual): A$16300.00");
    expect(ctx).toContain("Remaining budget: A$13700.00");
    expect(ctx).toContain("Balance still to pay: A$7500.00");
  });
  it("includes the checklist and schedule", () => {
    expect(ctx).toContain("[x] Book the venue");
    expect(ctx).toContain("15:00 Ceremony begins");
  });
  it("keeps guest contact details out of the context", () => {
    expect(ctx).not.toContain("alex@example.com");
  });
  it("wraps data in a tag the system prompt refers to", () => {
    expect(ctx.startsWith("<planner_data>")).toBe(true);
    expect(SYSTEM_PROMPT).toContain("<planner_data>");
  });
  it("system prompt covers the seating rules", () => {
    for (const s of ["1 seat plus 1 seat per child", "Never seat guests who said No", "Respect capacity", "children always sit"]) expect(SYSTEM_PROMPT).toContain(s);
  });
  it("builds a request on a current model with the fixed prompt first (cacheable) and live data second", () => {
    const req = buildRequest(data, [{ role: "user", content: "Suggest seating" }]);
    expect(req.model).toBe(ASSISTANT_MODEL);
    expect(ASSISTANT_MODEL).toBe("claude-opus-5-5");
    expect(req.system[0].text).toBe(SYSTEM_PROMPT);
    expect(req.system[1].text).toContain("<planner_data>");
    expect(req.messages).toEqual([{ role: "user", content: "Suggest seating" }]);
  });
});
