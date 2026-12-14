// ---------- preferences: saved per user on the server ----------
import { type CardLayoutPrefs, defaultCardLayout, readCardLayout } from "./card-layout";
import { request, APP_VERSION } from "./api";
import { isApp } from "./android/platform";
import { DEFAULT_WORKSPACE, isOpen, openPanel, PRESETS, type Layout, type Workspace, validLayout } from "./dock";
import { DEFAULT_SHEET, PRINT_SORTS, type PrintSort, readSheet, type SheetSettings } from "./proxy-print";
import { type ListGroup, type ListScope, readGroup, readSort } from "./list-groups";
import { type CollectionLayout, type CollectionSort, type Currency, type DeckGroup, type DeckSort, type DeckView, type GridSize, SEARCH_SORTS, type SearchSort, type SortScope, type SwitchSort, type Zone } from "./types";
import { defaultSearchVisibility, isSearchVisibility, type SearchVisibility } from "../../server/src/search-visibility";

export type Theme = "light" | "dark" | "system";

export type Prefs = {
  libraryMode: "decimal" | "ccnc" | "hybrid";
  libraryTracking: boolean;
  libraryLayout: CollectionLayout;
  libraryLayoutPhone: CollectionLayout;
  librarySize: GridSize;
  theme: Theme;
  /** The store every price comes from (0.21.0); a store with no price falls back to TCGplayer, Scryfall, Card Kingdom and CardSphere. */
  mainPriceSource: "tcgplayer" | "cardkingdom" | "cardsphere" | "scryfall";
  /** Collection and deck lists show each row's buylist price beside its price (0.21.0). */
  showBuylist: boolean;
  foil: boolean;
  zone: Zone;
  /** The zone the deck list shows (0.13.0): all zones, or one zone, which is then also where Add puts cards. */
  deckZoneView: Zone | "all";
  layout: Layout;
  workspace: string;
  workspaces: Record<string, Workspace>;
  lastDeckId: string | null;
  /** The collection that Add to collection puts cards into, when a collection was selected last. */
  targetCollection: string | null;
  /** Whether new cards go to the collection or the deck selected last. */
  addTo: "collection" | "deck";
  /** The collection shown in the collection view. */
  openCollection: string | null;
  currency: Currency;
  collectionSort: CollectionSort;
  /** List shows rows, Binder shows pages of nine card images, Grid shows card images that fill the width. On the desktop. */
  collectionLayout: CollectionLayout;
  /** The same choice on a phone. */
  collectionLayoutPhone: CollectionLayout;
  /** The size of card pictures in Grid. */
  gridSize: GridSize;
  /** Card search results (also the deck's Add tab and the trade searches): Grid, Binder or List, on the desktop and on a phone. */
  searchLayout: CollectionLayout;
  searchLayoutPhone: CollectionLayout;
  searchSize: GridSize;
  /** All collections also lists the cards in wishlists. */
  allWishlists: boolean;
  /** Trade: the you give search looks in every collection, not only cards marked for trade. */
  tradeAllCards: boolean;
  /** Card search shows every printing in its own spot instead of one spot per card (0.12.0). */
  searchAllPrintings: boolean;
  searchVisibility: SearchVisibility;
  /** How each card search orders its results (0.13.0): card search, the deck's Add tab and the two trade searches. */
  searchSort: Record<SortScope, SearchSort>;
  /** How the collection and deck switchers sort their lists. */
  collectionSwitchSort: SwitchSort;
  deckSwitchSort: SwitchSort;
  /** When each collection and deck was last opened, by id. */
  recent: Record<string, number>;
  /** The deck's Cards tab: how cards are shown, grouped and sorted. */
  deckView: DeckView;
  deckGroup: DeckGroup;
  deckSort: DeckSort;
  /** How the other list views group their cards (0.17.0): collection lists and All collections, card search and the print list. */
  listGroups: Record<ListScope, ListGroup>;
  /** Groups folded shut, as "view:group" (0.17.0). */
  listFolds: string[];
  /** Scanner: vibrate when a card is recognized. */
  scanVibrate: boolean;
  /** Scanner: finish given to newly scanned cards. */
  scanFoil: boolean;
  /** Scanner: which camera to use. */
  scanCamera: "environment" | "user";
  /** Scanner: take the first matching printing without asking. */
  scanQuick: boolean;
  /** Scanner: play a sound when a card is added. */
  scanSounds: boolean;
  /** Scanner: only cards from these sets are added; others give a "Not in set" warning. */
  scanSets: string[];
  scanIgnorePromos: boolean;
  /** Scanner: new scans are proxies. */
  scanProxy: boolean;
  scanCondition: string;
  scanLanguage: string;
  /** Scanner: show the total value of the scanned list. */
  scanShowTotal: boolean;
  /** Scanner: show how many copies of the last card are already in your collections. */
  scanShowOwned: boolean;
  /** A price pip on card pictures (0.14.0), off by default. */
  pricesOnPictures: boolean;
  /** The print list's order, layout and card size (0.14.0). */
  printSort: PrintSort;
  printLayout: CollectionLayout;
  printSize: GridSize;
  /** Proxies: the sheet settings for printing, and the tab shown (Print or Card maker). */
  proxySheet: SheetSettings;
  proxyTab: "print" | "maker" | "sets";
  /** The printing chooser's layout and card size (0.19.0), its own setting. */
  chooserLayout: CollectionLayout;
  chooserSize: GridSize;
  /** The Add existing copies... window's layout and card size (0.19.0). */
  tieLayout: CollectionLayout;
  tieSize: GridSize;
  /** Where pips and buttons sit around card pictures (0.18.0), one layout for all or one per section. */
  cardLayout: CardLayoutPrefs;
  appVersion: string;
};

export function defaultPrefs(): Prefs {
  const preset = PRESETS[DEFAULT_WORKSPACE]!();
  return {
    libraryMode: "hybrid", libraryTracking: false, libraryLayout: "grid", libraryLayoutPhone: "grid", librarySize: "m",
    theme: "light", mainPriceSource: "tcgplayer", showBuylist: false, foil: false, zone: "main", deckZoneView: "all", layout: preset.layout,
    workspace: DEFAULT_WORKSPACE, workspaces: {}, lastDeckId: null, targetCollection: null, addTo: "collection", openCollection: null,
    currency: "usd", collectionSort: "name", collectionLayout: "grid", collectionLayoutPhone: "grid", gridSize: "m",
    searchLayout: "grid", searchLayoutPhone: "grid", searchSize: "m", allWishlists: false, tradeAllCards: false, searchAllPrintings: false,
    searchVisibility: defaultSearchVisibility(),
    searchSort: { cards: "best", deckAdd: "best", tradeGive: "best", tradeGet: "best" },
    collectionSwitchSort: "recent", deckSwitchSort: "recent", recent: {}, deckView: "list", deckGroup: "type", deckSort: "name",
    listGroups: { collection: "none", search: "none", print: "none" }, listFolds: [],
    scanVibrate: true, scanFoil: false, scanCamera: "environment", scanQuick: false, scanSounds: true, scanSets: [], scanIgnorePromos: false,
    scanProxy: false, scanCondition: "NM", scanLanguage: "en", scanShowTotal: false, scanShowOwned: false, pricesOnPictures: false, printSort: "added", printLayout: "list", printSize: "m",
    proxySheet: DEFAULT_SHEET, proxyTab: "print", cardLayout: defaultCardLayout(), chooserLayout: "grid", chooserSize: "m", tieLayout: "list", tieSize: "m", appVersion: APP_VERSION,
  };
}

/** Merges saved preferences over the defaults. A new version resets the ribbon layout so new buttons appear. */
export function mergePrefs(saved: unknown): Prefs {
  const base = defaultPrefs();
  if (!saved || typeof saved !== "object") return base;
  const value = saved as Partial<Prefs>;
  const sameVersion = value.appVersion === APP_VERSION;
  return {
    libraryMode: value.libraryMode === "decimal" || value.libraryMode === "ccnc" ? value.libraryMode : "hybrid",
    libraryTracking: value.libraryTracking === true,
    libraryLayout: layoutOf(value.libraryLayout, "grid"),
    libraryLayoutPhone: layoutOf(value.libraryLayoutPhone, layoutOf(value.libraryLayout, "grid")),
    librarySize: value.librarySize === "s" || value.librarySize === "l" ? value.librarySize : "m",
    theme: value.theme === "dark" || value.theme === "system" ? value.theme : "light",
    mainPriceSource: (["tcgplayer", "cardkingdom", "cardsphere", "scryfall"] as const).find((item) => item === value.mainPriceSource) ?? "tcgplayer",
    showBuylist: value.showBuylist === true,
    foil: value.foil === true,
    zone: value.zone === "sideboard" || value.zone === "commander" || value.zone === "maybeboard" ? value.zone : "main",
    deckZoneView: (["all", "main", "sideboard", "commander", "maybeboard"] as const).find((item) => item === value.deckZoneView) ?? "all",
    // a new version adds the panels it introduced (Collections in 0.2.0) to a saved layout
    layout: validLayout(value.layout)
      ? (sameVersion || isOpen(value.layout, "collections") ? value.layout : openPanel(value.layout, "collections"))
      : base.layout,
    workspace: typeof value.workspace === "string" ? value.workspace : base.workspace,
    workspaces: value.workspaces && typeof value.workspaces === "object"
      ? Object.fromEntries(Object.entries(value.workspaces).filter(([, item]) => item && validLayout(item.layout)))
      : {},
    lastDeckId: typeof value.lastDeckId === "string" ? value.lastDeckId : null,
    targetCollection: typeof value.targetCollection === "string" ? value.targetCollection : null,
    addTo: value.addTo === "deck" ? "deck" : "collection",
    openCollection: typeof value.openCollection === "string" ? value.openCollection : null,
    currency: "usd",
    collectionSort: ["price-desc", "price-asc", "quantity", "set", "mana", "rarity", "color"].includes(String(value.collectionSort)) ? value.collectionSort as CollectionSort : "name",
    // accounts from before 0.7.0 keep the layout they used; new accounts start with Grid
    collectionLayout: layoutOf(value.collectionLayout, "grid"),
    collectionLayoutPhone: layoutOf(value.collectionLayoutPhone, layoutOf(value.collectionLayout, "grid")),
    gridSize: value.gridSize === "s" || value.gridSize === "l" ? value.gridSize : "m",
    searchLayout: layoutOf(value.searchLayout, "grid"),
    searchLayoutPhone: layoutOf(value.searchLayoutPhone, "grid"),
    searchSize: value.searchSize === "s" || value.searchSize === "l" ? value.searchSize : "m",
    allWishlists: value.allWishlists === true,
    tradeAllCards: value.tradeAllCards === true,
    searchAllPrintings: value.searchAllPrintings === true,
    searchVisibility: isSearchVisibility(value.searchVisibility) ? value.searchVisibility : defaultSearchVisibility(),
    searchSort: readSearchSort(value.searchSort),
    collectionSwitchSort: switchSortOf(value.collectionSwitchSort, ["recent", "name", "created", "cards", "value"]),
    deckSwitchSort: switchSortOf(value.deckSwitchSort, ["recent", "name", "created", "cards", "format", "commander"]),
    recent: value.recent && typeof value.recent === "object"
      ? Object.fromEntries(Object.entries(value.recent).filter(([, time]) => typeof time === "number").sort((a, b) => b[1] - a[1]).slice(0, 300))
      : {},
    deckView: (["list", "text", "stacks", "grid"] as const).find((item) => item === value.deckView) ?? "list",
    deckGroup: readGroup(value.deckGroup),
    deckSort: readSort(value.deckSort),
    listGroups: {
      collection: readGroup(value.listGroups?.collection, "none"), search: readGroup(value.listGroups?.search, "none"), print: readGroup(value.listGroups?.print, "none"),
    },
    listFolds: Array.isArray(value.listFolds) ? value.listFolds.filter((item): item is string => typeof item === "string").slice(-300) : [],
    scanVibrate: value.scanVibrate !== false,
    scanFoil: value.scanFoil === true,
    scanCamera: value.scanCamera === "user" ? "user" : "environment",
    scanQuick: value.scanQuick === true,
    scanSounds: value.scanSounds !== false,
    scanSets: Array.isArray(value.scanSets) ? value.scanSets.filter((code): code is string => typeof code === "string" && /^[a-z0-9]{2,8}$/.test(code)).slice(0, 50) : [],
    scanIgnorePromos: value.scanIgnorePromos === true,
    proxySheet: readSheet(value.proxySheet),
    proxyTab: value.proxyTab === "maker" || value.proxyTab === "sets" ? value.proxyTab : "print",
    scanProxy: value.scanProxy === true,
    scanCondition: ["M", "NM", "LP", "MP", "HP", "DMG"].includes(String(value.scanCondition)) ? String(value.scanCondition) : "NM",
    scanLanguage: typeof value.scanLanguage === "string" && /^[a-z]{2,3}$/.test(value.scanLanguage) ? value.scanLanguage : "en",
    scanShowTotal: value.scanShowTotal === true,
    scanShowOwned: value.scanShowOwned === true,
    pricesOnPictures: value.pricesOnPictures === true,
    printSort: PRINT_SORTS.find(([sort]) => sort === value.printSort)?.[0] ?? "added",
    printLayout: value.printLayout === "grid" || value.printLayout === "binder" ? value.printLayout : "list",
    printSize: value.printSize === "s" || value.printSize === "l" ? value.printSize : "m",
    cardLayout: readCardLayout(value.cardLayout),
    chooserLayout: layoutOf(value.chooserLayout, "grid"),
    chooserSize: value.chooserSize === "s" || value.chooserSize === "l" ? value.chooserSize : "m",
    tieLayout: layoutOf(value.tieLayout, "list"),
    tieSize: value.tieSize === "s" || value.tieSize === "l" ? value.tieSize : "m",
    appVersion: APP_VERSION,
  };
}

const layoutOf = (value: unknown, fallback: CollectionLayout): CollectionLayout =>
  value === "list" || value === "binder" || value === "grid" ? value : fallback;
const switchSortOf = (value: unknown, allowed: SwitchSort[]): SwitchSort => allowed.find((item) => item === value) ?? "recent";

export async function loadPrefs(): Promise<Prefs> {
  const prefs = mergePrefs(await request<unknown>("/api/prefs"));
  if (!prefsPending()) saved = JSON.stringify(prefs);
  return prefs;
}

let timer: number | undefined;
let pending: Prefs | null = null;
let saved: string | null = null;
let writing: Promise<void> | null = null;
/** Whether a change of preferences is still waiting to be saved. */
export const prefsPending = () => pending !== null || writing !== null;

export function samePrefs(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (!a || !b || typeof a !== "object" || typeof b !== "object") return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const left = Object.entries(a);
  const right = Object.entries(b);
  return left.length === right.length && left.every(([key, value]) => Object.hasOwn(b, key) && samePrefs(value, (b as Record<string, unknown>)[key]));
}

/** Serializes saves so a slower, older write cannot replace the latest preferences. */
export async function flushPrefs(): Promise<void> {
  window.clearTimeout(timer);
  if (writing) return writing;
  writing = (async () => {
    while (pending) {
      const prefs = pending;
      const body = JSON.stringify(prefs);
      pending = null;
      if (body === saved) continue;
      try {
        await request("/api/prefs", { method: "PUT", body });
        saved = body;
      } catch (reason) {
        pending ??= prefs;
        throw reason;
      }
    }
  })().finally(() => { writing = null; });
  return writing;
}

/** Saves preferences after a short pause, so quick changes are sent once; `now` sends at once (the open deck or collection). */
export function savePrefs(prefs: Prefs, now = false) {
  window.clearTimeout(timer);
  pending = prefs;
  timer = window.setTimeout(() => { void flushPrefs().catch((reason) => console.error("Could not save preferences", reason)); }, now ? 0 : 400);
}

export async function savePrefsNow(prefs: Prefs): Promise<void> {
  window.clearTimeout(timer);
  pending = prefs;
  await flushPrefs();
}

// a change still waiting when the page is left or reloaded is sent at once
if (typeof window !== "undefined") {
  window.addEventListener("pagehide", () => {
    if (!pending || isApp() || JSON.stringify(pending) === saved) return;
    window.clearTimeout(timer);
    void fetch("/api/prefs", {
      method: "PUT", keepalive: true, credentials: "same-origin",
      headers: { "content-type": "application/json", "x-mana-vault": "1" }, body: JSON.stringify(pending),
    }).catch((reason) => console.error("Could not save preferences before leaving", reason));
    pending = null;
  });
}

const media = typeof window !== "undefined" ? window.matchMedia("(prefers-color-scheme: dark)") : null;

/** Sets data-theme on the page to light or dark, following the system setting when the theme is system. */
export function applyTheme(theme: Theme) {
  const dark = theme === "dark" || (theme === "system" && !!media?.matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
}

export function watchSystemTheme(getTheme: () => Theme) {
  const listener = () => { if (getTheme() === "system") applyTheme("system"); };
  media?.addEventListener("change", listener);
  return () => media?.removeEventListener("change", listener);
}

/** Each search's sort, Best match when missing or not a known sort. */
function readSearchSort(value: unknown): Record<SortScope, SearchSort> {
  const saved = value && typeof value === "object" ? value as Record<string, unknown> : {};
  const of = (key: SortScope): SearchSort => (SEARCH_SORTS.find(([sort]) => sort === saved[key])?.[0] ?? "best");
  return { cards: of("cards"), deckAdd: of("deckAdd"), tradeGive: of("tradeGive"), tradeGet: of("tradeGet") };
}
