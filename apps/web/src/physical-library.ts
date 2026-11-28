import type { CollectionEntry } from "./types";
import { cardTypes, ccncLocation, defaultTaxonomy, libraryColor, suggestRoles, type TaxonomyNode } from "../../server/src/physical-library-model";

export { defaultTaxonomy, type TaxonomyNode };
export const PHYSICAL_LIBRARY_CHANGED = "mana-vault-physical-library-changed";
export type LibraryClassification = {
  roles: string[] | null; primaryMode: "auto" | "manual"; primaryId: string | null; staple: boolean; revision: number;
};
export type PhysicalLocation = { label: string; quantity: number };
export type LibraryCollection = {
  id: string; name: string; ownerId: number; canEdit: boolean; shared: boolean; revision: number; taxonomy: TaxonomyNode[];
};
export type LibraryEntry = CollectionEntry & {
  oracle_text: string | null; color_identity: string; collection_id: string; collection_name: string;
  library: { classification: LibraryClassification; locations: PhysicalLocation[]; revision: number };
};
export type PhysicalLibrary = { collections: LibraryCollection[]; entries: LibraryEntry[] };
export type LibraryFilters = { text: string; collection: string; role: string; color: string; identity: string; type: string; curve: string };
export const EMPTY_LIBRARY_FILTERS: LibraryFilters = { text: "", collection: "", role: "", color: "", identity: "", type: "", curve: "" };

export function roleIds(entry: LibraryEntry): string[] {
  return entry.library.classification.roles ?? suggestRoles(entry);
}

export function homeRole(entry: LibraryEntry): string | null {
  const roles = roleIds(entry);
  const classification = entry.library.classification;
  return classification.primaryMode === "manual"
    ? (classification.primaryId && roles.includes(classification.primaryId) ? classification.primaryId : null)
    : [...roles].sort()[0] ?? null;
}

export function orderedTaxonomy(taxonomy: TaxonomyNode[]): TaxonomyNode[] {
  return taxonomy.filter((node) => node.parentId === null).sort((a, b) => a.order - b.order).flatMap((category) => [
    category, ...taxonomy.filter((node) => node.parentId === category.id).sort((a, b) => a.order - b.order),
  ]);
}

export function filingCode(entry: LibraryEntry, collection: LibraryCollection, mode: "decimal" | "ccnc" | "hybrid"): string | null {
  if (mode !== "decimal") return ccncLocation(entry, entry.library.classification.staple);
  return collection.taxonomy.find((node) => node.id === homeRole(entry))?.code ?? null;
}

export function matchesLibrary(entry: LibraryEntry, filters: LibraryFilters): boolean {
  if (filters.collection && entry.collection_id !== filters.collection) return false;
  if (filters.text && !`${entry.name} ${entry.set_name} ${entry.oracle_text ?? ""} ${entry.library.locations.map((place) => place.label).join(" ")}`.toLowerCase().includes(filters.text.toLowerCase())) return false;
  const roles = roleIds(entry);
  if (filters.role === "unclassified" ? roles.length > 0 : filters.role && !roles.some((id) =>
    id === filters.role || (filters.role.endsWith("00") && id[0] === filters.role[0]))) return false;
  if (filters.color && libraryColor(entry) !== filters.color) return false;
  if (filters.identity && [...entry.color_identity.replace(/[^WUBRG]/g, "")].some((color) => !filters.identity.includes(color))) return false;
  const creature = /\bcreature\b/i.test(cardTypes(entry.type_line));
  if (filters.type && (filters.type === "C") !== creature) return false;
  const value = entry.mana_value;
  if (filters.curve && (value === null || !Number.isFinite(value) || value < 0 ||
    (filters.curve === "0-1" ? value > 1 : filters.curve === "6+" ? value < 6 : value !== Number(filters.curve)))) return false;
  return true;
}
