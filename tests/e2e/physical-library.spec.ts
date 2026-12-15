import { choose, expect, menu, modeTab, signUp, test } from "./fixtures";
import { randomUUID } from "node:crypto";

const headers = { "x-mana-vault": "1" };

test("physical catalog spans collections, filters roles and retains settings and copy allocations", async ({ page }) => {
  await signUp(page, "lib");
  const collections = await (await page.request.get("/api/collections")).json();
  const main = collections[0].id;
  const second = randomUUID();
  const wishlist = randomUUID();
  for (const [id, name, kind] of [[second, "Library box", "collection"], [wishlist, "Library wants", "wishlist"]]) {
    const response = await page.request.post("/api/collections", { headers, data: { id, name, description: "", completion: "none", finish: "any", kind, sets: [] } });
    expect(response.ok(), await response.text()).toBe(true);
  }
  for (const [id, cardId, quantity, proxy] of [[main, "sol-ring", 3, false], [second, "counterspell", 2, false], [second, "bolt-m10", 1, true], [wishlist, "serra", 2, false]]) {
    expect((await page.request.post(`/api/collections/${id}/cards`, { headers, data: { cardId, quantity, foil: 0, proxy } })).ok()).toBe(true);
  }
  await page.reload();
  await modeTab(page, "Library");
  const catalog = page.locator("#view-library");
  await expect(catalog.locator(".library-card")).toHaveCount(3);
  await expect(catalog).not.toContainText("Serra Angel");
  await expect(catalog).toContainText("Proxy");
  await choose(page, catalog.getByRole("button", { name: /^Decimal role:/ }), "340");
  await expect(catalog.locator(".library-card")).toHaveCount(1);
  await expect(catalog.getByRole("button", { name: "Counterspell", exact: true })).toBeVisible();
  await catalog.getByRole("button", { name: "Clear Library filters" }).click();
  await catalog.getByRole("button", { name: "Library settings", exact: true }).click();
  await choose(page, catalog.getByRole("button", { name: /^Organization mode:/ }), "ccnc");
  await expect(catalog.getByRole("button", { name: /^Decimal role:/ })).toHaveCount(0);
  await choose(page, catalog.getByRole("button", { name: /^Organization mode:/ }), "decimal");
  await catalog.getByLabel("Track actual physical locations", { exact: true }).check();
  const sol = catalog.locator(".library-card").filter({ has: page.getByRole("button", { name: "Sol Ring", exact: true }) });
  await sol.getByRole("button", { name: "Edit catalog entry" }).click();
  const editor = page.locator("dialog#dlg .library-editor");
  await editor.getByRole("button", { name: "Add location", exact: true }).click();
  await editor.getByLabel("Location 1", { exact: true }).fill("Binder A");
  await editor.getByLabel("Copies 1", { exact: true }).fill("1");
  await editor.getByRole("button", { name: "Add location", exact: true }).click();
  await editor.getByLabel("Location 2", { exact: true }).fill("Deck box");
  await editor.getByLabel("Copies 2", { exact: true }).fill("2");
  await editor.getByRole("button", { name: "Save locations", exact: true }).click();
  await expect(sol).toContainText("Binder A: 1");
  await expect(sol).toContainText("Deck box: 2");
  await catalog.getByLabel("Track actual physical locations", { exact: true }).uncheck();
  await expect(sol).not.toContainText("Binder A: 1");
  await catalog.getByLabel("Track actual physical locations", { exact: true }).check();
  await expect(sol).toContainText("Binder A: 1");
  await expect.poll(async () => (await (await page.request.get("/api/prefs")).json()).libraryMode).toBe("decimal");
  await page.reload();
  await modeTab(page, "Library");
  await expect(sol).toContainText("Deck box: 2");
});

test("taxonomy code swaps preserve role identity and recorded locations independently of display order", async ({ page }) => {
  await signUp(page, "tax");
  const main = (await (await page.request.get("/api/collections")).json())[0].id;
  await page.request.post(`/api/collections/${main}/cards`, { headers, data: { cardId: "sol-ring", quantity: 1, foil: 0 } });
  const data = await (await page.request.get("/api/physical-library")).json();
  await page.request.put(`/api/collections/${main}/library/classification`, { headers, data: {
    oracleId: data.entries[0].oracle_id, revision: 0, roles: ["010", "340"], primaryMode: "auto", primaryId: null, staple: false,
  } });
  await modeTab(page, "Library");
  const catalog = page.locator("#view-library");
  await catalog.getByRole("button", { name: "Library settings", exact: true }).click();
  await choose(page, catalog.getByRole("button", { name: /^Organization mode:/ }), "decimal");
  const first = data.collections[0].taxonomy.find((node: { id: string }) => node.id === "000");
  const second = data.collections[0].taxonomy.find((node: { id: string }) => node.id === "100");
  await catalog.getByRole("button", { name: `Move ${first.label} down`, exact: true }).click();
  await expect(catalog.locator(".library-taxonomy-category").first()).toContainText(second.label);
  await catalog.getByLabel(`Code for ${first.label}`, { exact: true }).fill("100");
  await catalog.getByLabel(`Code for ${second.label}`, { exact: true }).fill("000");
  await catalog.getByRole("button", { name: "Save taxonomy and sharing", exact: true }).click();
  await expect(page.locator("dialog#dlg")).toContainText("recorded places do not");
  await page.getByRole("button", { name: "Save settings", exact: true }).click();
  await expect(catalog.locator(".library-taxonomy-category").first()).toContainText(second.label);
  const sol = catalog.locator(".library-card").filter({ has: page.getByRole("button", { name: "Sol Ring", exact: true }) });
  await expect(sol).toContainText("Suggested filing: 110");
  await catalog.getByRole("button", { name: `Move ${first.label} down`, exact: true }).click();
  await catalog.getByRole("button", { name: `Move ${first.label} down`, exact: true }).click();
  await catalog.getByRole("button", { name: "Save taxonomy and sharing", exact: true }).click();
  await expect(sol.locator(".library-roles button.badge").first()).toContainText("340");
  await expect(sol).toContainText("Suggested filing: 110");
  const saved = await (await page.request.get("/api/physical-library")).json();
  expect(saved.collections[0].taxonomy.find((node: { id: string }) => node.id === "010").code).toBe("110");
  await expect.poll(async () => (await (await page.request.get("/api/prefs")).json()).libraryMode).toBe("decimal");
  await page.reload();
  await modeTab(page, "Library");
  await expect(sol).toContainText("Suggested filing: 110");
});

test("phone Library navigation and manual empty roles are usable", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signUp(page, "plib");
  const main = (await (await page.request.get("/api/collections")).json())[0].id;
  await page.request.post(`/api/collections/${main}/cards`, { headers, data: { cardId: "counterspell", quantity: 1, foil: 0 } });
  await page.locator("#ptabs").getByRole("button", { name: "Library", exact: true }).click();
  const catalog = page.locator("#view-library");
  const card = catalog.locator(".library-card");
  await expect(card).toContainText("340");
  await card.getByRole("button", { name: "Edit catalog entry", exact: true }).click();
  const editor = page.locator("dialog#dlg .library-editor");
  await editor.getByLabel("Use automatic role suggestions", { exact: true }).uncheck();
  const checkedRoles = editor.locator(".library-role-editor input:checked");
  while (await checkedRoles.count()) await checkedRoles.first().uncheck();
  await editor.getByRole("button", { name: "Save classifications", exact: true }).click();
  await expect(card).toContainText("Saved roles: Unclassified");
  const bounds = await catalog.boundingBox();
  expect(bounds!.width).toBeLessThanOrEqual(390);
  await card.getByRole("button", { name: "Edit catalog entry", exact: true }).click();
  await editor.getByLabel("Use automatic role suggestions", { exact: true }).check();
  await editor.getByRole("button", { name: "Save classifications", exact: true }).click();
  await expect(card).toContainText("Suggested roles (unverified):");
  await expect(card).toContainText("340");
  await card.getByRole("button", { name: "Edit catalog entry", exact: true }).click();
  await choose(page, editor.getByRole("button", { name: /^Decimal home selection:/ }), "manual");
  await choose(page, editor.getByRole("button", { name: /^Home divider:/ }), "340");
  await editor.getByRole("button", { name: "Save classifications", exact: true }).click();
  await expect(editor).toHaveCount(0);
  const saved = await (await page.request.get("/api/physical-library")).json();
  expect(saved.entries[0].library.classification).toMatchObject({ roles: null, primaryMode: "manual", primaryId: "340" });
});

test("Library uses shared card pictures and movable role bubbles in grid, binder and list", async ({ page }) => {
  await signUp(page, "liblayout");
  const main = (await (await page.request.get("/api/collections")).json())[0].id;
  await page.request.post(`/api/collections/${main}/cards`, { headers, data: { cardId: "sol-ring", quantity: 2, foil: 1 } });
  await page.route("**/api/physical-library", async (route) => {
    const response = await route.fetch();
    const data = await response.json();
    data.entries[0].image_url = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
    await route.fulfill({ response, json: data });
  });
  await modeTab(page, "Library");
  const catalog = page.locator("#view-library");
  const card = catalog.locator(".library-card");
  await expect(card.locator(".cardframe .pocket img")).toHaveAttribute("alt", "Sol Ring");
  await expect(card.locator(".cffull .library-roles")).toContainText("010");
  await expect(card.locator(".badge.pipcount")).toHaveText("2x");
  await expect(card.locator(".badge.foil")).toHaveText("FOIL");
  await menu(page, "View", "Card layout...");
  const layout = page.locator("dialog#dlg .cleditor");
  await layout.getByRole("checkbox", { name: "Same layout everywhere" }).uncheck();
  await layout.getByRole("button", { name: "Library", exact: true }).click();
  await layout.getByRole("button", { name: "Library roles", exact: true }).click();
  await layout.locator('[data-slot="tr"]').click();
  await page.keyboard.press("Escape");
  await expect(card.locator(".cfcorner.tr .library-roles")).toContainText("010");
  await menu(page, "View", "Card layout...");
  await layout.getByRole("button", { name: "Library", exact: true }).click();
  await layout.getByRole("button", { name: "Library roles", exact: true }).click();
  await layout.locator('[data-slot="off"]').click();
  await page.keyboard.press("Escape");
  await expect(card.locator(".library-roles")).toHaveCount(0);
  await expect.poll(async () => {
    const layout = (await (await page.request.get("/api/prefs")).json()).cardLayout;
    return layout.same === false && !Object.values(layout.sections.library).flat().includes("roles");
  }).toBe(true);
  await page.reload();
  await expect(catalog).toBeVisible();
  await expect(card).toHaveCount(1);
  await expect(card.locator(".library-roles")).toHaveCount(0);
  await modeTab(page, "Library");
  await expect(card.locator(".library-roles")).toHaveCount(0);
  await catalog.getByRole("button", { name: /^Options/ }).click();
  const options = page.getByRole("dialog", { name: "Library options" });
  await options.getByRole("button", { name: "Binder", exact: true }).click();
  await options.getByRole("button", { name: "Done", exact: true }).click();
  await expect(catalog.locator(".binder .cardframe")).toHaveCount(1);
  await expect(catalog.locator(".emptypocket")).toHaveCount(8);
  await catalog.getByRole("button", { name: /^Options/ }).click();
  await options.getByRole("button", { name: "List", exact: true }).click();
  await options.getByRole("button", { name: "Done", exact: true }).click();
  await expect(catalog.locator(".list .row")).toHaveCount(1);
  await expect(catalog.locator(".list .row")).toContainText("Sol Ring");
  await expect(catalog.locator(".list .library-roles")).toContainText("010");
  await page.unrouteAll({ behavior: "wait" });
});

for (const rejected of [false, true]) {
  test(`a ${rejected ? "rejected" : "completed"} Library save notifies without closing a subsequently opened Card layout dialog`, async ({ page }) => {
    await signUp(page, `libdialog${rejected}`);
    const main = (await (await page.request.get("/api/collections")).json())[0].id;
    await page.request.post(`/api/collections/${main}/cards`, { headers, data: { cardId: "sol-ring", quantity: 1 } });
    await modeTab(page, "Library");
    await page.locator("#view-library").getByRole("button", { name: "Edit catalog entry", exact: true }).click();
    const editor = page.locator("dialog#dlg .library-editor");
    await editor.getByLabel("Use automatic role suggestions", { exact: true }).uncheck();
    let release!: () => void;
    const hold = new Promise<void>((resolve) => { release = resolve; });
    await page.route("**/library/classification", async (route) => {
      await hold;
      if (rejected) await route.fulfill({ status: 409, contentType: "application/json", body: JSON.stringify({ error: "Library save rejected" }) });
      else await route.continue();
    });
    try {
      const saving = page.waitForRequest((request) => request.url().endsWith("/library/classification"));
      await editor.getByRole("button", { name: "Save classifications", exact: true }).click();
      await saving;
      await page.keyboard.press("Escape");
      await menu(page, "View", "Card layout...");
      const layout = page.locator("dialog#dlg .cleditor");
      await expect(layout).toBeVisible();
      release();
      await expect(page.getByText(rejected ? "Library save rejected" : "Library entry saved", { exact: true })).toBeVisible();
      await expect(layout).toBeVisible();
    } finally {
      release();
      await page.unrouteAll({ behavior: "wait" });
    }
  });
}

test("owner-controlled sharing updates collaborators and revocation removes private locations", async ({ page, browser }) => {
  await signUp(page, "libowner");
  const main = (await (await page.request.get("/api/collections")).json())[0].id;
  const context = await browser.newContext();
  try {
    const member = await context.newPage();
    await signUp(member, "libmember");
    const memberId = (await (await member.request.get("/api/me")).json()).id;
    await page.request.post(`/api/collections/${main}/cards`, { headers, data: { cardId: "sol-ring", quantity: 1, foil: 0 } });
    await page.request.post("/api/shares", { headers, data: { kind: "collection", itemId: main, toUser: memberId, mode: "share" } });
    const offer = (await (await member.request.get("/api/shares")).json()).inbox[0];
    expect((await member.request.post(`/api/shares/${offer.id}/accept`, { headers, data: { name: "Shared physical collection" } })).ok()).toBe(true);
    const data = await (await page.request.get("/api/physical-library")).json();
    const collection = data.collections.find((item: { id: string }) => item.id === main);
    await page.request.put(`/api/collections/${main}/library/locations`, { headers, data: {
      cardId: "sol-ring", foil: 0, condition: "NM", language: "en", proxy: false, revision: 0, locations: [{ label: "Private shelf", quantity: 1 }],
    } });
    const prefs = await (await member.request.get("/api/prefs")).json();
    await member.request.put("/api/prefs", { headers, data: { ...prefs, libraryTracking: true } });
    await member.reload();
    await modeTab(member, "Library");
    const catalog = member.locator("#view-library");
    await expect(catalog).toContainText("The owner has not shared Library data.");
    await expect(catalog).not.toContainText("Private shelf");
    await page.request.put(`/api/collections/${main}/library/settings`, { headers, data: { revision: 0, shared: true, taxonomy: collection.taxonomy } });
    await expect(catalog).toContainText("Private shelf: 1");
    await page.request.put(`/api/collections/${main}/library/settings`, { headers, data: { revision: 1, shared: false, taxonomy: collection.taxonomy } });
    await expect(catalog).not.toContainText("Private shelf");
    await expect(catalog).toContainText("The owner has not shared Library data.");
    await page.request.delete(`/api/members/collection/${main}/${memberId}`, { headers });
    await expect(catalog.locator(".library-card")).toHaveCount(0);
    const ownerPrefs = await (await page.request.get("/api/prefs")).json();
    await page.request.put("/api/prefs", { headers, data: { ...ownerPrefs, libraryTracking: true } });
    await page.reload();
    await modeTab(page, "Library");
    const ownerCatalog = page.locator("#view-library");
    await expect(ownerCatalog).toContainText("Private shelf: 1");
    expect((await page.request.post("/api/shares", { headers, data: { kind: "collection", itemId: main, toUser: memberId, mode: "transfer" } })).ok()).toBe(true);
    const transfer = (await (await member.request.get("/api/shares")).json()).inbox[0];
    expect((await member.request.post(`/api/shares/${transfer.id}/accept`, { headers, data: {} })).ok()).toBe(true);
    await expect(ownerCatalog.locator(".library-card")).toHaveCount(0);
    await expect(catalog).toContainText("Private shelf: 1");
  } finally { await context.close(); }
});
