import { test, expect, menu, signUp } from "./fixtures";

test("Vault identity is served before and after sign-in", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle("ManaWorks Vault - Sign in");
  await expect(page.getByRole("heading", { name: "ManaWorks Vault" })).toBeVisible();
  await expect(page.locator("html")).toHaveCSS("--brand-blue", "#9CB9EF");
  await expect(page.locator("#name")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.locator("#pw")).toBeFocused();

  const manifest = await (await page.request.get("/manifest.webmanifest")).json();
  expect(manifest).toMatchObject({ name: "ManaWorks Vault", short_name: "Vault", id: "/", start_url: "/", scope: "/" });
  for (const icon of manifest.icons) {
    expect((await page.request.get(icon.src)).ok()).toBe(true);
  }

  await signUp(page, "demo");
  await expect(page).toHaveTitle("ManaWorks Vault");
  await expect(page.locator("#titlebar .apptitle")).toHaveText("ManaWorks Vault");
  await expect(page.locator("#titlebar .brand")).toHaveJSProperty("complete", true);
  await menu(page, "Help", "About ManaWorks Vault");
  await expect(page.getByRole("link", { name: "ManaWorks", exact: true })).toHaveAttribute("href", "https://github.com/Shwhat/ManaWorks");

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator("#pbar")).toContainText("ManaWorks Vault");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});

test("Vault action colors maintain contrast in light and dark sign-in", async ({ page }) => {
  const luminance = (color: string) => color.match(/\d+/g)!.slice(0, 3).map(Number)
    .map(channel => channel / 255)
    .map(channel => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4)
    .reduce((sum, channel, index) => sum + channel * [0.2126, 0.7152, 0.0722][index]!, 0);
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    await page.goto("/login");
    const colors = await page.locator("#go").evaluate(button => {
      const style = getComputedStyle(button);
      return [style.color, style.backgroundColor];
    });
    const [low, high] = colors.map(luminance).sort((a, b) => a - b);
    expect((high! + 0.05) / (low! + 0.05)).toBeGreaterThanOrEqual(4.5);
  }
});

test("PWA replaces a legacy install cache and serves the new art offline", async ({ page }) => {
  await page.goto("/login");
  await page.evaluate(async () => {
    const cache = await caches.open("mana-vault-shell-v3");
    await cache.put("/manifest.webmanifest", new Response(JSON.stringify({ name: "Mana Vault", id: "/" })));
  });
  await signUp(page, "pwademo");
  await expect.poll(() => page.evaluate(async () => {
    const names = await caches.keys();
    return !!navigator.serviceWorker.controller
      && !names.includes("mana-vault-shell-v3")
      && !!(await caches.match("/manifest.webmanifest", { cacheName: "mana-vault-shell-v4" }));
  })).toBe(true);
  await page.context().setOffline(true);
  try {
    const brand = await page.evaluate(async () => ({
      manifest: await (await fetch("/manifest.webmanifest")).json(),
      icon: await (await fetch("/icon-192.png")).ok,
    }));
    expect(brand).toMatchObject({ manifest: { name: "ManaWorks Vault", id: "/" }, icon: true });
  } finally {
    await page.context().setOffline(false);
  }
});
