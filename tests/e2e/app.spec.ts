import { menu, row, search, signUp, status, test, expect, choose, takePrinting } from "./fixtures";

test("sign-in protects the app and accounts work", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/login$/);
  const name = await signUp(page, "acct");
  await expect(page.locator("#acct")).toHaveText(name);
  await page.locator("#acct").click();
  await page.locator("#dropdown .dd", { hasText: "Sign out" }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.fill("#name", name);
  await page.fill("#pw", "wrong password");
  await page.locator("#go").click();
  await expect(page.locator("#msg")).toHaveText("Wrong user name or password.");
  await page.fill("#pw", "correct horse");
  await page.locator("#go").click();
  await expect(page.locator("#titlebar")).toBeVisible();
});

test("search, filters and adding to the collection with undo", async ({ page }) => {
  await signUp(page);
  await search(page, "t:dragon");
  await expect(page.locator("#view-cards .row")).toHaveCount(1);
  await search(page, "mv>=5 c:w");
  await expect(page.locator("#view-cards .row")).toHaveCount(1);
  await expect(row(page, "Serra Angel")).toBeVisible();
  await search(page, "bad:filter");
  await expect(page.locator(".emptynote.err")).toContainText('Unsupported search filter "bad"');

  await search(page, "");
  await choose(page, page.locator("#flt-rarity"), "mythic");
  await expect(page.locator("#view-cards .row")).toHaveCount(1);
  await page.locator(".pbody .btn", { hasText: "Clear filters" }).click();

  await search(page, "Dark Ritual");
  await page.keyboard.press("ArrowDown");
  await expect(page.locator(".ident")).toHaveText("Dark Ritual");
  await page.keyboard.press("Enter");
  // adding opens the printing chooser titled with where the card goes; Enter takes the printing shown
  await expect(page.locator("dialog[open] .dlghead")).toHaveText("Add Dark Ritual to Main collection");
  await takePrinting(page);
  await expect(status(page)).toHaveText("Dark Ritual added to Main collection");
  await page.keyboard.press("f");
  await page.keyboard.press("Enter");
  await takePrinting(page);
  await expect(status(page)).toHaveText("Dark Ritual (foil) added to Main collection");
  await page.keyboard.press("f");
  await expect(page.locator(".pgrp", { has: page.locator("h4", { hasText: /^Owned$/ }) })).toContainText(/This printing\s*\d+ regular, \d+ foil/);

  await page.keyboard.press("2");
  const entry = page.locator("#view-collection .row", { hasText: "Dark Ritual" });
  await expect(entry).toHaveCount(2);
  const regular = entry.filter({ hasNot: page.locator(".badge.foil") });
  const start = Number(await regular.locator(".qn").textContent());
  await regular.getByRole("button", { name: "Add one Dark Ritual" }).click();
  await expect(regular.locator(".qn")).toHaveText(String(start + 1));
  await page.keyboard.press("Control+z");
  await expect(status(page)).toContainText("Undone");
  await expect(regular.locator(".qn")).toHaveText(String(start));
  await page.keyboard.press("Control+y");
  await expect(regular.locator(".qn")).toHaveText(String(start + 1));
  // undoing an add that brings a count to zero removes the entry
  await regular.getByRole("button", { name: /Remove Dark Ritual from collection/ }).click();
  await page.locator("dialog[open]").getByRole("button", { name: "Remove all" }).click();
  await expect(regular).toHaveCount(0);
  await page.keyboard.press("Control+z");
  await expect(status(page)).toHaveText("Undone: Remove Dark Ritual");
  await expect(regular.locator(".qn")).toHaveText(String(start + 1));
  // presses made while an undo is still running are queued, not dropped
  await page.keyboard.press("Control+z");
  await page.keyboard.press("Control+y");
  await expect(status(page)).toHaveText(`Redone: Dark Ritual quantity ${start + 1}`);
  await expect(regular.locator(".qn")).toHaveText(String(start + 1));
});

test("deck building with zones, moves and undo", async ({ page }) => {
  await signUp(page);
  await menu(page, "File", "New deck...");
  await expect(page.locator("dialog[open] .dlghead")).toHaveText("New deck");
  await expect(page.locator("#f-name")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(status(page)).toHaveText("Enter a deck name");
  await page.keyboard.type("Burn test");
  await page.keyboard.press("Enter");
  await expect(page.locator("#docname")).toHaveText("Deck: Burn test");
  // a new deck is open while card search stays in front
  await expect(page.locator("#modetabs .mtab.active")).toHaveText("Search");

  await search(page, "Lightning Bolt");
  await row(page, "Lightning Bolt").click();
  await page.keyboard.press("Shift+Enter");
  await takePrinting(page);
  await expect(status(page)).toHaveText("Lightning Bolt added to Burn test");
  await page.keyboard.press("Shift+Enter");
  await takePrinting(page);
  await expect(page.getByText("Commander, 2 cards", { exact: true })).toBeVisible();
  // Z cycles All, Commander, Main, Sideboard and Maybe
  for (const key of ["z", "z", "z"]) await page.keyboard.press(key);
  await expect(page.locator("#st-toggles")).toContainText("ZONE: SIDEBOARD");
  const decks = await (await page.request.get("/api/decks")).json() as { id: string; name: string }[];
  const deckId = decks.find((deck) => deck.name === "Burn test")!.id;
  let written = false;
  let reads = 0;
  let releaseRefresh = () => {};
  let refreshStarted = () => {};
  const holdRefresh = new Promise<void>((resolve) => { releaseRefresh = resolve; });
  const refreshPending = new Promise<void>((resolve) => { refreshStarted = resolve; });
  await page.route("**/api/decks/**", async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (path === `/api/decks/${deckId}/cards` && request.method() === "POST") {
      written = true;
    } else if (written && path === `/api/decks/${deckId}` && request.method() === "GET" && ++reads === 2) {
      refreshStarted();
      await holdRefresh;
    }
    await route.continue();
  });
  // another printing, picked in the chooser
  await page.keyboard.press("Shift+Enter");
  await page.locator("dialog[open] .printrow").nth(1).click();
  await expect(status(page)).toHaveText("Lightning Bolt added to Burn test (sideboard)");

  await refreshPending;
  await page.keyboard.press("3");
  releaseRefresh();
  // a zone shows only that zone; Z on to All shows every zone again
  await expect(page.locator("#view-deck .boardhead")).toHaveText(["Sideboard 1"]);
  await page.unrouteAll({ behavior: "wait" });
  for (const key of ["z", "z"]) await page.keyboard.press(key);
  await expect(page.locator("#view-deck .boardhead")).toHaveText(["Main deck 2", "Sideboard 1"]);
  const side = page.locator("#view-deck .row").nth(1);
  await choose(page, side.locator(".zonesel"), "main");
  await expect(page.locator("#view-deck .boardhead")).toHaveText(["Main deck 3"]);
  await expect(page.locator("#view-deck .row")).toHaveCount(2);
  await page.keyboard.press("Control+z");
  await expect(page.locator("#view-deck .boardhead")).toHaveText(["Main deck 2", "Sideboard 1"]);
  await page.locator("#view-deck .row").first().getByRole("button", { name: /Remove Lightning Bolt from deck/ }).click();
  await page.locator("dialog[open]").getByRole("button", { name: "Remove all" }).click();
  await expect(page.locator("#view-deck .boardhead")).toHaveText(["Sideboard 1"]);
  await page.keyboard.press("Control+z");
  await expect(page.locator("#view-deck .boardhead")).toHaveText(["Main deck 2", "Sideboard 1"]);

  await menu(page, "File", "Export...");
  await choose(page, page.locator("#ex-what"), "deck");
  await choose(page, page.locator("#ex-format"), "text");
  const download = page.waitForEvent("download");
  await page.locator("dialog[open]").getByRole("button", { name: "Export", exact: true }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe("burn-test.txt");
});

test("collection CSV import shows the detected format, a preview and the review panel", async ({ page }) => {
  await signUp(page);
  await menu(page, "File", "Import...");
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Choose file..." }).click();
  await (await chooser).setFiles({
    name: "cards.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("Count,Name,Edition,Foil\n2,Sol Ring,lea,\n1,Not A Real Card,,\n3,Counterspell,,foil\n"),
  });
  await expect(page.locator("dialog[open]")).toContainText("2 lines (5 cards) match. 1 lines are skipped.");
  await expect(page.locator("#io-format")).toContainText("Detected: Moxfield CSV");
  await page.locator("dialog[open]").getByRole("button", { name: "Import", exact: true }).click();
  await expect(status(page)).toHaveText("Imported 5 cards from 2 lines into Main collection");
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  await expect(page.locator(".revhead")).toContainText("Imported: 2 matched lines (5 cards), 1 skipped");
  await page.keyboard.press("2");
  await expect(page.locator("#view-collection .row", { hasText: "Counterspell" }).locator(".badge.foil")).toBeVisible();
  await expect(page.locator(".dgbody .msg", { hasText: "Not A Real Card" })).toContainText("No card with this name exists in the card database");
});

test("decklist import into a deck", async ({ page }) => {
  await signUp(page);
  await menu(page, "File", "New deck...");
  await expect(page.locator("#f-name")).toBeFocused();
  await page.keyboard.type("Imported");
  await page.keyboard.press("Enter");
  await expect(page.locator("#docname")).toHaveText("Deck: Imported");
  await menu(page, "File", "Import...");
  await page.locator("dialog[open]").getByRole("button", { name: "Deck", exact: true }).click();
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Choose file..." }).click();
  await (await chooser).setFiles({
    name: "deck.txt", mimeType: "text/plain",
    buffer: Buffer.from("Commander\n1 Atraxa, Praetors' Voice\n\nDeck\n1 Sol Ring\n4 Llanowar Elves\nSideboard\n2 Swords to Plowshares\n"),
  });
  await expect(page.locator("dialog[open]")).toContainText("4 lines (8 cards) match");
  await page.locator("dialog[open]").getByRole("button", { name: "Import", exact: true }).click();
  await expect(status(page)).toHaveText("Imported 8 cards from 4 lines into Imported");
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  await page.keyboard.press("3");
  await expect(page.locator("#view-deck .boardhead")).toHaveText(["Commander 1", "Main deck 5", "Sideboard 2"]);
});

test("theme and preferences are saved per account", async ({ page }) => {
  await signUp(page);
  await menu(page, "View", "Dark theme");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(status(page)).toHaveText("Dark theme");
  await page.keyboard.press("f");
  await page.waitForTimeout(700);
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.locator("#st-toggles .pt").first()).toHaveClass(/on/);
});

test("panels close, reopen, float and workspaces apply", async ({ page }) => {
  await signUp(page);
  await page.locator('.dtabs .tab[data-panel="card"] .tabx').click();
  await expect(page.locator('.dtabs .tab[data-panel="card"]')).toHaveCount(0);
  await menu(page, "View", "Card panel");
  await expect(page.locator('.dtabs .tab[data-panel="card"]')).toHaveCount(1);

  const tab = page.locator('.dtabs .tab[data-panel="filters"]');
  const box = await tab.boundingBox();
  const target = await page.locator("#dockmid").boundingBox();
  if (!box || !target) throw new Error("layout not found");
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(target.x + target.width / 2, target.y + target.height / 2, { steps: 8 });
  await expect(page.locator("#dockhint")).toBeVisible();
  await page.mouse.up();
  await expect(page.locator('.dfloat .tab[data-panel="filters"]')).toBeVisible();

  // a floating window dragged by its grip onto a docked panel joins it as a tab
  const grip = await page.locator(".dfloat .dgrip").boundingBox();
  const cardTabs = await page.locator('.dtabs:has(.tab[data-panel="card"])').boundingBox();
  if (!grip || !cardTabs) throw new Error("floating window not found");
  await page.mouse.move(grip.x + 20, grip.y + grip.height / 2);
  await page.mouse.down();
  await page.mouse.move(cardTabs.x + cardTabs.width / 2, cardTabs.y + cardTabs.height / 2, { steps: 8 });
  await expect(page.locator("#dockhint")).toBeVisible();
  await page.mouse.up();
  await expect(page.locator(".dfloat")).toHaveCount(0);
  await expect(page.locator('.dgroup:has(.tab[data-panel="card"]) .tab[data-panel="filters"]')).toBeVisible();

  await page.locator("#acct").dispatchEvent("mousedown");
  await page.locator("#dropdown .dd", { hasText: "Collection workspace" }).first().click();
  await expect(status(page)).toHaveText("Collection workspace");
  await expect(page.locator("#view-collection")).toBeVisible();
  await expect(page.locator(".dfloat")).toHaveCount(0);
  await expect(page.locator('.dtabs .tab[data-panel="review"]')).toBeVisible();
});

test("the menu bar opens menus and switches between them; the mode tabs switch the program", async ({ page }) => {
  await signUp(page);
  await expect(page.locator("#toolbar, .rtab, .rpanel")).toHaveCount(0);
  await expect(page.locator("#menubar .mbtn")).toHaveText(["File", "Edit", "View", "Help"]);
  await page.locator('#menubar .mbtn[data-menu="File"]').dispatchEvent("mousedown");
  await expect(page.locator("#dropdown")).toContainText("New collection...");
  await expect(page.locator("#dropdown")).toContainText("Scan card...");
  // moving to another menu while one is open opens that one
  await page.locator('#menubar .mbtn[data-menu="View"]').hover();
  await expect(page.locator("#dropdown")).toContainText("Dark theme");
  await expect(page.locator("#dropdown")).toContainText("Prices on pictures");
  await expect(page.locator("#dropdown")).not.toContainText("Customize ribbon");
  await page.keyboard.press("Escape");
  await expect(page.locator("#dropdown")).toHaveCount(0);
  // tabs switch the program
  await expect(page.locator("#modetabs .mtab")).toHaveText(["Home", "Search", "Collection", "Library", "Decks", "Play", "Trade", "Proxies", "Purchases", "Wiki"]);
  for (const [name, view] of [["Wiki", "#view-wiki"], ["Purchases", "#view-purchases"], ["Proxies", "#view-proxies"], ["Trade", "#view-trade"], ["Library", "#view-library"], ["Collection", "#view-collection"], ["Search", "#view-cards"]] as const) {
    await page.locator("#modetabs .mtab", { hasText: name }).click();
    await expect(page.locator(view)).toBeVisible();
    await expect(page.locator("#modetabs .mtab.active")).toHaveText(name);
  }
  await menu(page, "Edit", "Find");
  await expect(page.getByRole("textbox", { name: "Search cards" })).toBeFocused();
});

test("About guide opens, navigates and closes", async ({ page }) => {
  await signUp(page);
  await menu(page, "Help", "About ManaWorks Vault");
  await expect(page).toHaveURL(/\/about$/);
  await expect(page.locator(".abpage h1")).toHaveText("Overview");
  await expect(page.locator("#view-about .phwhere")).toHaveText(/^Version /);
  await page.locator(".abpager a", { hasText: "Next: Capabilities" }).click();
  await expect(page.locator(".abpage h1")).toHaveText("Capabilities");
  await page.goto("/about/decks");
  await expect(page.locator(".abpage h1")).toHaveText("Decks");
  await page.goto("/about/nope");
  await expect(page.locator(".abpage")).toContainText("Page not found");
  // right after a page load the key handler attaches a moment after the first paint
  await expect(async () => {
    await page.keyboard.press("Escape");
    await expect(page.locator("#view-about")).toHaveCount(0, { timeout: 500 });
  }).toPass();
  await expect(page).toHaveURL(/\/app\/cards$/);
});

test("Help searches guide sections on desktop and phone", async ({ page }) => {
  await signUp(page, "guidesearch");
  await page.locator('#menubar [data-menu="Help"]').dispatchEvent("mousedown");
  await page.getByLabel("Search user guide").fill("source line");
  await page.getByRole("button", { name: /Notes and the Wiki: Web pages/ }).click();
  await expect(page.locator("#view-about .abpage h1")).toHaveText("Notes and the Wiki");
  await expect(page.locator("#view-about .abpage h2", { hasText: "Web pages" })).toBeInViewport();

  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  await page.locator(".pmsection").filter({ has: page.locator("summary", { hasText: "Help" }) }).locator("summary").click();
  await page.getByLabel("Search user guide").fill("source line");
  await page.getByRole("button", { name: /Notes and the Wiki: Web pages/ }).click();
  await expect(page.locator("#view-about .abpage h2", { hasText: "Web pages" })).toBeInViewport();
});

test("Card panel shows expandable format legality and rulings", async ({ page }) => {
  await signUp(page, "card-info");
  await page.route(/\/api\/cards\/[^/?]+$/, async (route) => {
    const response = await route.fetch();
    const card = await response.json() as Record<string, unknown>;
    const legalities = card.name === "Sol Ring" ? JSON.stringify({ commander: "legal", vintage: "restricted", legacy: "banned", modern: "not_legal" }) : "{";
    await route.fulfill({ response, json: { ...card, legalities } });
  });
  let attempts = 0;
  await page.route("**/api/cards/*/rulings", (route) => {
    attempts += 1;
    return attempts === 1
      ? route.fulfill({ status: 503, json: { error: "Rulings unavailable" } })
      : route.fulfill({ json: attempts === 2 ? [{ date: "2026-01-02", text: "A dated ruling." }] : [] });
  });
  await search(page, "Sol Ring");
  await page.locator("#view-cards .row", { hasText: "Sol Ring" }).first().locator(".rowtitle b").click();
  const panel = page.locator(".pbody").filter({ has: page.locator("summary", { hasText: "Format legality" }) });
  const legality = panel.locator("details").filter({ has: page.locator("summary", { hasText: "Format legality" }) });
  await legality.locator("summary").click();
  await expect(legality).toContainText("Commander");
  await expect(legality).toContainText("restricted");
  await expect(legality).toContainText("banned");
  await expect(legality).toContainText("not legal");
  const rulings = panel.locator("details").filter({ has: page.locator("summary", { hasText: "Rulings" }) });
  expect(attempts).toBe(0);
  await rulings.locator("summary").click();
  await expect(rulings.getByRole("alert")).toContainText("Rulings unavailable");
  await rulings.getByRole("button", { name: "Retry" }).click();
  await expect(rulings).toContainText("2026-01-02");
  await expect(rulings).toContainText("A dated ruling.");
  const prices = panel.locator("details").filter({ has: page.locator("summary", { hasText: /^Prices$/ }) });
  await prices.locator("summary").click();
  await expect(prices).not.toHaveAttribute("open");
  await search(page, "Lightning Bolt");
  await page.locator("#view-cards .row", { hasText: "Lightning Bolt" }).first().locator(".rowtitle b").click();
  await expect(panel.locator(".ident")).toHaveText("Lightning Bolt");
  expect(attempts).toBe(2);
  await legality.locator("summary").click();
  await rulings.locator("summary").click();
  await expect(legality.getByRole("alert")).toContainText("Could not read format legality");
  await expect(rulings).toContainText("No rulings");
  await expect(rulings).not.toContainText("A dated ruling.");
});

test("Card panel offers the app card page sections and browses versions without changing selection", async ({ page }) => {
  await signUp(page, "card-sections");
  await page.route(/\/api\/cards\/bolt-m10$/, async (route) => {
    const response = await route.fetch();
    const card = await response.json() as Record<string, unknown>;
    await route.fulfill({ response, json: { ...card, power: "3", toughness: "4" } });
  });
  let versionRequests = 0;
  await page.route("**/api/cards/*/printings", (route) => {
    versionRequests += 1;
    return versionRequests === 1 ? route.fulfill({ status: 503, json: { error: "Versions unavailable" } }) : route.continue();
  });
  let marketRequests = 0;
  await page.route("**/api/cards/*/market", (route) => {
    marketRequests += 1;
    return marketRequests === 1 ? route.fulfill({ status: 503, json: { error: "Market unavailable" } }) : route.fulfill({ json: {
      mainSource: "cardkingdom", prices: [{ store: "cardkingdom", label: "Card Kingdom", currency: "USD", r: 4, rf: null, re: null, b: null, bf: null, be: null }],
      hasRecord: true, foundIn: [{ id: "box", name: "Example Box", setCode: "m10", product: "box", productLabel: "Boxes", deckName: null, deckCode: null, finishes: [0] }],
      printedText: "Printed wording.", oracleText: "Oracle wording.", printedType: "Printed Instant", typeLine: "Instant",
      leadership: { commander: true, oathbreaker: false, brawl: false }, isReprint: true,
    } });
  });
  let historyRequests = 0;
  await page.route("**/api/cards/*/prices", (route) => {
    historyRequests += 1;
    return historyRequests === 1 ? route.fulfill({ status: 503, json: { error: "History unavailable" } })
      : route.fulfill({ json: [{ day: "2026-01-02", usd: 2.5, usdFoil: null, usdEtched: null }] });
  });
  await page.route("**/api/cards/*/store-history", (route) => route.fulfill({ json: [] }));
  await search(page, "Lightning Bolt");
  await page.locator("#view-cards .row", { hasText: "Lightning Bolt" }).first().locator(".rowtitle b").click();
  const panel = page.locator(".cardpanel");
  const section = (name: string) => panel.locator("details").filter({ has: page.locator("summary", { hasText: new RegExp(`^${name}$`) }) });
  await expect(panel.locator(".ident")).toHaveText("Lightning Bolt");
  await expect(panel).toContainText("3/4");
  expect(versionRequests).toBe(0);
  const versions = section("Versions");
  await versions.locator("summary").focus();
  await page.keyboard.press("Enter");
  await expect(versions.getByRole("alert")).toContainText("Versions unavailable");
  await versions.getByRole("button", { name: "Retry" }).click();
  await expect(versions.getByRole("button", { name: /Limited Edition Alpha/ })).toBeVisible();
  const prices = section("Store prices");
  await prices.locator("summary").click();
  await expect(prices.getByRole("alert")).toContainText("Market unavailable");
  await prices.getByRole("button", { name: "Retry" }).click();
  await expect(prices).toContainText("Card Kingdom (main)");
  await expect(prices).toContainText("$4.00");
  const details = section("Printed text and leadership");
  await details.locator("summary").click();
  await details.getByRole("button", { name: "Printed" }).click();
  await expect(details).toContainText("Printed wording.");
  await expect(details).toContainText("Can lead Commander");
  await expect(details).toContainText("Reprint");
  const history = section("Price history");
  await history.locator("summary").click();
  await expect(history.getByRole("alert")).toContainText("History unavailable");
  await history.getByRole("button", { name: "Retry" }).click();
  await expect(history.getByRole("img", { name: /Price history/ })).toBeVisible();
  await expect.poll(() => panel.evaluate((element) => element.scrollWidth <= element.clientWidth + 1)).toBe(true);
  const found = section("Found in");
  await found.locator("summary").click();
  await expect(found.getByRole("button", { name: /Example Box/ })).toBeVisible();
  const originalUrl = page.url();
  await versions.getByRole("button", { name: /Limited Edition Alpha/ }).focus();
  await page.keyboard.press("Enter");
  await expect(panel).toContainText("Limited Edition Alpha (LEA)");
  await expect(panel.getByRole("button", { name: "Back to selected card" })).toBeVisible();
  await expect(panel.getByRole("button", { name: "Add as proxy" })).toBeVisible();
  await expect(panel.getByRole("button", { name: "Scan cards" })).toBeVisible();
  await expect(page.locator("#view-cards .row", { hasText: "Lightning Bolt" })).toHaveAttribute("aria-selected", "true");
  expect(page.url()).toBe(originalUrl);
  await panel.getByRole("button", { name: "Add to wishlist" }).click();
  await expect(page.locator("dialog[open] [role=option][aria-selected=true]")).toContainText("Limited Edition Alpha");
  await page.locator("dialog[open]").getByRole("button", { name: "Cancel" }).click();
  await panel.getByRole("button", { name: "Back to selected card" }).click();
  await expect(panel).toContainText("Magic 2010 (M10)");
  await section("Found in").locator("summary").click();
  await section("Found in").getByRole("button", { name: /Example Box/ }).click();
  await expect(page.locator("#view-cards")).toBeVisible();
});

test("desktop card page version buttons accept Enter without adding a card", async ({ page }) => {
  await signUp(page, "card-version-keyboard");
  await search(page, "Lightning Bolt");
  const result = page.locator("#view-cards .row", { hasText: "Lightning Bolt" }).first();
  await result.locator(".rowtitle b").click();
  await result.click({ button: "right" });
  await page.locator("#ctxmenu .dd", { hasText: "Card page" }).click();
  const version = page.locator("#view-card").getByRole("button", { name: /Limited Edition Alpha/ });
  await version.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/card\/bolt-lea$/);
  await expect(page.locator("dialog[open]")).toHaveCount(0);
});

test("backup downloads and restores after a confirmation", async ({ page }) => {
  await signUp(page);
  const download = page.waitForEvent("download");
  await menu(page, "File", "Download backup");
  const file = await download;
  const path = await file.path();
  const chooser = page.waitForEvent("filechooser");
  await menu(page, "File", "Restore backup...");
  await (await chooser).setFiles(path);
  await expect(page.locator("dialog[open] .dlghead")).toHaveText("Restore backup");
  await expect(page.locator("dialog[open]")).toContainText("A restore cannot be undone.");
  await page.getByRole("button", { name: "Restore backup" }).click();
  await expect(status(page)).toHaveText("Backup restored");
});

test("keyboard shortcut list and dialogs close with Escape", async ({ page }) => {
  await signUp(page);
  await menu(page, "Help", "Keyboard shortcuts");
  await expect(page.locator("dialog[open]")).toContainText("Shift+Enter");
  await page.keyboard.press("Escape");
  await expect(page.locator("dialog[open]")).toHaveCount(0);
});

test.describe("phone layout", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("card page versions still open the selected printing", async ({ page }) => {
    await signUp(page, "phone-versions");
    await page.route("**/api/cards/*/market", (route) => route.fulfill({ json: {
      mainSource: "tcgplayer", prices: [], foundIn: [], hasRecord: true,
      printedText: "Printed wording.", oracleText: "Oracle wording.", printedType: "Printed Instant", typeLine: "Instant",
      leadership: null, isReprint: true,
    } }));
    await page.locator(".ptab", { hasText: "Search" }).click();
    await page.locator("#view-cards .row", { hasText: "Lightning Bolt" }).locator(".rowtitle b").click();
    const card = page.locator("#view-card");
    await card.getByRole("button", { name: "Printed" }).click();
    await expect(card).toContainText("Printed wording.");
    await expect(card).toContainText("Reprint");
    await card.getByRole("button", { name: /Limited Edition Alpha/ }).click();
    await expect(card.locator(".cpver.on")).toContainText("Limited Edition Alpha");
    await expect(page).toHaveURL(/\/card\/bolt-lea$/);
  });

  test("rulings distinguish a loading error from an empty list", async ({ page }) => {
    await signUp(page, "rulings-error");
    await page.route("**/api/cards/*/rulings", (route) =>
      route.fulfill({ status: 503, json: { error: "Rulings unavailable" } }));
    await page.locator(".ptab", { hasText: "Search" }).click();
    await page.locator("#view-cards .row", { hasText: "Counterspell" }).locator(".rowtitle b").click();
    await page.getByRole("tab", { name: "Rulings" }).click();
    await expect(page.locator(".cprulings [role=alert]")).toContainText("Rulings unavailable");
    await expect(page.locator(".cprulings")).not.toContainText("No rulings");
    await page.getByRole("button", { name: "Back" }).click();
    await page.unroute("**/api/cards/*/rulings");
    await page.route("**/api/cards/*/rulings", (route) =>
      route.fulfill({ json: [{ date: "2026-01-02", text: "A dated ruling." }] }));
    await page.locator("#view-cards .row", { hasText: "Lightning Bolt" }).locator(".rowtitle b").click();
    await page.getByRole("tab", { name: "Rulings" }).click();
    await expect(page.locator(".cprulings")).toContainText("2026-01-02");
    await expect(page.locator(".cprulings")).toContainText("A dated ruling.");
    await expect(page.locator(".cprulings [role=alert]")).toHaveCount(0);
  });

  test("tabs, card page and the nested menu", async ({ page }) => {
    await signUp(page, "phone");
    await expect(page.locator("#ptabs .ptab")).toHaveText(["Home", "Search", "Collection", "Library", "Decks", "Play", "Trade", "Proxies", "Scan"]);
    await expect(page.locator("#view-home")).toBeVisible();
    await expect(page.locator("#titlebar")).toHaveCount(0);
    await page.locator(".ptab", { hasText: "Search" }).click();
    await page.locator("#view-cards .row", { hasText: "Counterspell" }).locator(".rowtitle b").click();
    await expect(page.locator(".cardpage h2")).toHaveText("Counterspell");
    await page.getByRole("button", { name: "Card actions" }).click();
    await page.locator(".fabmenu .pmrow", { hasText: /^Add to Main collection\.\.\.$/ }).click();
    await takePrinting(page);
    await expect(page.locator(".ptoast")).toHaveText("Counterspell added to Main collection");
    await page.getByRole("button", { name: "Back" }).click();
    await expect(page.locator(".cardpage")).toHaveCount(0);
    // a long press opens the row menu
    await page.locator("#view-cards .row", { hasText: "Counterspell" }).dispatchEvent("contextmenu");
    await expect(page.locator("#ctxmenu")).toContainText("Add to wishlist");
    await page.keyboard.press("Escape");
    await page.locator(".ptab", { hasText: "Collection" }).click();
    await expect(page.locator("#view-collection .row", { hasText: "Counterspell" }).first()).toBeVisible();
    await page.locator(".ptab", { hasText: "Decks" }).click();
    await expect(page.locator("#pmain")).toContainText("New deck...");
    await page.getByRole("button", { name: "Menu", exact: true }).click();
    await expect(page.locator(".pmrow", { hasText: "Sign out" })).toBeVisible();
    await expect(page.locator(".pmsection > summary")).toContainText(["File", "Edit", "View", "Help"]);
    await page.locator(".pmsection > summary", { hasText: "File" }).first().click();
    await expect(page.locator(".pmrow", { hasText: "Download backup" })).toBeVisible();
    await expect(page.locator(".pmrow", { hasText: "Customize ribbon" })).toHaveCount(0);
    const box = await page.locator(".pmrow").first().boundingBox();
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
    await page.locator(".sheethead .btn").click();
    await page.locator(".ptab", { hasText: "Collection" }).click();
    await page.getByRole("button", { name: /Options/ }).click();
    await page.getByLabel("Select several cards").check();
    await page.locator(".optpop").getByRole("button", { name: "Done" }).click();
    await page.locator("#view-collection .row", { hasText: "Counterspell" }).first().locator(".rowtitle").click();
    await expect(page.locator(".pickbar")).toContainText("1 picked");
    await expect(page.locator(".sheet")).toHaveCount(0);
    await page.locator(".pickbar").getByRole("button", { name: "Remove..." }).click();
    await page.locator("dialog[open]").getByRole("button", { name: "Remove all" }).click();
    await expect(page.locator(".ptoast")).toContainText("Removed Counterspell");
  });
});
