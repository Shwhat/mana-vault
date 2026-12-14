export type SearchVisibility = {
  languages: string[];
  spoilers: boolean;
  magic: boolean;
  beyond: boolean;
  unclassified: boolean;
};

export const defaultSearchVisibility = (): SearchVisibility => ({
  languages: ["en"], spoilers: true, magic: true, beyond: true, unclassified: true,
});

export function isSearchVisibility(value: unknown): value is SearchVisibility {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const item = value as Record<string, unknown>;
  return Array.isArray(item.languages) && item.languages.length <= 64
    && item.languages.every((lang) => typeof lang === "string" && /^[a-z]{2,3}$/.test(lang))
    && typeof item.spoilers === "boolean" && typeof item.magic === "boolean"
    && typeof item.beyond === "boolean" && typeof item.unclassified === "boolean";
}

/** Explicit search terms take precedence only over the corresponding personal setting. */
export function visibilityOverrides(query: string) {
  const tokens = query.match(/(?:[^\s()"]+|"[^"]*")+/g) ?? [];
  return {
    languages: tokens.some((token) => /^-?lang:/i.test(token)),
    spoilers: tokens.some((token) => /^-?(?:year|date)(?:[:=<>!])/i.test(token)),
    universe: tokens.some((token) => /^-?(?:is|not):(?:ub|universesbeyond|notuniversesbeyond)$/i.test(token)),
  };
}

export type VisibilityCard = {
  lang?: string | null;
  released_at?: string | null;
  custom?: number | boolean | null;
  promo_types?: string | null;
};

export function visiblePrinting(card: VisibilityCard, visibility: SearchVisibility, query = "", today = new Date().toISOString().slice(0, 10)): boolean {
  const override = visibilityOverrides(query);
  if (!override.languages && !visibility.languages.includes(card.lang || "en")) return false;
  if (!override.spoilers && !visibility.spoilers && (!card.released_at || card.released_at > today)) return false;
  if (!override.universe) {
    const beyond = (card.promo_types ?? "").toLowerCase().split(",").includes("universesbeyond");
    const kind = card.custom == null || card.custom === true || card.custom === 1 ? "unclassified" : beyond ? "beyond" : "magic";
    if (!visibility[kind]) return false;
  }
  return true;
}

export function visibilityClauses(visibility: SearchVisibility, query: string, today: string): { sql: string[]; values: string[] } {
  const sql: string[] = [];
  const values: string[] = [];
  const override = visibilityOverrides(query);
  if (!override.languages) {
    sql.push(visibility.languages.length ? `COALESCE(NULLIF(lang, ''), 'en') IN (${visibility.languages.map(() => "?").join(",")})` : "0");
    values.push(...visibility.languages);
  }
  if (!override.spoilers && !visibility.spoilers) {
    sql.push("released_at IS NOT NULL AND released_at != '' AND released_at <= ?");
    values.push(today);
  }
  if (!override.universe) {
    const beyond = "instr(',' || lower(COALESCE(promo_types, '')) || ',', ',universesbeyond,') > 0";
    const kinds: string[] = [];
    if (visibility.unclassified) kinds.push("(custom IS NULL OR custom = 1)");
    if (visibility.beyond) kinds.push(`(custom = 0 AND ${beyond})`);
    if (visibility.magic) kinds.push(`(custom = 0 AND NOT (${beyond}))`);
    sql.push(kinds.length ? `(${kinds.join(" OR ")})` : "0");
  }
  return { sql, values };
}
