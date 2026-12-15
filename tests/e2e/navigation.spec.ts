import { choose, menu, modeTab, row, search, signUp, switchTo, test, expect } from "./fixtures";

test("browser history and bookmarks restore views, card pages and the guide", async ({ page }) => {
  await signUp(page, "history");
  await expect(page).toHaveURL(/\/app\/cards$/);
  await search(page, "Shivan Dragon");
  await row(page, "Shivan Dragon").click({ button: "right" });
  await page.locator("#ctxmenu .dd", { hasText: "Card page" }).click();
  await expect(page).toHaveURL(/\/app\/cards\/card\/[^/]+$/);
  const cardUrl = page.url();
  await modeTab(page, "Collection");
  await expect(page).toHaveURL(/\/app\/collection\?item=/);
  await page.goBack();
  await expect(page).toHaveURL(cardUrl);
  await expect(page.locator(".cardpage")).toBeVisible();
  await page.goForward();
  await expect(page.locator("#view-collection")).toBeVisible();
  await page.goto(cardUrl);
  await expect(page.locator(".cardpage")).toBeVisible();
  await menu(page, "Help", "About ManaWorks Vault");
  await expect(page.locator("#view-about")).toBeVisible();
  await page.goBack();
  await expect(page.locator(".cardpage")).toBeVisible();
});

test("collection and deck bookmarks and history restore the selected item", async ({ page }) => {
  await signUp(page, "itemhistory");
  const headers = { "x-mana-vault": "1" };
  const main = (await (await page.request.get("/api/collections")).json())[0] as { id: string };
  const other = await (await page.request.post("/api/collections", { headers, data: {
    name: "Second binder", description: "", completion: "none", finish: "any", kind: "collection", sets: [],
  } })).json() as { id: string };
  for (const name of ["First deck", "Second deck"]) {
    expect((await page.request.post("/api/decks", { headers, data: { name, format: "modern" } })).ok()).toBeTruthy();
  }
  await page.reload();
  await modeTab(page, "Collection");
  await expect(page).toHaveURL(new RegExp(`item=${main.id}`));
  await switchTo(page, "collection", "Second binder");
  await expect(page).toHaveURL(new RegExp(`item=${other.id}`));
  const collectionUrl = page.url();
  await page.goBack();
  await expect(page.locator("#view-collection .switcher")).toContainText("Main collection");
  await page.goForward();
  await expect(page.locator("#view-collection .switcher")).toContainText("Second binder");
  await page.goto(collectionUrl);
  await expect(page.locator("#view-collection .switcher")).toContainText("Second binder");

  await modeTab(page, "Decks");
  await switchTo(page, "deck", "First deck");
  await expect(page.locator("#view-deck .switcher")).toContainText("First deck");
  const firstUrl = page.url();
  await switchTo(page, "deck", "Second deck");
  await expect(page.locator("#view-deck .switcher")).toContainText("Second deck");
  const secondUrl = page.url();
  expect(secondUrl).not.toBe(firstUrl);
  await page.goBack();
  await expect(page.locator("#view-deck .switcher")).toContainText("First deck");
  await page.goForward();
  await expect(page.locator("#view-deck .switcher")).toContainText("Second deck");
  const firstId = new URL(firstUrl).searchParams.get("item");
  expect(firstId).toBeTruthy();
  let releaseFirst = () => {};
  const holdFirst = new Promise<void>((resolve) => { releaseFirst = resolve; });
  await page.route(`**/api/decks/${firstId}`, async (route) => { await holdFirst; await route.continue(); });
  const firstRequest = page.waitForRequest((request) => new URL(request.url()).pathname === `/api/decks/${firstId}`);
  await page.goBack();
  await firstRequest;
  await page.goForward();
  const firstResponse = page.waitForResponse((response) => new URL(response.url()).pathname === `/api/decks/${firstId}`);
  releaseFirst();
  await firstResponse;
  await expect(page.locator("#view-deck .switcher")).toContainText("Second deck");
  await page.unrouteAll({ behavior: "wait" });
  await page.goto(firstUrl);
  await expect(page.locator("#view-deck .switcher")).toContainText("First deck");

  const secondId = new URL(secondUrl).searchParams.get("item");
  let releaseSecond = () => {};
  const holdSecond = new Promise<void>((resolve) => { releaseSecond = resolve; });
  await page.route(`**/api/decks/${secondId}`, async (route) => { await holdSecond; await route.continue(); });
  const secondRequest = page.waitForRequest((request) => new URL(request.url()).pathname === `/api/decks/${secondId}`);
  await switchTo(page, "deck", "Second deck");
  await secondRequest;
  await modeTab(page, "Library");
  const secondResponse = page.waitForResponse((response) => new URL(response.url()).pathname === `/api/decks/${secondId}`);
  releaseSecond();
  await secondResponse;
  await expect(page.locator("#view-library")).toBeVisible();
  await page.unrouteAll({ behavior: "wait" });
});

test("card bookmarks retain their originating collection", async ({ page }) => {
  await signUp(page, "carditem");
  const collection = (await (await page.request.get("/api/collections")).json())[0] as { id: string };
  await page.request.post(`/api/collections/${collection.id}/cards`, {
    headers: { "x-mana-vault": "1" }, data: { cardId: "shivan", quantity: 1 },
  });
  await modeTab(page, "Collection");
  await row(page, "Shivan Dragon").click({ button: "right" });
  await page.locator("#ctxmenu .dd", { hasText: "Card page" }).click();
  await expect(page).toHaveURL(new RegExp(`/app/collection/card/shivan\\?item=${collection.id}`));
  const bookmark = page.url();
  await page.goBack();
  await expect(row(page, "Shivan Dragon")).toBeVisible();
  await page.goForward();
  await expect(page.locator(".cardpage h2")).toHaveText("Shivan Dragon");
  await page.goto(bookmark);
  await expect(page.locator(".cardpage h2")).toHaveText("Shivan Dragon");
  await page.locator(".cpback").click();
  await expect(row(page, "Shivan Dragon")).toBeVisible();
});

test("unavailable bookmarks report an error instead of opening another item", async ({ page }) => {
  await signUp(page, "missingitem");
  for (const [view, message] of [
    ["collection", /unavailable|not found|could not/i],
    ["deck", /unavailable|not found|could not/i],
    ["wiki", /unavailable|not found|could not/i],
    ["trade", /unavailable|not found|could not/i],
    ["purchases", /unavailable|not found|could not/i],
  ] as const) {
    await page.goto(`/app/${view}?item=missing-item`);
    await expect(page.locator("#st-msg")).toContainText(message);
  }
});

test("Wiki pages and purchase entries have individual history and bookmarks", async ({ page }) => {
  await signUp(page, "pagehistory");
  const headers = { "x-mana-vault": "1" };
  for (const title of ["First note", "Second note"]) {
    expect((await page.request.post("/api/notes/pages", { headers, data: { title } })).ok()).toBeTruthy();
  }
  for (const date of ["2026-11-01", "2026-11-02"]) {
    expect((await page.request.post("/api/purchases", { headers, data: {
      kind: "purchase", date, place: "Shop", currency: "usd", tax: 0, shipping: 0,
      lines: [{ product: "bundle", setCode: "lea", quantity: 1, cost: 40 }],
    } })).ok()).toBeTruthy();
  }
  await page.reload();
  await modeTab(page, "Wiki");
  await page.getByRole("treeitem", { name: /First note/ }).click();
  await expect(page.locator("input.ntitle")).toHaveValue("First note");
  const noteUrl = page.url();
  await page.getByRole("treeitem", { name: /Second note/ }).click();
  await expect(page.locator("input.ntitle")).toHaveValue("Second note");
  expect(page.url()).not.toBe(noteUrl);
  await page.goBack();
  await expect(page.locator("input.ntitle")).toHaveValue("First note");
  await page.goForward();
  await expect(page.locator("input.ntitle")).toHaveValue("Second note");
  await page.goto(noteUrl);
  await expect(page.locator("input.ntitle")).toHaveValue("First note");

  await modeTab(page, "Purchases");
  await page.getByRole("tab", { name: "History" }).click();
  const entries = page.locator(".ptable tbody tr.prow-entry");
  await expect(entries).toHaveCount(2);
  await entries.first().click();
  await expect(page.locator(".purchaseentry")).toBeVisible();
  const purchaseUrl = page.url();
  expect(purchaseUrl).toContain("?item=");
  await page.goBack();
  await expect(page.locator(".purchaseentry")).toHaveCount(0);
  await page.goForward();
  await expect(page.locator(".purchaseentry")).toBeVisible();
  await page.goto(purchaseUrl);
  await expect(page.locator(".purchaseentry")).toBeVisible();
});

test("trade selection follows browser history and survives reload", async ({ page }) => {
  await signUp(page, "tradehistory");
  const headers = { "x-mana-vault": "1" };
  for (const name of ["First trade", "Second trade"]) {
    expect((await page.request.post("/api/trades", { headers, data: { name } })).ok()).toBeTruthy();
  }
  await page.reload();
  await modeTab(page, "Trade");
  await choose(page, page.getByRole("button", { name: /^Trade/ }), { label: "First trade" });
  const firstUrl = page.url();
  await choose(page, page.getByRole("button", { name: /^Trade/ }), { label: "Second trade" });
  expect(page.url()).not.toBe(firstUrl);
  await page.goBack();
  await expect(page.getByRole("button", { name: /^Trade/ })).toContainText("First trade");
  await page.goForward();
  await expect(page.getByRole("button", { name: /^Trade/ })).toContainText("Second trade");
  await page.goto(firstUrl);
  await expect(page.getByRole("button", { name: /^Trade/ })).toContainText("First trade");
});

test("a signed-out bookmark returns to its destination after sign-in", async ({ page }) => {
  const name = await signUp(page, "bookmark");
  const note = await (await page.request.post("/api/notes/pages", {
    headers: { "x-mana-vault": "1" }, data: { title: "Bookmarked note" },
  })).json() as { id: string };
  await page.request.post("/api/logout", { headers: { "x-mana-vault": "1" }, data: {} });
  await page.goto(`/app/wiki?item=${encodeURIComponent(note.id)}`);
  await expect(page).toHaveURL(/\/login\?next=/);
  await page.fill("#name", name);
  await page.fill("#pw", "correct horse");
  await page.locator("#go").click();
  await expect(page).toHaveURL(new RegExp(`/app/wiki\\?item=${note.id}`));
  await expect(page.locator("input.ntitle")).toHaveValue("Bookmarked note");
});

test("an expired session returns to the page that triggered sign-in", async ({ page }) => {
  const name = await signUp(page, "expiredhistory");
  const headers = { "x-mana-vault": "1" };
  for (const title of ["Before expiration", "After expiration"]) {
    expect((await page.request.post("/api/notes/pages", { headers, data: { title } })).ok()).toBeTruthy();
  }
  await page.reload();
  await modeTab(page, "Wiki");
  await page.getByRole("treeitem", { name: /Before expiration/ }).click();
  await expect(page.locator("input.ntitle")).toHaveValue("Before expiration");
  await page.request.post("/api/logout", { headers, data: {} });
  await page.getByRole("treeitem", { name: /After expiration/ }).click();
  await expect(page).toHaveURL(/\/login\?next=/);
  await page.fill("#name", name);
  await page.fill("#pw", "correct horse");
  await page.locator("#go").click();
  await expect(page.locator("input.ntitle")).toHaveValue("After expiration");
});

test("sign-in ignores external return addresses", async ({ page }) => {
  const name = await signUp(page, "safereturn");
  await page.request.post("/api/logout", { headers: { "x-mana-vault": "1" }, data: {} });
  await page.goto(`/login?next=${encodeURIComponent("https://example.com/")}`);
  await page.fill("#name", name);
  await page.fill("#pw", "correct horse");
  await page.locator("#go").click();
  await expect(page).toHaveURL(/\/app\/cards$/);
});

test("phone browser back and forward restore the selected main view", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signUp(page, "phonehistory");
  await expect(page).toHaveURL(/\/app\/home$/);
  await page.locator("#ptabs").getByRole("button", { name: "Library" }).click();
  await expect(page.locator("#view-library")).toBeVisible();
  await page.goBack();
  await expect(page.locator("#view-home")).toBeVisible();
  await page.goForward();
  await expect(page.locator("#view-library")).toBeVisible();
  await page.reload();
  await expect(page.locator("#view-library")).toBeVisible();
  const note = await (await page.request.post("/api/notes/pages", {
    headers: { "x-mana-vault": "1" }, data: { title: "Phone bookmark" },
  })).json() as { id: string };
  await page.goto(`/app/wiki?item=${encodeURIComponent(note.id)}`);
  await expect(page.locator("input.ntitle")).toHaveValue("Phone bookmark");
});
