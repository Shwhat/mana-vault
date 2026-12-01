import { existsSync, readFileSync, writeFileSync } from "node:fs";

const root = new URL("../", import.meta.url);
const tokens = JSON.parse(readFileSync(new URL("assets/brand/brand-tokens.json", root), "utf8"));
const appName = `${tokens.brand} ${tokens.workspaces.vault.name}`;
const obsidian = tokens.colors.obsidian;
const manifestPath = "apps/web/public/manifest.webmanifest";
const manifest = JSON.parse(readFileSync(new URL(manifestPath, root), "utf8"));
Object.assign(manifest, {
  name: appName,
  short_name: tokens.workspaces.vault.name,
  background_color: obsidian,
  theme_color: obsidian,
});
const capacitorPath = "apps/android/capacitor.config.json";
const capacitor = JSON.parse(readFileSync(new URL(capacitorPath, root), "utf8"));
capacitor.appName = appName;
const heading = "Generated from assets/brand/brand-tokens.json by scripts/brand.mjs.";
const identity = `// ${heading}\nexport const APP_NAME = ${JSON.stringify(appName)};\nexport const LEGACY_ABOUT_TITLE = ${JSON.stringify(`About ${tokens.workspaces.vault.legacy}`)};\n`;
const palette = `/* ${heading} */\n:root {\n${Object.entries(tokens.colors)
  .filter(([name]) => name !== "gold")
  .map(([name, value]) => `  --brand-${name}: ${value};`)
  .join("\n")}\n  --brand-blue-ink: #1F5FBF;\n}\n`;

for (const [path, content] of Object.entries({
  "apps/server/src/brand.ts": identity,
  "apps/web/src/brand.ts": identity,
  "apps/web/public/brand.css": palette,
  "docs/assets/brand.css": palette,
  [manifestPath]: `${JSON.stringify(manifest, null, 2)}\n`,
  [capacitorPath]: `${JSON.stringify(capacitor, null, 2)}\n`,
  "apps/android/android/app/src/main/res/values/ic_launcher_background.xml":
    `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">${obsidian}</color>\n</resources>\n`,
})) {
  const file = new URL(path, root);
  const current = existsSync(file) ? readFileSync(file, "utf8").replaceAll("\r\n", "\n") : null;
  if (current === content) continue;
  if (process.argv.includes("--check")) {
    console.error(`Brand output is out of date: ${path}`);
    process.exitCode = 1;
  } else {
    writeFileSync(file, content);
  }
}
