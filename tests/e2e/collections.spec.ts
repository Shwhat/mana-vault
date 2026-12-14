import type { Browser, Page } from "@playwright/test";
import { menu, signUp, status, test, expect, useWorkspace, switchTo, choose, takePrinting } from "./fixtures";

const rows = (page: Page) => page.locator("#view-collection .row");

async function newCollection(page: Page, name: string, sets: string[] = []) {
  await menu(page, "File", "New collection...");
  await expect(page.locator("#f-name")).toBeFocused();
  await expect(page.locator("#f-completion")).toHaveAttribute("data-value", "none");
  await page.keyboard.type(name);
  if (sets.length) await choose(page, page.locator("#f-completion"), "main");
  for (const set of sets) {
    await page.fill("#set-search", set);
    await page.locator(".setrow", { hasText: set }).first().locator("input").check();
  }
  await page.locator(".dlgbtns .primary").click();
  await expect(status(page)).toHaveText(`${name} created`);
}

async function addFromSearch(page: Page, names: string[]) {
  await page.keyboard.press("1");
  for (const name of names) {
    await page.locator("#view-cards .row", { hasText: name }).first().click();
    await page.keyboard.press("Enter");
    await takePrinting(page);
    await expect(status(page)).toContainText(`${name} added to`);
  }
}

test("a new account has a Main collection that receives cards", async ({ page }) => {
  await signUp(page);
  await expect(page.locator("#st-toggles")).toContainText("ADDING TO: MAIN COLLECTION");
  await addFromSearch(page, ["Sol Ring"]);
  await expect(status(page)).toHaveText("Sol Ring added to Main collection");
  await expect(page.locator(".pgrp", { has: page.locator("h4", { hasText: /^Owned$/ }) })).toContainText("Main collection");
});

test("sealed inventory records confirmed cards and keeps packs unopened", async ({ page }) => {
  await signUp(page, "sealed");
  await page.keyboard.press("2");
  await page.getByRole("tab", { name: "Sealed", exact: true }).click();
  await page.getByRole("button", { name: "Add product..." }).click();
  const dialog = page.locator("dialog#dlg[open]");
  await dialog.getByLabel("Product name").fill("Example bundle");
  await dialog.getByLabel("Sealed quantity").fill("2");
  await dialog.getByLabel("Packs per product").fill("3");
  await dialog.getByRole("button", { name: "Save product" }).click();
  const product = page.locator("#view-collection .pgrp").filter({ has: page.getByText("Example bundle", { exact: true }) });
  await expect(product).toContainText("2 sealed");
  await product.getByRole("button", { name: "Open..." }).click();
  await dialog.getByLabel("Keep the 3 packs per product sealed").check();
  await dialog.getByRole("button", { name: "Find cards..." }).click();
  await dialog.getByRole("textbox", { name: "Find a card", exact: true }).fill("Sol Ring");
  await dialog.getByRole("option", { name: "Sol Ring", exact: true }).click();
  await dialog.getByRole("button", { name: /Regular/ }).click();
  await dialog.getByLabel("Quantity of Sol Ring").fill("2");
  await dialog.getByRole("button", { name: "Confirm opening" }).click();
  await expect(product).toContainText("1 sealed");
  await expect(page.locator("#view-collection .pgrp", { hasText: "Example bundle - sealed pack" })).toContainText("3 sealed");
  await product.getByText("Opening history", { exact: false }).click();
  await expect(product).toContainText("2 Sol Ring");
  await page.getByRole("tab", { name: "Cards", exact: true }).click();
  await expect(rows(page).filter({ hasText: "Sol Ring" })).toContainText("2");
  await page.reload();
  await page.waitForSelector("#titlebar");
  await page.keyboard.press("2");
  await page.getByRole("tab", { name: "Sealed", exact: true }).click();
  await expect(page.locator("#view-collection .pgrp", { hasText: "Example bundle - sealed pack" })).toContainText("3 sealed");
});

test("a purchase link separates sealed packs without duplicating purchase quantities", async ({ page }) => {
  await signUp(page, "sealedpurchase");
  const created = await page.request.post("/api/purchases", { headers: { "x-mana-vault": "1" }, data: {
    kind: "purchase", date: "2026-11-01", lines: [{ product: "booster_box", setCode: "lea", quantity: 2, cost: 100, packs: 3 }],
  } });
  expect(created.ok()).toBe(true);
  const purchase = await created.json();
  await page.keyboard.press("2");
  await page.getByRole("tab", { name: "Sealed", exact: true }).click();
  await page.getByRole("button", { name: "Link purchase..." }).click();
  const dialog = page.locator("dialog#dlg[open]");
  await dialog.getByRole("button", { name: "Link", exact: true }).click();
  const product = page.locator("#view-collection .pgrp", { hasText: "booster box" });
  await expect(product).toContainText("2 sealed");
  await product.getByRole("button", { name: "Keep packs sealed..." }).click();
  await dialog.getByRole("button", { name: "Keep packs sealed", exact: true }).click();
  await expect(product).toContainText("1 sealed");
  await expect(product).toContainText("3 loose");
  const current = await (await page.request.get(`/api/purchases/${purchase.id}`)).json();
  expect(current.lines[0]).toMatchObject({ quantity: 2, opened: 1, packsLeft: 6 });
});

test("catalog contents can be previewed and adjusted before opening", async ({ page }) => {
  await signUp(page, "sealedpreview");
  await page.keyboard.press("2");
  await page.getByRole("tab", { name: "Sealed", exact: true }).click();
  await page.getByRole("button", { name: "Add product..." }).click();
  const dialog = page.locator("dialog#dlg[open]");
  await dialog.getByLabel("Product name").fill("Beam Me Up Bundle");
  await dialog.getByRole("button", { name: "Find catalog product" }).click();
  await dialog.getByRole("button", { name: "Alpha Beam Me Up Bundle (LEA)" }).click();
  await dialog.getByRole("button", { name: "Save product" }).click();
  const product = page.locator("#view-collection .pgrp").filter({ has: page.getByText("Alpha Beam Me Up Bundle", { exact: true }) });
  await product.getByRole("button", { name: "Open..." }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  await dialog.getByRole("button", { name: "Add fixed contents preview" }).click();
  await expect(dialog.getByText("Variable contents are not added.")).toBeVisible();
  await dialog.getByLabel("Quantity of Serra Angel").fill("1");
  await dialog.getByRole("button", { name: "Confirm opening" }).click();
  await page.getByRole("tab", { name: "Cards", exact: true }).click();
  await expect(rows(page).filter({ hasText: "Serra Angel" })).toContainText("1");
  await expect(rows(page).filter({ hasText: "Llanowar Elves" })).toContainText("4");
});

test("collections link sets, show completion and missing cards", async ({ page }) => {
  await signUp(page);
  await newCollection(page, "Alpha binder", ["Limited Edition Alpha"]);
  await expect(page.locator("#view-collection .switcher")).toContainText("Alpha binder");
  await expect(page.locator(".colhead .badge.main")).toHaveCount(0);
  await page.locator(".colhead .addbtn").click();
  // + Add goes to the card search with the search box focused; Esc leaves the box
  await expect(page.getByRole("textbox", { name: "Search cards" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("textbox", { name: "Search cards" })).not.toBeFocused();
  await expect(page.locator("#st-toggles")).toContainText("ADDING TO: ALPHA BINDER");
  await page.keyboard.press("c");
  await expect(status(page)).toHaveText("New cards go to Main collection");
  await page.keyboard.press("c");
  await expect(status(page)).toHaveText("New cards go to Alpha binder");

  await addFromSearch(page, ["Sol Ring", "Dark Ritual"]);
  await page.keyboard.press("2");
  await page.locator(".colhead .seg button", { hasText: "Completion" }).click();
  await expect(page.locator(".stvalue")).toHaveText("25%");
  await expect(page.locator(".mrow", { hasText: "Limited Edition Alpha" })).toContainText("2 / 8");

  await page.locator(".seg button", { hasText: "Missing" }).click();
  await expect(page.locator("#view-collection .row")).toHaveCount(6);
  await choose(page, page.locator(".filterbar .picker").nth(1), "rare");
  await expect(page.locator("#view-collection .row")).toHaveCount(1);
  await page.locator("#view-collection .row", { hasText: "Shivan Dragon" }).getByRole("button", { name: "+ Collection" }).click();
  await expect(status(page)).toHaveText("Shivan Dragon added to Alpha binder");
  await expect(page.locator(".filterbar")).toContainText("0 of 5 missing");

  await page.getByRole("button", { name: "Export..." }).click();
  await expect(page.locator("#ex-what")).toHaveAttribute("data-value", "missing");
  await choose(page, page.locator("#ex-format"), "text");
  const download = page.waitForEvent("download");
  await page.locator("dialog[open]").getByRole("button", { name: "Export", exact: true }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe("alpha-binder-missing.txt");

  await page.locator('.tab[data-panel="collections"]').click();
  await page.locator(".colitem", { hasText: "Alpha binder" }).first().dispatchEvent("contextmenu");
  await page.locator("#ctxmenu .dd", { hasText: "Collection settings..." }).first().click();
  await choose(page, page.locator("#f-completion"), "all");
  await choose(page, page.locator("#f-finish"), "both");
  await page.locator(".dlgbtns .primary").click();
  await page.locator(".seg button", { hasText: "Completion" }).click();
  await expect(page.locator(".rulesline")).toContainText("Every printing (variants and promos too). One of each (regular and foil).");
  await expect(page.locator(".stsub")).toHaveText("3 of 16 owned, 13 missing");
  await expect(page.locator(".colitem", { hasText: "Alpha binder" })).toContainText("18%");
});

test("rows can be picked in bulk, removed, restored and moved", async ({ page }) => {
  await signUp(page);
  await addFromSearch(page, ["Sol Ring", "Dark Ritual", "Counterspell", "Serra Angel"]);
  await newCollection(page, "Trade box");
  await useWorkspace(page, "Collection");
  await switchTo(page, "collection", "Main collection");
  await expect(rows(page)).toHaveCount(4);

  await rows(page).nth(0).locator(".rowtitle").click();
  await rows(page).nth(2).locator(".rowtitle").click({ modifiers: ["Shift"] });
  await rows(page).nth(3).locator(".rowtitle").click({ modifiers: ["Control"] });
  await expect(page.locator(".pickbar")).toContainText("4 picked (4 cards)");
  await rows(page).nth(1).locator(".rowtitle").click({ modifiers: ["Control"] });
  await expect(page.locator(".pickbar")).toContainText("3 picked (3 cards)");
  await page.keyboard.press("Delete");
  await expect(page.locator("dialog[open]")).toContainText("Remove 3 entries (3 cards) from Main collection?");
  await page.locator("dialog[open]").getByRole("button", { name: "Remove all" }).click();
  await expect(status(page)).toHaveText("Removed 3 entries (3 cards) from Main collection");
  await expect(rows(page)).toHaveCount(1);
  await page.keyboard.press("Control+z");
  await expect(status(page)).toHaveText("Undone: Remove 3 entries");
  await expect(rows(page)).toHaveCount(4);

  await page.keyboard.press("Control+a");
  await expect(page.locator(".pickbar")).toContainText("4 picked");
  await page.locator(".pickbar").getByRole("button", { name: "Move...", exact: true }).click();
  await expect(page.locator("#f-to")).toHaveAttribute("data-value", /.+/);
  await page.locator(".dlgbtns .primary").click();
  await expect(status(page)).toHaveText("Moved 4 cards to Trade box");
  await expect(rows(page)).toHaveCount(0);
  await expect(page.locator(".colitem", { hasText: "Trade box" })).toContainText("4 cards");
  await page.keyboard.press("Control+z");
  await expect(rows(page)).toHaveCount(4);
});

async function account(browser: Browser, prefix: string) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 860 } });
  const page = await context.newPage();
  const name = await signUp(page, prefix);
  return { page, name, context };
}

test("collections and decks can be sent to another account", async ({ page, browser }) => {
  const other = await account(browser, "friend");
  await signUp(page, "owner");
  await addFromSearch(page, ["Sol Ring"]);

  await page.locator(".colitem", { hasText: "Main collection" }).first().dispatchEvent("contextmenu");
  await page.locator("#ctxmenu .dd", { hasText: "Send..." }).first().click();
  await choose(page, page.locator("#f-to"), { label: other.name });
  await choose(page, page.locator("#f-mode"), "copy");
  await page.locator(".dlgbtns .primary").click();
  await expect(status(page)).toHaveText(`Sent to ${other.name}. It is added when they accept it.`);
  await expect(page.locator("dialog[open]")).toHaveCount(0);

  // File, New deck...
  await menu(page, "File", "New deck...");
  await expect(page.locator("#f-name")).toBeFocused();
  await page.keyboard.type("Shared deck");
  await page.keyboard.press("Enter");
  await expect(page.locator("#docname")).toHaveText("Deck: Shared deck");
  await page.locator('.tab[data-panel="decks"]').click();
  await page.locator(".navitem", { hasText: "Shared deck" }).first().dispatchEvent("contextmenu");
  await page.locator("#ctxmenu .dd", { hasText: "Send..." }).first().click();
  await choose(page, page.locator("#f-to"), { label: other.name });
  await choose(page, page.locator("#f-mode"), "share");
  await page.locator(".dlgbtns .primary").click();

  await other.page.reload();
  await expect(other.page.locator("#acct .cbadge")).toHaveText("2");
  await other.page.locator("#acct").click();
  await other.page.locator("#dropdown .dd", { hasText: "Inbox (2)..." }).click();
  const offers = other.page.locator("dialog[open] .wsrow");
  await offers.filter({ hasText: "Main collection" }).getByRole("button", { name: "Accept..." }).click();
  await other.page.locator("#f-name").fill("Gift binder");
  await other.page.locator(".dlgbtns .primary").click();
  await expect(other.page.locator("#status #st-msg")).toHaveText("Main collection accepted");
  await expect(other.page.locator(".colitem", { hasText: "Gift binder" })).toContainText("1 cards");

  await other.page.locator("#acct").click();
  await other.page.locator("#dropdown .dd", { hasText: "Inbox (1)..." }).click();
  await other.page.locator("dialog[open] .wsrow", { hasText: "Shared deck" }).getByRole("button", { name: "Accept..." }).click();
  await other.page.locator(".dlgbtns .primary").click();
  await other.page.locator('.dtabs .tab[data-panel="decks"]').click();
  await expect(other.page.locator(".navitem", { hasText: "Shared deck" }).locator(".badge").first()).toHaveText("Shared");
  await other.page.locator(".navitem", { hasText: "Shared deck" }).click();
  await expect(other.page.locator("#view-deck, #docname").first()).toBeVisible();
  await expect(other.page.locator("#docname")).toHaveText("Deck: Shared deck");

  await page.locator('.tab[data-panel="decks"]').click();
  await page.locator(".navitem", { hasText: "Shared deck" }).first().dispatchEvent("contextmenu");
  await page.locator("#ctxmenu .dd", { hasText: "Rename..." }).first().click();
  await page.locator("#f-name").fill("Renamed deck");
  await page.locator(".dlgbtns .primary").click();
  await expect(status(page)).toHaveText("Deck renamed to Renamed deck");
  await page.locator(".navitem", { hasText: "Renamed deck" }).first().dispatchEvent("contextmenu");
  await page.locator("#ctxmenu .dd", { hasText: "Delete" }).first().click();
  await expect(page.locator("dialog[open]")).toContainText(`It is shared with ${other.name}, who will lose it too.`);
  await page.getByRole("button", { name: "Delete deck" }).click();
  await expect(status(page)).toHaveText("Renamed deck deleted");
  await other.page.reload();
  await other.page.locator('.dtabs .tab[data-panel="decks"]').click();
  await expect(other.page.locator(".navitem", { hasText: "deck" })).toHaveCount(0);
  await expect(other.page.locator("#docname")).toHaveText("");
  await other.context.close();
});
