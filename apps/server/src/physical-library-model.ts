export type TaxonomyNode = {
  id: string;
  parentId: string | null;
  code: string;
  label: string;
  order: number;
};

const categories = [
  ["000", "Generalities and staples"],
  ["100", "Resource generation (ramp)"],
  ["200", "Card advantage and selection"],
  ["300", "Interaction and removal"],
  ["400", "Protection and recursion"],
  ["500", "Threats and win conditions"],
  ["600", "Synergy and engine pieces"],
  ["700", "Stax, taxes and disruption"],
  ["800", "Build-arounds and commanders"],
  ["900", "Lands and mana base"],
] as const;

const roles = [
  ["010", "000", "Mana Rocks"], ["020", "000", "Universal Tutors"], ["030", "000", "Format Staples"], ["040", "000", "Multi-modal Utility"],
  ["110", "100", "Land Ramp"], ["120", "100", "Mana Dorks"], ["130", "100", "Rituals and Fast Mana"], ["140", "100", "Treasure/Token Mana"],
  ["210", "200", "Raw Draw"], ["220", "200", "Impulse Draw"], ["230", "200", "Cantrips/Scry/Surveil"], ["240", "200", "Wheels"],
  ["310", "300", "Spot Creature Removal"], ["320", "300", "Artifact/Enchantment Removal"], ["330", "300", "Board Wipes"], ["340", "300", "Counterspells"],
  ["410", "400", "Hexproof/Indestructible"], ["420", "400", "Blink/Phase Out"], ["430", "400", "Reanimation"], ["440", "400", "Regrowth/Graveyard to Hand"],
  ["510", "500", "Combat Finishers"], ["520", "500", "Combo Pieces"], ["530", "500", "Burn/Drain"], ["540", "500", "Alt-Win Cards"],
  ["610", "600", "Sacrifice Outlets/Payoffs"], ["620", "600", "Token Generators"], ["630", "600", "+1/+1 Counters"], ["640", "600", "Blink/ETB Enablers"],
  ["710", "700", "Rule-Setting/Lock Pieces"], ["720", "700", "Tax Effects"], ["730", "700", "Graveyard Hate"], ["740", "700", "Discard"],
  ["810", "800", "Legendary Creatures"], ["820", "800", "Backgrounds/Partners"], ["830", "800", "Planeswalkers"], ["840", "800", "Tribal Lords"],
  ["910", "900", "Basic Lands"], ["920", "900", "Fetch/Dual Lands"], ["930", "900", "Utility Lands"], ["940", "900", "MDFCs"],
] as const;

const knownLabels = new Map<string, { parentId: string | null; label: string }>([
  ...categories.map(([id, label]) => [id, { parentId: null, label }] as const),
  ...roles.map(([id, parentId, label]) => [id, { parentId, label }] as const),
]);
export function defaultTaxonomy(): TaxonomyNode[] {
  return [
    ...categories.map(([id, label], order) => ({ id, parentId: null, code: id, label, order })),
    ...roles.map(([id, parentId, label], index) => ({ id, parentId, code: id, label, order: index % 4 })),
  ];
}

export function validateTaxonomy(value: unknown): value is TaxonomyNode[] {
  if (!Array.isArray(value) || value.length !== knownLabels.size) return false;
  const ids = new Set<string>();
  const codes = new Set<string>();
  const siblings = new Set<string>();
  const codeById = new Map<string, string>();
  for (const raw of value) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return false;
    const node = raw as Record<string, unknown>;
    if (typeof node.id !== "string" || ids.has(node.id)) return false;
    const expected = knownLabels.get(node.id);
    if (!expected || node.parentId !== expected.parentId || node.label !== expected.label) return false;
    if (typeof node.code !== "string" || !/^\d{3}$/.test(node.code) || codes.has(node.code)) return false;
    if (typeof node.order !== "number" || !Number.isInteger(node.order) || node.order < 0 || node.order > 10_000) return false;
    const siblingKey = `${node.parentId ?? "root"}:${node.order}`;
    if (siblings.has(siblingKey)) return false;
    siblings.add(siblingKey);
    if (expected.parentId === null) {
      if (!node.code.endsWith("00")) return false;
    } else {
      if (node.code.endsWith("00")) return false;
    }
    ids.add(node.id);
    codes.add(node.code);
    codeById.set(node.id, node.code);
  }
  return ids.size === knownLabels.size && value.every((raw) => {
    const node = raw as TaxonomyNode;
    return node.parentId === null || node.code.slice(0, 1) === codeById.get(node.parentId)?.slice(0, 1);
  });
}

export type SuggestionCard = { type_line: string; oracle_text: string | null };

export function suggestRoles(card: SuggestionCard): string[] {
  const type = card.type_line.toLowerCase();
  const text = (card.oracle_text ?? "").toLowerCase();
  const clauses = text.split(/[.;]|\bor\b/);
  const hasClause = (pattern: RegExp) => clauses.some((clause) => pattern.test(clause));
  const matches = new Set<string>();
  const add = (id: string, when: boolean) => { if (when) matches.add(id); };
  const creature = /\bcreature\b/.test(type);
  const land = /\bland\b/.test(type);

  add("010", /\bartifact\b/.test(type) && /\{t\}\s*:\s*add\s+\{/.test(text));
  add("020", /search your library for .{0,80}(card|cards).{0,80}(reveal|put|hand)/.test(text));
  add("110", !land && /search your library for .{0,100}\bland\b[^.]{0,150}\bbattlefield\b/.test(text));
  add("120", creature && /\{t\}\s*:\s*add\s+\{/.test(text));
  add("130", /\b(instant|sorcery)\b/.test(type) && /\badd\s+\{[^}]+\}/.test(text));
  add("140", /\bcreate\b[^.]{0,80}\btreasure\b/.test(text));
  add("210", /\bdraw\b[^.]{0,40}\b(cards?|a card)\b/.test(text));
  add("220", /\bexile\b[^.]{0,60}\b(top|cards?)\b[^.]{0,60}\b(play|cast)\b/.test(text));
  add("230", /\b(scry|surveil)\b|\bdraw a card\b/.test(text));
  add("240", /\beach player draws\b|\beach player discards\b/.test(text));
  add("310", hasClause(/\b(destroy|exile|deals? damage to)\b[^.]{0,80}\b(target|each)\b[^.]{0,60}\bcreatures?\b/));
  add("320", hasClause(/\b(destroy|exile)\b[^.]{0,100}\b(artifact|enchantment)s?\b/));
  add("330", hasClause(/\b(destroy|exile)\b[^.]{0,80}\b(all|each)\b[^.]{0,40}\bcreatures?\b/));
  add("340", /\bcounter target\b[^.]{0,50}\bspell\b/.test(text));
  add("410", /\b(target creature|creatures you control)\b[^.]{0,60}\b(hexproof|indestructible)\b/.test(text));
  add("420", /\b(exile|phase out)\b[^.]{0,50}\bcreature\b[^.]{0,100}\b(return|owner)\b/.test(text));
  add("430", /\b(return|put)\b[^.]{0,100}\bcreature cards?\b[^.]{0,100}\bgraveyard\b[^.]{0,100}\bbattlefield\b/.test(text));
  add("440", /\breturn\b[^.]{0,60}\b(card|cards)\b[^.]{0,60}\bgraveyard\b[^.]{0,40}\b(hand)\b/.test(text));
  add("510", /\b(double strike|extra combat|gets? \+\d+\/\+\d+)\b/.test(text));
  add("530", hasClause(/\b(each opponent|target player|any target)\b[^.]{0,80}\b(loses? life|damage)\b|\bdeals?\b[^.]{0,80}\bdamage\b[^.]{0,60}\b(any target|target player|target opponent|each opponent)\b/));
  add("540", /\byou win the game\b|\byou can't lose the game\b/.test(text));
  add("610", /\bsacrifice\b[^.]{0,80}\b(creature|artifact|permanent)\b/.test(text));
  add("620", /\bcreate\b[^.]{0,100}\b(token|tokens)\b/.test(text));
  add("630", /\+\s*1\/\+\s*1 counter/.test(text));
  add("640", /\b(when|whenever) .{0,80}\b(enter(s|ed)? the battlefield|enters)\b|\benters the battlefield\b/.test(text));
  add("710", /\b(players can't|can't cast spells|skip their next turn)\b/.test(text));
  add("720", /\b(spells|activated abilities)\b[^.]{0,70}\bcost\b[^.]{0,40}\bmore\b/.test(text));
  add("730", hasClause(/\bexile\b[^.]{0,100}\b(graveyard|graveyards)\b/));
  add("740", /\b(discard|discards)\b/.test(text));
  add("810", creature && /\blegendary\b/.test(type));
  add("820", /\b(background|partner)\b/.test(type + " " + text));
  add("830", /\bplaneswalker\b/.test(type));
  add("840", /\bother\b[^.]{0,80}\b(creatures you control get|creature you control gets)\b/.test(text));
  add("910", /\bbasic land\b/.test(type));
  add("920", land && /\bsearch your library\b[^.]{0,80}\b(land|plains|island|swamp|mountain|forest)\b/.test(text));
  add("930", land && !/\bbasic land\b/.test(type));
  add("940", type.includes("//") && /\bland\b/.test(type));
  return [...matches].sort();
}

export type Classification = {
  roles: string[] | null;
  primaryMode: "auto" | "manual";
  primaryId: string | null;
  staple: boolean;
  revision: number;
};

export function effectiveRoles(card: SuggestionCard, classification: Classification): string[] {
  return classification.roles === null ? suggestRoles(card) : [...classification.roles];
}

export function effectivePrimary(card: SuggestionCard, classification: Classification): string | null {
  const rolesForCard = effectiveRoles(card, classification);
  if (classification.primaryMode === "manual") {
    return classification.primaryId && rolesForCard.includes(classification.primaryId) ? classification.primaryId : null;
  }
  return [...rolesForCard].sort()[0] ?? null;
}

export function libraryColor(card: { colors: string; type_line: string }): string | null {
  if (/\bland\b/i.test(cardTypes(card.type_line))) return "L";
  const parsed = readColors(card.colors);
  if (parsed === null) return null;
  if (parsed.length === 0) return "C";
  return parsed.length === 1 ? parsed[0]! : "M";
}

export function ccncLocation(
  card: { rarity: string; colors: string; type_line: string; mana_value: number | null },
  staple = false,
): string | null {
  const rarity = card.rarity.toLowerCase();
  const tier = staple || rarity === "rare" || rarity === "mythic" ? "R"
    : rarity === "common" || rarity === "uncommon" ? "B" : null;
  if (!tier || !card.type_line || card.type_line.includes("//")) return null;
  const color = libraryColor(card);
  if (!color) return null;
  const type = /\bcreature\b/i.test(cardTypes(card.type_line)) ? "C" : "N";
  if (tier === "R" || color === "L") return `${tier}-${color}-${type}`;
  if (card.mana_value === null || !Number.isInteger(card.mana_value) || card.mana_value < 0) return null;
  const mana = card.mana_value <= 1 ? "0-1" : card.mana_value >= 6 ? "6+" : String(card.mana_value);
  return `${tier}-${color}-${type}-${mana}`;
}

export function cardTypes(typeLine: string): string {
  return typeLine.split(/[-\u2013\u2014]/, 1)[0] ?? "";
}

function readColors(value: string): string[] | null {
  if (typeof value !== "string") return null;
  let parts: string[];
  const trimmed = value.trim();
  if (trimmed.startsWith("[")) {
    try {
      const parsed: unknown = JSON.parse(trimmed);
      if (!Array.isArray(parsed) || !parsed.every((item) => typeof item === "string")) return null;
      parts = parsed;
    } catch {
      return null;
    }
  } else {
    parts = trimmed
      ? /^[WUBRG]+$/i.test(trimmed) ? [...trimmed] : trimmed.split(",")
      : [];
  }
  const normalized = [...new Set(parts.map((part) => part.trim().toUpperCase()).filter(Boolean))].sort();
  return normalized.every((part) => /^[WUBRG]$/.test(part)) ? normalized : null;
}
