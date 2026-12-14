import { describe, expect, it } from "vitest";
import { DatabaseSync } from "node:sqlite";
import { defaultSearchVisibility, visiblePrinting, visibilityClauses, visibilityOverrides } from "./search-visibility.js";

describe("personal search visibility", () => {
  it("applies language, release date and printing universe independently", () => {
    const prefs = { ...defaultSearchVisibility(), spoilers: false, beyond: false };
    const base = { lang: "en", released_at: "2025-01-01", custom: 0, promo_types: "" };
    const visible = (card: typeof base) => visiblePrinting(card, prefs, "", "2026-01-01");
    expect(visible(base)).toBe(true);
    expect(visible({ ...base, lang: "ja" })).toBe(false);
    expect(visible({ ...base, released_at: "2026-01-02" })).toBe(false);
    expect(visible({ ...base, released_at: "" })).toBe(false);
    expect(visible({ ...base, promo_types: "universesbeyond" })).toBe(false);
    expect(visible({ ...base, custom: 1 })).toBe(true);
    expect(visiblePrinting(base, { ...prefs, magic: false, unclassified: false }, "", "2026-01-01")).toBe(false);
  });

  it("recognizes explicit search terms without treating quoted text as filters", () => {
    expect(visibilityOverrides('o:"lang:ja year:2028"')).toEqual({ languages: false, spoilers: false, universe: false });
    expect(visibilityOverrides('(lang:ja or lang:en) year>=2028 not:universesbeyond'))
      .toEqual({ languages: true, spoilers: true, universe: true });
    const hidden = { ...defaultSearchVisibility(), languages: [], spoilers: false, magic: false, beyond: false };
    expect(visiblePrinting({ lang: "ja", released_at: "2028-01-01", promo_types: "universesbeyond" },
      hidden, "lang:ja year>=2028 is:universesbeyond", "2026-01-01")).toBe(true);
  });

  it("uses the same rules in SQLite and offline, including unknown fields", () => {
    const db = new DatabaseSync(":memory:");
    db.exec("CREATE TABLE cards (id INTEGER, lang TEXT, released_at TEXT, custom INTEGER, promo_types TEXT)");
    const insert = db.prepare("INSERT INTO cards VALUES (?, ?, ?, ?, ?)");
    const cards = [
      { lang: null, released_at: "2020-01-01", custom: 0, promo_types: null },
      { lang: "ja", released_at: "2020-01-01", custom: 0, promo_types: "" },
      { lang: "en", released_at: null, custom: 0, promo_types: "" },
      { lang: "en", released_at: "2999-01-01", custom: 0, promo_types: "" },
      { lang: "en", released_at: "2020-01-01", custom: 0, promo_types: "universesbeyond" },
      { lang: "en", released_at: "2020-01-01", custom: null, promo_types: "" },
      { lang: "en", released_at: "2020-01-01", custom: 1, promo_types: "" },
    ];
    cards.forEach((card, index) => insert.run(index, card.lang, card.released_at, card.custom, card.promo_types));
    for (const settings of [
      { ...defaultSearchVisibility(), spoilers: false, beyond: false, unclassified: false },
      { ...defaultSearchVisibility(), languages: [], magic: false, beyond: false },
      { ...defaultSearchVisibility(), magic: false, unclassified: false },
    ]) {
      for (const query of ["", "lang:ja year>=2999", "is:universesbeyond"]) {
        const clauses = visibilityClauses(settings, query, "2026-01-01");
        const ids = db.prepare(`SELECT id FROM cards WHERE ${clauses.sql.join(" AND ")}`).all(...clauses.values).map((row) => row.id);
        expect(ids).toEqual(cards.flatMap((card, index) => visiblePrinting(card, settings, query, "2026-01-01") ? [index] : []));
      }
    }
    db.close();
  });
});
