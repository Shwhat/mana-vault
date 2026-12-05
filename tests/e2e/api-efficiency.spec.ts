import { accountMenu, expect, menu, modeTab, search, signUp, test } from "./fixtures";
import type { Page } from "@playwright/test";

async function signInAdmin(page: Page) {
  await page.goto("/login");
  await page.fill("#name", "admin");
  await page.fill("#pw", "correct horse");
  await page.locator("#go").click();
  await page.waitForSelector("#titlebar, #ptabs");
}

test("administrative accounts load on demand without store-driven refetches", async ({ page }) => {
  let accounts = 0;
  page.on("request", (request) => {
    if (new URL(request.url()).pathname === "/api/admin/accounts" && request.method() === "GET") accounts++;
  });
  await signInAdmin(page);
  await page.waitForTimeout(1000);
  expect(accounts).toBe(0);
  await accountMenu(page, "Administration...");
  await expect(page.locator("#view-admin h1")).toHaveText("Accounts");
  await expect(page.locator(".admtable tbody tr").first()).toBeVisible();
  for (let i = 0; i < 6; i++) {
    await menu(page, "View", i % 2 ? "Light" : "Dark");
  }
  await page.waitForTimeout(2000);
  console.log(`API audit: account GETs after opening and six store updates = ${accounts}`);
  expect(accounts).toBe(1);
  await page.getByRole("link", { name: "Sign-up", exact: true }).click();
  await page.waitForTimeout(1000);
  expect(accounts).toBe(1);
  await page.getByRole("link", { name: "Accounts", exact: true }).click();
  await expect(page.locator(".admtable tbody tr").first()).toBeVisible();
  expect(accounts).toBe(1);
  await page.getByRole("link", { name: "Sign-up", exact: true }).click();
  await page.getByRole("link", { name: "Accounts", exact: true }).click();
  await expect(page.locator(".admtable tbody tr").first()).toBeVisible();
  expect(accounts).toBe(1);
  await page.getByRole("button", { name: "New account...", exact: true }).click();
  await page.locator("#f-name").fill(`audit${Date.now().toString(36)}`);
  await page.locator("dialog#dlg").getByRole("button", { name: "Create", exact: true }).click();
  await expect.poll(() => accounts).toBe(2);
});

test("saving an unchanged price preference does not write preferences", async ({ page }) => {
  await signUp(page, "efficient");
  await page.waitForTimeout(600);
  let writes = 0;
  page.on("request", (request) => {
    if (new URL(request.url()).pathname === "/api/prefs" && request.method() === "PUT") writes++;
  });
  await menu(page, "View", "Main price source...");
  await page.locator("dialog#dlg").getByRole("button", { name: "Save", exact: true }).click();
  await page.waitForTimeout(1000);
  console.log(`API audit: unchanged price preference PUTs = ${writes}`);
  expect(writes).toBe(0);
});

test("background status and inbox polling pause and resume", async ({ page }) => {
  await page.clock.install();
  await signInAdmin(page);
  await page.waitForTimeout(1000);
  let polls = 0;
  page.on("request", (request) => {
    if (["/api/catalog/status", "/api/admin/pictures", "/api/shares"].includes(new URL(request.url()).pathname)) polls++;
  });
  await page.evaluate(() => {
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await page.clock.runFor(120_000);
  await page.waitForTimeout(200);
  console.log(`API audit: hidden-page polls over 120s = ${polls}`);
  expect(polls).toBe(0);
  await page.evaluate(() => {
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "visible" });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect.poll(() => polls).toBeGreaterThan(0);
});

test("adding a card reuses the printing list already fetched", async ({ page }) => {
  await signUp(page, "printrequest");
  await search(page, "Lightning Bolt");
  let printings = 0;
  page.on("request", (request) => {
    if (/\/api\/cards\/[^/]+\/printings$/.test(new URL(request.url()).pathname)) printings++;
  });
  await page.locator("#view-cards .row").first().dblclick();
  await expect(page.locator("dialog#dlg .printpick")).toBeVisible();
  await expect(page.locator("dialog#dlg .printrow").first()).toBeVisible();
  expect(printings).toBe(1);
});

test("Notes does not reopen on store updates or automatically repeat failed saves", async ({ page }) => {
  await signUp(page, "noterequest");
  await modeTab(page, "Wiki");
  await page.locator("#view-wiki .wikihead").getByRole("button", { name: "New page..." }).click();
  await page.locator("dialog#dlg").getByRole("textbox", { name: "Title" }).fill("Request audit");
  await page.locator("dialog#dlg").getByRole("button", { name: "Make page" }).click();
  await expect(page.locator("input.ntitle")).toHaveValue("Request audit");
  let reads = 0;
  let writes = 0;
  page.on("request", (request) => {
    if (/\/api\/notes\/pages\/[^/]+$/.test(new URL(request.url()).pathname) && request.method() === "GET") reads++;
  });
  for (let i = 0; i < 6; i++) await menu(page, "View", i % 2 ? "Light" : "Dark");
  await page.waitForTimeout(500);
  expect(reads).toBe(0);
  await page.route("**/api/notes/pages/*", async (route) => {
    if (route.request().method() !== "PUT") return route.continue();
    writes++;
    await route.fulfill({ status: 503, contentType: "application/json", body: '{"error":"Temporary save failure"}' });
  });
  await page.locator(".notebody").click();
  await page.keyboard.type("Save once");
  await expect(page.locator(".nstatus")).toHaveText("Not saved");
  await page.waitForTimeout(2000);
  expect(writes).toBe(1);
});

test("engine cursor updates retain the polling delay and hidden pages resynchronize on return", async ({ page }) => {
  await signUp(page, "enginefrequency");
  const calls: Array<{ at: number; after: number; resync: boolean }> = [];
  const gameId = "frequency-game";
  let cursor = 0;
  await page.route("**/api/play/**", async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === "/api/play/options") return route.fulfill({ json: { gameTypes: [], deckTypes: [] } });
    if (url.pathname === "/api/play/games/active") return route.fulfill({ json: { games: [{ gameId, events: [] }], cursor: 0 } });
    if (url.pathname !== "/api/play/events") return route.continue();
    calls.push({ at: Date.now(), after: Number(url.searchParams.get("after")), resync: url.searchParams.get("resync") === "1" });
    cursor++;
    await route.fulfill({ json: { cursor, stream: "frequency-stream", events: [{
      id: cursor, event: { method: "GAME_UPDATE", objectId: gameId, messageId: cursor,
        data: { gameView: { turn: cursor, players: [], myHand: {} } } },
    }] } });
  });
  await modeTab(page, "Play");
  await page.getByRole("button", { name: `Resume engine game ${gameId}` }).click();
  await expect.poll(() => calls.length).toBeGreaterThanOrEqual(2);
  await page.waitForTimeout(1800);
  expect(calls.length).toBeLessThanOrEqual(6);
  for (let i = 1; i < calls.length; i++) {
    expect(calls[i]!.at - calls[i - 1]!.at).toBeGreaterThanOrEqual(550);
    expect(calls[i]!.after).toBeGreaterThan(calls[i - 1]!.after);
  }
  await page.evaluate(() => {
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await page.waitForTimeout(100);
  const before = calls.length;
  await page.waitForTimeout(1300);
  expect(calls.length).toBe(before);
  await page.evaluate(() => {
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "visible" });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect.poll(() => calls.length).toBeGreaterThan(before);
  expect(calls[before]!.resync).toBe(true);
});
