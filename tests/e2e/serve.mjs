// Starts the built server on a fresh temporary database with a small sample card catalog, for browser tests.
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { connect, createServer } from "node:net";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";
import { buildApp } from "../../apps/server/dist/app.js";
import { cardExtrasStatement, cardInsertStatement, cardPricesStatement, initializeDatabase } from "../../apps/server/dist/database.js";
import { saveSets } from "../../apps/server/dist/sets.js";
import { guardedFetcher } from "../../apps/server/dist/notes-web.js";

const port = Number(process.env.E2E_PORT ?? 4317);
const directory = mkdtempSync(join(tmpdir(), "mana-vault-e2e-"));
const database = new DatabaseSync(join(directory, "test.sqlite"));
initializeDatabase(database);

const legal = JSON.stringify({ commander: "legal", modern: "legal", legacy: "legal", vintage: "legal" });
const cards = [
  ["bolt-lea", "o-bolt", "Lightning Bolt", "{R}", 1, "Instant", "Lightning Bolt deals 3 damage to any target.", "R", "lea", "Limited Edition Alpha", "161", "common", "1993-08-05", "Christopher Rush"],
  ["bolt-m10", "o-bolt", "Lightning Bolt", "{R}", 1, "Instant", "Lightning Bolt deals 3 damage to any target.", "R", "m10", "Magic 2010", "146", "common", "2009-07-17", "Christopher Moeller"],
  ["shivan", "o-shivan", "Shivan Dragon", "{4}{R}{R}", 6, "Creature - Dragon", "Flying\n{R}: Shivan Dragon gets +1/+0 until end of turn.", "R", "lea", "Limited Edition Alpha", "174", "rare", "1993-08-05", "Melissa Benson"],
  ["counterspell", "o-counter", "Counterspell", "{U}{U}", 2, "Instant", "Counter target spell.", "U", "lea", "Limited Edition Alpha", "54", "uncommon", "1993-08-05", "Mark Poole"],
  ["sol-ring", "o-sol", "Sol Ring", "{1}", 1, "Artifact", "{T}: Add {C}{C}.", "", "lea", "Limited Edition Alpha", "269", "uncommon", "1993-08-05", "Mark Tedin"],
  ["llanowar", "o-llanowar", "Llanowar Elves", "{G}", 1, "Creature - Elf Druid", "{T}: Add {G}.", "G", "lea", "Limited Edition Alpha", "210", "common", "1993-08-05", "Anson Maddocks"],
  ["swords", "o-swords", "Swords to Plowshares", "{W}", 1, "Instant", "Exile target creature. Its controller gains life equal to its power.", "W", "lea", "Limited Edition Alpha", "40", "uncommon", "1993-08-05", "Jeff A. Menges"],
  ["dark-ritual", "o-ritual", "Dark Ritual", "{B}", 1, "Instant", "Add {B}{B}{B}.", "B", "lea", "Limited Edition Alpha", "98", "common", "1993-08-05", "Sandra Everingham"],
  ["serra", "o-serra", "Serra Angel", "{3}{W}{W}", 5, "Creature - Angel", "Flying, vigilance", "W", "lea", "Limited Edition Alpha", "39", "uncommon", "1993-08-05", "Douglas Shuler"],
  ["atraxa", "o-atraxa", "Atraxa, Praetors' Voice", "{G}{W}{U}{B}", 4, "Legendary Creature - Phyrexian Angel Horror", "Flying, vigilance, deathtouch, lifelink\nAt the beginning of your end step, proliferate.", "WUBG", "c16", "Commander 2016", "28", "mythic", "2016-11-11", "Victor Adame Minguez"],
  ...(process.env.MANAVAULT_PLAYMAT_URL
    ? [
      ["mountain-m21", "o-mountain", "Mountain", "", 0, "Basic Land - Mountain", "{T}: Add {R}.", "R", "m21", "Core Set 2021", "269", "basic", "2020-07-03", "John Avon"],
      ["gut-shot-nph", "o-gut-shot", "Gut Shot", "{R/P}", 1, "Instant", "Gut Shot deals 1 damage to any target.", "R", "nph", "New Phyrexia", "86", "uncommon", "2011-05-13", "Alan Pollack"],
      ["spikefield-znr", "o-spikefield", "Spikefield Hazard // Spikefield Cave", "{R}", 1, "Instant // Land", "Spikefield Hazard deals 1 damage to any target.", "R", "znr", "Zendikar Rising", "166", "uncommon", "2020-09-25", "Piotr Dura"],
      ["memnite-som", "o-memnite", "Memnite", "{0}", 0, "Artifact Creature - Construct", "", "", "som", "Scars of Mirrodin", "174", "uncommon", "2010-10-01", "Izzy"],
    ]
    : []),
];
// USD regular, USD foil, USD etched, EUR regular, EUR foil; Sol Ring has no price; Shivan Dragon is also printed as "Shivan the Mighty"
const prices = {
  "bolt-lea": [400, null, null, 350, null], "bolt-m10": [2.5, 12, null, 2, 10], shivan: [900, null, null, 800, null], counterspell: [150, null, null, 130, null],
  llanowar: [60, null, null, 55, null], swords: [120, null, null, 110, null], "dark-ritual": [40, null, null, 35, null], serra: [80, null, null, 70, null],
  atraxa: [12, 25, 30, 11, 22],
};
const insert = cardInsertStatement(database);
const extras = cardExtrasStatement(database);
const priced = cardPricesStatement(database);
for (const [id, oracle, name, cost, mv, type, text, colors, set, setName, number, rarity, released, artist] of cards) {
  insert.run(id, oracle, name, cost, mv, type, text, colors, colors, legal, set, setName, number, rarity, null, released, artist);
  extras.run("nonfoil,foil", 0, 0, id);
  priced.run(...(prices[id] ?? [null, null, null, null, null]), id === "shivan" ? "Shivan the Mighty" : null, id);
}
// Limited Edition Alpha is treated as a 9-card set here so set completion has something to count
saveSets(database, { data: [
  { code: "lea", name: "Limited Edition Alpha", set_type: "core", released_at: "1993-08-05", printed_size: 300, card_count: 9 },
  { code: "m10", name: "Magic 2010", set_type: "core", released_at: "2009-07-17", printed_size: 249, card_count: 1 },
  ...(process.env.MANAVAULT_PLAYMAT_URL
    ? [{ code: "m21", name: "Core Set 2021", set_type: "core", released_at: "2020-07-03", printed_size: 274, card_count: 1 }]
    : []),
] });
database.prepare("INSERT OR REPLACE INTO catalog_metadata (key, value) VALUES ('updated_at', ?)").run(new Date().toISOString());
// 0.15.0: a saved set symbol, Scryfall's name and keyword lists and a printing Scryfall removed (Sol Ring from M10 would be it)
const symbolSvg = '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 10 10"><path d="M5 0L10 10H0z"/></svg>';
database.prepare("UPDATE sets SET icon_svg_uri = 'https://svgs.scryfall.io/sets/lea.svg?1', block = 'Core Set' WHERE code IN ('lea', 'm10')").run();
database.prepare("INSERT INTO set_symbols (code, uri, svg) VALUES ('lea', 'https://svgs.scryfall.io/sets/lea.svg?1', ?)").run(symbolSvg);
const catalog = database.prepare("INSERT INTO catalogs (name, items) VALUES (?, ?)");
catalog.run("card-names", JSON.stringify(cards.map((card) => card[2])));
catalog.run("creature-types", JSON.stringify(["Angel", "Dragon", "Druid", "Elf", "Elemental", "Horror"]));
catalog.run("keyword-abilities", JSON.stringify(["Deathtouch", "Flying", "First strike", "Lifelink", "Vigilance"]));
catalog.run("artist-names", JSON.stringify(cards.map((card) => card[13])));
insert.run("sol-old", "o-sol", "Sol Ring", "{1}", 1, "Artifact", "{T}: Add {C}{C}.", "", "", legal, "m10", "Magic 2010", "999", "uncommon", null, "2009-07-17", "Mark Tedin");
extras.run("nonfoil", 0, 0, "sol-old");
database.prepare("UPDATE cards SET removed = 1 WHERE id = 'sol-old'").run();

const webRoot = fileURLToPath(new URL("../../apps/web/dist", import.meta.url));
// the test machine may not reach Scryfall: card pictures and mana symbols are never downloaded in the browser tests
const fetcher = async () => { throw new Error("No internet in the browser tests"); };
// 0.23.0: a stand-in for the web for notes: an article page and a picture at example.test
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
const ARTICLE = `<!doctype html><html><head><title>Elf ball primer - Example Site</title><style>p{color:red}</style></head><body>
<nav><a href="/">Home</a> <a href="/decks">Decks</a> <a href="/login">Sign in</a></nav>
<aside class="sidebar"><h3>Ads</h3><p>Buy cheap cards now at our sponsor store today.</p></aside>
<article><h1>Elf ball primer</h1>
<p style="color:green">The deck plays <b>many elves</b> and wins with <a href="/combo">one big combo</a> that draws the whole library in a single turn.</p>
<p><img src="/pics/elf.png" alt="An elf"></p>
<h2>Key cards</h2><ul><li>Llanowar Elves</li><li>Priest of Titania</li></ul>
<table><tr><th>Turn</th><th>Play</th></tr><tr><td>1</td><td>Elf</td></tr></table>
<iframe src="https://www.youtube.com/embed/abc123"></iframe>
<p>Read the <a href="#rules">rules</a> section for every detail about how the combo resolves.</p>
<p><img src="https://missing.example.test/gone.png" alt="Gone"></p>
</article><footer>Copyright Example Site</footer></body></html>`;
const notesFetcher = async (url, limit) => {
  if (process.env.E2E_LIVE_NOTES === "1") return guardedFetcher(url, limit);
  if (url === "https://example.test/primer") return { url, type: "text/html; charset=utf-8", bytes: Buffer.from(ARTICLE) };
  if (url === "https://example.test/pics/elf.png") return { url, type: "image/png", bytes: PNG };
  throw new Error("The site was not found");
};
let playmatUrl = process.env.MANAVAULT_PLAYMAT_URL;
let playProxy;
let playOffline = false;
const playSockets = new Set();
if (playmatUrl && process.env.MANAVAULT_PLAYMAT_RECONNECT_TEST === "1") {
  const target = new URL(playmatUrl);
  if (target.protocol !== "ws:") throw new Error("The private engine outage test requires a ws URL.");
  playProxy = createServer((client) => {
    if (playOffline) { client.destroy(); return; }
    const upstream = connect(Number(target.port || 80), target.hostname);
    for (const socket of [client, upstream]) {
      playSockets.add(socket);
      socket.on("close", () => playSockets.delete(socket));
      socket.on("error", (error) => console.error("Private engine test proxy failed:", error.message));
    }
    client.pipe(upstream);
    upstream.pipe(client);
  });
  await new Promise((resolve, reject) => {
    playProxy.once("error", reject);
    playProxy.listen(0, "127.0.0.1", resolve);
  });
  playmatUrl = `ws://127.0.0.1:${playProxy.address().port}${target.pathname}`;
}
const app = await buildApp(database, webRoot, undefined, () => false, {
  passwordIterations: 1000, addressAttemptLimit: 10_000, version: "test", fetcher, pictureRetryDelay: 0, pictureDownloads: false, settingsEnv: { forced: {}, locks: {} },
  notesFetcher,
  ...(playmatUrl ? {
    playmat: {
      url: playmatUrl,
      timeoutMs: Number(process.env.MANAVAULT_PLAYMAT_TIMEOUT_MS ?? 15_000),
    },
  } : {}),
});
if (playProxy) {
  app.post("/api/test/play-transport", async (request, reply) => {
    if (!request.user?.id) return reply.code(401).send({ error: "Sign in to control the private test transport." });
    const mode = request.body?.mode;
    if (!["offline", "online"].includes(mode)) return reply.code(400).send({ error: "Choose a valid test transport mode." });
    playOffline = mode === "offline";
    if (playOffline) for (const socket of playSockets) socket.destroy();
    return { mode };
  });
  app.addHook("onClose", async () => {
    for (const socket of playSockets) socket.destroy();
    await new Promise((resolve, reject) => playProxy.close((error) => error ? reject(error) : resolve()));
  });
}
// 0.20.0: MTGJSON's named products of Limited Edition Alpha, with a decklist already downloaded for Landing Party
const sealed = database.prepare("INSERT INTO sealed_products (id, set_code, name, short_name, category, subtype, product, card_count, deck_name, deck_code) VALUES (?, 'lea', ?, ?, ?, ?, ?, ?, ?, ?)");
sealed.run("p-landing", "Alpha Commander Deck - Landing Party", "Landing Party", "deck", "commander", "commander_deck", 100, "Landing Party", "LEA");
sealed.run("p-warp", "Alpha Commander Deck - Warp Speed", "Warp Speed", "deck", "commander", "commander_deck", 100, null, null);
sealed.run("p-beam", "Alpha Beam Me Up Bundle", "Beam Me Up Bundle", "bundle", "default", "bundle", null, null, null);
database.prepare("UPDATE sealed_products SET contents = ? WHERE id = 'p-beam'").run(JSON.stringify({
  card: [{ name: "Serra Angel", set: "lea", number: "39", uuid: "fixture-serra", foil: true }],
  deck: [{ name: "Landing Party", set: "lea" }], variable: [{ configs: [] }],
}));
database.prepare("INSERT INTO sealed_decks (code, name, file_name, type, cards) VALUES ('LEA', 'Landing Party', 'LandingParty_LEA', 'Commander Deck', ?)").run(JSON.stringify([
  { scryfallId: "serra", setCode: "lea", number: "39", count: 1, foil: true },
  { scryfallId: "llanowar", setCode: "lea", number: "210", count: 4, foil: false },
  { scryfallId: "swords", setCode: "lea", number: "40", count: 2, foil: false },
]));
// the tests start as if Setup was finished; the Setup test turns it back on
app.serverSettings.set({ setupDone: true });
// the first account is the server's admin; the other tests sign up accounts that are not admins
await app.inject({ method: "POST", url: "/api/signup", headers: { "x-mana-vault": "1" }, payload: { name: "admin", password: "correct horse" } });
await app.listen({ port, host: "127.0.0.1" });
console.log(`ManaWorks Vault test server on http://127.0.0.1:${port}`);
