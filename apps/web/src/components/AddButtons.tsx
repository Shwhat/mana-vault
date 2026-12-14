// ---------- adding a card: one button that names where it goes, then the printing and finish chosen ----------
import type { MouseEvent as ReactMouseEvent } from "react";
import { request } from "../api";
import type { Store } from "../store";
import type { Card, FinishCode, Zone } from "../types";
import { currentOpening } from "../purchase-state";
import { finishName } from "./CardMarks";
import { chooseFinish, choosePrinting, finishesOf, type Printing } from "./PrintingDialog";
import { visiblePrinting } from "../../../server/src/search-visibility";
import { visibilityQuery } from "../filters";

const CODES: Record<string, FinishCode> = { nonfoil: 0, foil: 1, etched: 2 };

/** The finishes a printing is made in, regular first. Without finish data, regular and foil. */
export function finishesOfCard(card: Pick<Card, "finishes">): FinishCode[] {
  const codes = String(card.finishes ?? "").split(",").filter((name) => name in CODES).map((name) => CODES[name]!);
  return codes.length ? [...new Set(codes)].sort() : [0, 1];
}

/** The finish to start with: foil while Add as foil is on and the printing has foil, otherwise its first finish. */
export function defaultFinish(store: Store, card: Pick<Card, "finishes">): FinishCode {
  const offered = finishesOfCard(card);
  if (store.prefs.foil && offered.includes(1)) return 1;
  return offered.includes(0) ? 0 : offered[0]!;
}

export type AddTarget = "auto" | "collection" | "deck";

/** Where an add puts cards: the deck when it was selected last (or asked for), otherwise the target collection. */
export function addTargetOf(store: Store, target: AddTarget = "auto"): { kind: "collection" | "deck"; name: string } | null {
  const deck = store.deck;
  if (target === "deck" || (target === "auto" && store.prefs.addTo === "deck" && deck)) return deck ? { kind: "deck", name: deck.name } : null;
  const collection = store.prefs.targetCollection;
  // while an opening ties the cards added to its collection, the opening is named as where they go
  const opening = currentOpening();
  if (collection && opening?.collectionId === collection) return { kind: "collection", name: opening.name };
  return collection ? { kind: "collection", name: store.collectionName(collection) } : null;
}

/** Adds the chosen printing in the chosen finish to the target. */
function addPrinting(store: Store, printing: Pick<Card, "id" | "name">, finish: FinishCode, target: { kind: "collection" | "deck" }, zone?: Zone) {
  if (target.kind === "deck") void store.addToDeck(printing.id, printing.name, undefined, { zone: zone ?? store.prefs.zone, finish: finishName(finish) });
  else void store.addToCollection(printing.id, printing.name, store.prefs.targetCollection ?? undefined, finish);
}

/**
 * Adds a card: the printing chooser opens with the printing shown already selected, so Enter takes it; a card made in
 * only one printing and one finish is added at once.
 */
async function chooseForAdd(store: Store, card: Pick<Card, "id" | "name" | "finishes">, title: string,
  add: (printing: Printing, finish: FinishCode) => void, preferred = defaultFinish(store, card)) {
  let printings: Printing[];
  try {
    printings = await request<Printing[]>(`/api/cards/${encodeURIComponent(card.id)}/printings`);
  } catch (reason) {
    store.fail(reason, "Could not load the printings.");
    return;
  }
  const visible = store.searchVisibilityBypass ? printings
    : printings.filter((printing) => visiblePrinting(printing, store.prefs.searchVisibility, visibilityQuery(store.scopeFilters, store.prefs.currency)));
  if (!printings.length) return store.flash("No printings found for this card", "err");
  if (printings.length === 1 && visible.length === 1) {
    const only = visible[0]!;
    const finishes = finishesOf(only);
    if (finishes.length === 1) return add(only, finishes[0]!);
    return chooseFinish(title, only, store.prefs.currency, (finish) => add(only, finish), preferred);
  }
  choosePrinting(card.name, card.id, card.id, {
    finish: preferred, currency: store.prefs.currency, title, allowCurrent: true, initialPrintings: printings, query: visibilityQuery(store.scopeFilters, store.prefs.currency),
  }, add);
}

export async function addCard(store: Store, card: Pick<Card, "id" | "name" | "finishes">, target: AddTarget = "auto", zone?: Zone) {
  const where = addTargetOf(store, target);
  if (!where) return store.flash(target === "deck" ? "Open a deck first" : "Create a collection first", "err");
  await chooseForAdd(store, card, `Add ${card.name} to ${where.name}`, (printing, finish) => addPrinting(store, printing, finish, where, zone));
}

export async function addCardToWishlist(store: Store, card: Pick<Card, "id" | "name" | "finishes">, quantity = 1, preferred?: FinishCode) {
  await chooseForAdd(store, card, `Add ${card.name} to wishlist`, (printing, finish) => {
    void store.addToWishlist([{ cardId: printing.id, foil: finish, condition: "NM", language: printing.lang ?? "en", proxy: false, quantity }], card.name);
  }, preferred);
}

/** The right-click menu item for adding a card to where cards go. */
export function addMenuItems(store: Store, card: Pick<Card, "id" | "name" | "finishes">) {
  const where = addTargetOf(store);
  return where ? [{ label: `Add to ${where.name}...`, run: () => void addCard(store, card) }] : [];
}

/** One button that names where the card goes and follows the collection or deck selected last. */
export function AddButtons({ store, card, large = false }: { store: Store; card: Pick<Card, "id" | "name" | "finishes">; large?: boolean }) {
  const where = addTargetOf(store);
  if (!where) return null;
  const add = (event: ReactMouseEvent) => {
    event.stopPropagation();
    void addCard(store, card);
  };
  return (
    <button type="button" className={large ? "btn primary" : "btn small"} title={`Add to ${where.name} (Enter)`} aria-label={`Add ${card.name} to ${where.name}`} onClick={add}>
      {large ? `Add to ${where.name}` : `+ ${where.name}`}
    </button>
  );
}
