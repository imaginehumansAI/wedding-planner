// End-to-end check of the main flows in a real browser, against the local mock database.
// Run with: npm run e2e   (builds, starts the mock and the app, then runs this file)
import { chromium } from "playwright-core";
import assert from "node:assert/strict";

const BASE = process.env.BASE_URL ?? "http://localhost:3005";
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH ?? "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const p = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage();
const errors = [];
p.on("pageerror", (e) => errors.push(e.message));
const rt = (name) => p.locator(`.sd .rtable[aria-label^="${name},"]`);
const panel = () => p.locator(".sd .s-panel").first();
const step = (name) => console.log(`✓ ${name}`);

try {
  await p.goto(`${BASE}/`);
  await p.waitForURL(/\/login$/);
  step("signed-out visitors go to the login page");

  await p.fill("input[type=password]", "wrong");
  await p.click("button.btn");
  assert.match(await p.locator(".form-error").textContent(), /isn't right/);
  step("wrong password is refused");

  await p.fill("input[type=password]", "test-pass");
  await p.click("button.btn");
  await p.waitForSelector(".home-hero .hh-names");
  await p.waitForTimeout(700);
  assert.match(await p.locator(".home-hero .hh-names").textContent(), /Malithi.*Timal/s);
  step("right password opens the home page");

  await p.goto(`${BASE}/#guests`);
  await p.waitForTimeout(500);
  await p.click("[aria-label='Add guest']");
  await p.fill("#f-name", "Test Cousin");
  await p.selectOption("#f-rsvp", "Yes");
  await p.fill("#f-children", "1");
  await p.selectOption("#f-tableId", { label: "Table 3" });
  await p.click("dialog button:has-text('Save')");
  await p.waitForTimeout(800);
  await p.reload();
  await p.waitForTimeout(800);
  await p.setViewportSize({ width: 1440, height: 1000 });
  await p.goto(`${BASE}/#seating`);
  await p.waitForTimeout(600);
  await rt("Table 3").click();
  assert.match(await panel().textContent(), /2 of 8 seats taken.*Test Cousin/s);
  assert.match(await rt("Table 3").getAttribute("aria-label"), /2 of 8 seats taken/);
  await p.setViewportSize({ width: 390, height: 844 });
  step("a new guest with a child takes 2 seats and is saved");

  await p.setViewportSize({ width: 1440, height: 1000 });
  await p.goto(`${BASE}/#guests`);
  await p.waitForTimeout(500);
  await p.click(".attn button:has-text('Invite not sent')");
  const shown = await p.locator(".gd .gt-row:not(.gt-head)").count();
  assert.ok(shown >= 1);
  assert.match(await p.locator(".gt-foot").textContent(), new RegExp(`Showing ${shown} of`));
  await p.check(".gt-head input[type=checkbox]");
  await p.click(".bulk button:has-text('Mark invite sent')");
  await p.waitForTimeout(800);
  assert.match(await p.locator(".toast").textContent(), new RegExp(`Invite marked sent for ${shown} guest`));
  await p.waitForTimeout(300);
  assert.equal(await p.locator(".gd .gt-row:not(.gt-head)").count(), 0);
  assert.equal(await p.locator(".attn button:has-text('Not seated yet')").count(), 0);
  assert.equal(await p.locator(".g-side li:has-text('Both of us')").count(), 0);
  await p.setViewportSize({ width: 390, height: 844 });
  step("guests page: invite-not-sent filter and bulk 'mark invite sent' work");
  await p.setViewportSize({ width: 1440, height: 1000 });
  await p.goto(`${BASE}/#seating`);
  await p.waitForTimeout(600);

  await p.click(".sd button:has-text('Remove from table')");
  await p.waitForTimeout(600);
  assert.equal(await p.locator(".sd :text(\"Can't come but still seated\")").count(), 0);
  step("a guest who declined can be taken off their table");

  await rt("Table 4").click();
  await p.click(".sd [aria-label='Edit Table 4']");
  await p.click("dialog button:has-text('Delete table')");
  await p.click("dialog button.danger:has-text('Delete table')");
  await p.waitForTimeout(600);
  assert.match(await p.locator(".toast").textContent(), /Table 4 deleted/);
  await p.click(".toast button");
  await p.waitForTimeout(800);
  assert.equal(await rt("Table 4").count(), 1);
  step("deleting a table can be undone");

  await p.click(".to-seat-row:has-text('Nimal Silva')");
  await rt("Table 4").click();
  await p.waitForTimeout(800);
  assert.match(await p.locator(".toast").textContent(), /Nimal Silva is at Table 4/);
  assert.match(await panel().textContent(), /Table 4.*Nimal Silva/s);
  assert.equal(await p.locator(".to-seat-row:has-text('Nimal Silva')").count(), 0);
  await p.click(".sd [aria-label='Remove Nimal Silva from Table 4']");
  await p.waitForTimeout(600);
  assert.equal(await p.locator(".to-seat-row:has-text('Nimal Silva')").count(), 1);
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(300);
  const who = (await p.locator(".sm-banner .txt b").textContent()).trim();
  await p.locator(".sm-view .rtable").nth(1).click();
  await p.waitForTimeout(800);
  assert.match(await p.locator(".toast").textContent(), new RegExp(`${who} is at`));
  step("seating: pick a guest then a table, remove, and the phone 'tap a table' banner");

  await p.setViewportSize({ width: 1440, height: 1000 });
  await p.waitForTimeout(300);
  await p.click(".sd button.bridal.add");
  await p.waitForTimeout(800);
  assert.match(await p.locator(".toast").textContent(), /Bridal table added/);
  assert.match(await panel().textContent(), /Bridal table.*2 of 10 seats taken.*Malithi & Timal/s);
  const next = (await p.locator(".to-seat-row .txt b").first().textContent()).trim();
  await p.locator(".to-seat-row").first().click();
  await p.click(".sd button.bridal");
  await p.waitForTimeout(800);
  assert.match(await p.locator(".toast").textContent(), new RegExp(`${next} is at Bridal table`));
  assert.match(await p.locator(".sd button.bridal").getAttribute("aria-label"), /Bridal table, 3 of 10 seats taken/);
  await p.reload();
  await p.waitForTimeout(1000);
  assert.match(await p.locator(".sd button.bridal").getAttribute("aria-label"), /3 of 10 seats taken/);
  assert.equal(await p.locator(".sd .rtable[aria-label^='Bridal table']").count(), 0);
  await p.setViewportSize({ width: 390, height: 844 });
  step("bridal table: add it, the couple hold 2 seats, seat a guest there, and it is saved");

  await p.setViewportSize({ width: 1440, height: 1000 });
  await p.goto(`${BASE}/#budget`);
  await p.waitForTimeout(500);
  const owedNow = () => p.locator(".bd .b-legend div", { hasText: "Still to pay" }).locator("b").textContent();
  const owedBefore = await owedNow();
  await p.click(".bd button:has-text('Add expense')");
  await p.fill("#f-description", "Cake");
  await p.fill("#f-actual", "-5");
  await p.click("dialog button:has-text('Save')");
  await p.waitForTimeout(300);
  assert.equal(await p.locator("dialog[open]").count(), 1);
  await p.fill("#f-actual", "850.5");
  await p.fill("#f-paid", "200");
  await p.click("dialog button:has-text('Save')");
  await p.waitForTimeout(800);
  const owedAfter = await owedNow();
  const n = (s) => Number(s.replace(/[^0-9.]/g, ""));
  assert.equal(Math.round((n(owedAfter) - n(owedBefore)) * 100) / 100, 650.5);
  assert.match(await p.locator(".bt-row", { hasText: "Cake" }).textContent(), /A\$650\.50.*Owing/s);
  step("a new expense updates what is still to pay (actual - paid)");

  await p.click(".bd button:has-text('Add expense')");
  await p.fill("#f-description", "Florist deposit");
  await p.fill("#f-actual", "300");
  await p.fill("#f-due", "2026-01-05");
  await p.click("dialog button:has-text('Save')");
  await p.waitForTimeout(800);
  await p.click(".bd .seg-btn:has-text('Overdue')");
  assert.equal(await p.locator(".bd .bt-row:not(.bt-head):not(.bt-foot)").count(), 1);
  assert.match(await p.locator(".bd .bt-row", { hasText: "Florist deposit" }).textContent(), /Overdue/);
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(300);
  await p.click(".overdue-card:has-text('Florist deposit') button:has-text('Mark paid')");
  await p.waitForTimeout(800);
  assert.equal(await p.locator(".overdue-card:has-text('Florist deposit')").count(), 0);
  assert.match(await p.locator(".exp-row", { hasText: "Florist deposit" }).textContent(), /Paid/);
  step("budget: an overdue payment shows up, and 'Mark paid' clears it");

  // Home page: who is this, overdue alert, ticking a step, recent changes.
  await p.setViewportSize({ width: 1440, height: 1000 });
  await p.click(".bd button:has-text('Add expense')");
  await p.fill("#f-description", "Videographer");
  await p.fill("#f-actual", "3800");
  await p.fill("#f-due", "2026-12-10");
  await p.click("dialog button:has-text('Save')");
  await p.waitForTimeout(800);
  await p.goto(`${BASE}/`);
  await p.waitForTimeout(800);
  assert.equal(await p.locator(".countdown > div").count(), 3);
  await p.click(".who-pick button:has-text('Timal')");
  assert.match(await p.locator(".hh-hello").textContent(), /, Timal$/);
  assert.match(await p.locator(".attn-list .alert").textContent(), /Videographer payment is overdue.*A\$3,800/s);
  assert.match(await p.locator(".home-cards").textContent(), /A\$.*still owed · 1 overdue/s);
  const firstStep = (await p.locator(".home-two .step b").first().textContent()).trim();
  await p.click(".home-two .step .step-check >> nth=0");
  await p.waitForTimeout(1200);
  assert.ok(!(await p.locator(".home-two .steps").textContent()).includes(firstStep));
  const changes = await p.locator(".changes").textContent();
  assert.match(changes, new RegExp(`Timal.*ticked off “${firstStep}”`, "s"));
  assert.match(changes, /added Videographer for A\$3,800/);
  await p.reload();
  await p.waitForTimeout(900);
  assert.match(await p.locator(".hh-hello").textContent(), /, Timal$/);
  assert.match(await p.locator(".changes li").first().textContent(), /Timal.*ticked off/s);
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(300);
  assert.match(await p.locator(".overdue-banner").textContent(), /Videographer payment overdue/);
  assert.equal(await p.locator(".home-tiles .tile-h").count(), 4);
  step("home: countdown, who's this, overdue alert, tick a next step, recent changes saved");

  assert.deepEqual(errors, []);
  step("no errors in the page");
} finally {
  await b.close();
}
