// ---------- dockable panels: filters, decks, card, deck list and import review ----------
import { SetIcon } from "../components/CardMarks";
import { Suggest } from "../components/Suggest";
import { SymbolText } from "../components/SymbolPicker";
import { DeckProfile } from "../components/DeckProfile";
import { useEffect, useState, type KeyboardEvent, type ReactNode } from "react";
import { request } from "../api";
import type { Action } from "../actions";
import { Icon } from "../icons";
import { type Store, useApp, zoneLabel } from "../store";
import { capitalize, type CardDetail, type Deck, type Filters, FORMATS, formatName, LANGUAGES, money, type OwnedIn, SPECIAL_FOILS } from "../types";
import { collectionMenu, deckMenu } from "../components/ItemMenus";
import { choices, Picker } from "../components/Picker";
import { SCOPE_NAMES, useServerMatch } from "../filters";
import { Meter } from "../views/CollectionView";
import { NoDeck, Quantity, zoneGroups } from "../views/Views";
import { cardMenu, ZoneButtons } from "../views/DeckView";
import { FinishBadge, UpgradeBadge } from "../components/CardMarks";
import { addCardToWishlist, AddButtons } from "../components/AddButtons";
import { entryKey } from "../library-state";
import { pickOrOpen } from "../components/PickOpen";
import { CardTextAndLeadership, FoundIn, type Market, StorePrices, type Version, VersionList } from "../views/CardPage";
import { PriceHistory } from "../views/PriceHistory";

/** The Filters panel: it filters the open view (card search, the collection, the deck or a search inside it); each keeps its own filters. */
export function FiltersPanel({ actions }: { actions: Record<string, Action> }) {
  const store = useApp();
  const filters = store.scopeFilters;
  const [syntaxDraft, setSyntaxDraft] = useState(filters.syntax);
  useEffect(() => { setSyntaxDraft(filters.syntax); }, [filters.syntax, store.filterScope]);
  const localView = store.filterScope === "collection" || store.filterScope === "deck" || store.filterScope === "tradeGive";
  const { error } = useServerMatch(filters, store.prefs.currency, localView);
  const set = (change: Partial<Filters>) => store.setScopeFilters(change);
  const pick = (key: "color" | "rarity" | "format", options: Array<[string, string]>, label: string) => (
    <Picker id={`flt-${key}`} label={label} value={filters[key]} onChange={(value) => set({ [key]: value })} options={choices(options)} />
  );
  const text = (key: "type" | "set" | "name" | "text" | "creature" | "keyword" | "artist", placeholder: string) => (
    <input id={`flt-${key}`} value={filters[key]} placeholder={placeholder} onChange={(event) => set({ [key]: event.target.value })} />
  );
  const number = (key: keyof Filters, placeholder: string, step = "1") => (
    <input id={`flt-${String(key).toLowerCase()}`} type="number" step={step} value={filters[key]} placeholder={placeholder} aria-label={placeholder}
      onChange={(event) => set({ [key]: event.target.value })} />
  );
  const choose = (key: "made" | "owned" | "frame" | "foilType", options: Array<[string, string]>, label: string) => (
    <Picker id={`flt-${key.toLowerCase()}`} label={label} value={filters[key]} onChange={(value) => set({ [key]: value })} options={choices(options)} />
  );
  return (
    <div className="pbody">
      <div className="fltscope" role="status">Filtering: <b>{SCOPE_NAMES[store.filterScope]}</b></div>
      <details className="pgrp">
        <summary>Personal search visibility</summary>
        <p className="note">Applies to card searches and printing choices, not cards already in your collections or decks.</p>
        <label><input type="checkbox" checked={store.searchVisibilityBypass} onChange={(event) => store.setSearchVisibilityBypass(event.target.checked)} /> Temporarily show all printings</label>
        <p className="note">The temporary bypass lasts until you reload or close the app. Your other choices follow your account.</p>
        <div><label><input type="checkbox" checked={store.prefs.searchVisibility.spoilers}
          onChange={(event) => store.setPrefs({ searchVisibility: { ...store.prefs.searchVisibility, spoilers: event.target.checked } })} /> Show unreleased printings</label></div>
        {([["magic", "Magic universe"], ["beyond", "Universes Beyond"], ["unclassified", "Unclassified"]] as const).map(([key, label]) => (
          <div key={key}><label><input type="checkbox" checked={store.prefs.searchVisibility[key]}
            onChange={(event) => store.setPrefs({ searchVisibility: { ...store.prefs.searchVisibility, [key]: event.target.checked } })} /> {label}</label></div>
        ))}
        <details>
          <summary>Printing languages</summary>
          {LANGUAGES.map(([code, label]) => (
            <div key={code}><label><input type="checkbox" checked={store.prefs.searchVisibility.languages.includes(code)}
              onChange={(event) => store.setPrefs({ searchVisibility: { ...store.prefs.searchVisibility, languages: event.target.checked
                ? [...store.prefs.searchVisibility.languages, code] : store.prefs.searchVisibility.languages.filter((lang) => lang !== code) } })} /> {label}</label></div>
          ))}
        </details>
      </details>
      <div className="pgrp">
        <div className="prow"><label htmlFor="flt-syntax-mode">Syntax source</label>
          <Picker id="flt-syntax-mode" label="Syntax source" value={filters.syntaxMode} onChange={(value) => set({ syntaxMode: value === "online" ? "online" : "" })}
            options={choices([["", "Local"], ["online", "Scryfall online"]])} /></div>
        <div className="prow"><label htmlFor="flt-syntax">Search syntax</label>
          <input id="flt-syntax" value={filters.syntaxMode === "online" ? syntaxDraft : filters.syntax} placeholder="t:dragon mv<=5"
            onChange={(event) => { if (filters.syntaxMode === "online") setSyntaxDraft(event.target.value); else set({ syntax: event.target.value }); }}
            onKeyDown={(event) => { if (filters.syntaxMode === "online" && event.key === "Enter") set({ syntax: syntaxDraft }); }} /></div>
        {filters.syntaxMode === "online" && <>
          <button type="button" className="btn small" onClick={() => set({ syntax: syntaxDraft })}>Search Scryfall</button>
          <p className="note">Only this syntax is sent to Scryfall. Other filters stay local. Broad searches may take several minutes.</p>
        </>}
        {error && <p role="alert">{error}</p>}
      </div>
      <div className="pgrp">
        <h4>Card</h4>
        <div className="prow"><label htmlFor="flt-type">Type</label>{text("type", "Creature")}</div>
        <div className="prow"><label htmlFor="flt-set">Set code</label><span className="withbtn">{text("set", "lea")}{filters.set.trim() && <SetIcon code={filters.set.trim()} big />}</span></div>
        <div className="prow"><label htmlFor="flt-color">Color</label>{pick("color", [["", "Any color"], ["W", "White"], ["U", "Blue"], ["B", "Black"], ["R", "Red"], ["G", "Green"]], "Color")}</div>
        <div className="prow"><label htmlFor="flt-rarity">Rarity</label>{pick("rarity", [["", "Any rarity"], ["common", "Common"], ["uncommon", "Uncommon"], ["rare", "Rare"], ["mythic", "Mythic"]], "Rarity")}</div>
        <div className="prow"><label htmlFor="flt-format">Legal in</label>{pick("format", [["", "Any format"], ...FORMATS.filter((f) => f !== "casual").map((f): [string, string] => [f, formatName(f)])], "Legal in")}</div>
        <div className="prow"><label htmlFor="flt-name">Name</label>{text("name", "angel")}</div>
        <div className="prow"><label htmlFor="flt-text">Card text</label>{text("text", "draw a card")}</div>
        <div className="prow"><label htmlFor="flt-creature">Creature type</label><Suggest id="flt-creature" mode="types" value={filters.creature} placeholder="Elf" onValue={(value) => set({ creature: value })} /></div>
        <div className="prow"><label htmlFor="flt-keyword">Keyword</label><Suggest id="flt-keyword" mode="keywords" value={filters.keyword} placeholder="Flying" onValue={(value) => set({ keyword: value })} /></div>
        <div className="prow"><label htmlFor="flt-artist">Artist</label><Suggest id="flt-artist" mode="artists" value={filters.artist} placeholder="Rebecca Guay" onValue={(value) => set({ artist: value })} /></div>
      </div>
      <div className="pgrp">
        <h4>Art and role</h4>
        <div className="prow"><label htmlFor="flt-art">Art shows</label><TagInput id="flt-art" kind="art" value={filters.art} placeholder="cat" onChange={(art) => set({ art })} /></div>
        <div className="prow"><label htmlFor="flt-role">Role</label><TagInput id="flt-role" kind="oracle" value={filters.role} placeholder="removal" onChange={(role) => set({ role })} /></div>
      </div>
      <div className="pgrp">
        <h4>Power and toughness</h4>
        <div className="prow"><label htmlFor="flt-powmin">Power</label><span className="rangebox">{number("powMin", "Min")}{number("powMax", "Max")}</span></div>
        <div className="prow"><label htmlFor="flt-toumin">Toughness</label><span className="rangebox">{number("touMin", "Min")}{number("touMax", "Max")}</span></div>
      </div>
      <div className="pgrp">
        <h4>Printing</h4>
        <div className="prow"><label htmlFor="flt-pricemin">Price</label><span className="rangebox">{number("priceMin", "Min", "0.01")}{number("priceMax", "Max", "0.01")}</span></div>
        <div className="prow"><label htmlFor="flt-made">Made in</label>{choose("made", [["", "Any finish"], ["foil", "Foil"], ["etched", "Etched"], ["nonfoil", "Regular"]], "Made in")}</div>
        <div className="prow"><label htmlFor="flt-foiltype">Foil type</label>{choose("foilType", [["", "Any foil"], ...Object.entries(SPECIAL_FOILS).sort((a, b) => a[1].localeCompare(b[1]))], "Foil type")}</div>
        <div className="prow"><label htmlFor="flt-frame">Frame</label>{choose("frame", [["", "Any frame"], ["fullart", "Full art"], ["borderless", "Borderless"], ["showcase", "Showcase"], ["extendedart", "Extended art"], ["promo", "Promo"]], "Frame")}</div>
        <div className="prow"><label htmlFor="flt-yearmin">Released</label><span className="rangebox">{number("yearMin", "From year")}{number("yearMax", "To year")}</span></div>
        <div className="prow"><label htmlFor="flt-owned">Owned</label>{choose("owned", [["", "Owned or not"], ["owned", "Owned"], ["notowned", "Not owned"]], "Owned")}</div>
      </div>
      <div className="pgrp">
        <h4>Mana value</h4>
        <div className="prow"><label htmlFor="flt-mvmin">From</label>
          <input id="flt-mvmin" type="number" min="0" max="100" step="0.5" value={filters.mvMin} placeholder="Min" onChange={(event) => set({ mvMin: event.target.value })} /></div>
        <div className="prow"><label htmlFor="flt-mvmax">To</label>
          <input id="flt-mvmax" type="number" min="0" max="100" step="0.5" value={filters.mvMax} placeholder="Max" onChange={(event) => set({ mvMax: event.target.value })} /></div>
      </div>
      <div className="btnrow"><button type="button" className="btn" disabled={actions.clearFilters?.disabled} onClick={actions.clearFilters?.run}>Clear filters</button></div>
    </div>
  );
}

/** A box for an Art or Role tag with suggestions from the card database as you type. */
function TagInput({ id, kind, value, placeholder, onChange }: { id: string; kind: "art" | "oracle"; value: string; placeholder: string; onChange: (value: string) => void }) {
  const [open, setOpen] = useState(false);
  const [found, setFound] = useState<Array<{ label: string; uses: number }>>([]);
  useEffect(() => {
    if (!open || !value.trim()) {
      setFound([]);
      return;
    }
    let live = true;
    const timer = window.setTimeout(() => {
      void request<Array<{ label: string; uses: number }>>(`/api/tags?kind=${kind}&q=${encodeURIComponent(value.trim())}`)
        .then((list) => { if (live) setFound(list.slice(0, 8)); })
        .catch(() => { if (live) setFound([]); });
    }, 200);
    return () => {
      live = false;
      window.clearTimeout(timer);
    };
  }, [open, value, kind]);
  return (
    <span className="taginput">
      <input id={id} value={value} placeholder={placeholder} autoComplete="off" onChange={(event) => onChange(event.target.value)}
        onFocus={() => setOpen(true)} onBlur={() => window.setTimeout(() => setOpen(false), 150)} />
      {open && found.length > 0 && (
        <span className="tagsuggest" role="listbox" aria-label={kind === "art" ? "Art tags" : "Role tags"}>
          {found.map((tag) => (
            <button key={tag.label} type="button" role="option" aria-selected={tag.label === value}
              onMouseDown={(event) => { event.preventDefault(); onChange(tag.label); setOpen(false); }}>
              {tag.label} <span className="muted">{tag.uses}</span>
            </button>
          ))}
        </span>
      )}
    </span>
  );
}

/** In the Collection and Deck tabs one click opens a collection or deck; elsewhere one click picks it and a double click opens it. */
const opensOnClick = (store: Store) => !store.cardPage && (store.view === "collection" || store.view === "deck");

export function CollectionsPanel({ actions }: { actions: Record<string, Action> }) {
  const store = useApp();
  const oneClick = opensOnClick(store);
  const list = store.collections ?? [];
  return (
    <div className="pbody flush">
      <div className="navbar">
        <span className="sub grow">{list.length} {list.length === 1 ? "collection" : "collections"}</span>
        <button type="button" className="btn small" onClick={actions["collection.new"]?.run}>New...</button>
      </div>
      {store.collections !== null && list.length === 0 && <p className="note pad">No collections yet</p>}
      {list.map((item) => {
        // the collection selected last is where new cards go; with a deck selected last no collection is highlighted
        const selected = store.prefs.addTo === "collection" && store.prefs.targetCollection === item.id;
        return (
          <div key={item.id} className={selected ? "navitem colitem active" : "navitem colitem"} role="button" aria-current={selected || undefined}
            {...pickOrOpen(`c:${item.id}`, () => store.targetCollection(item.id), () => { store.openCollection(item.id); store.setView("collection"); }, oneClick)} {...collectionMenu(store, item)}>
            <span className="colline">
              <span className="nl">{item.name}</span>
              {selected && store.prefs.targetCollection === item.id && <span className="target-mark strong" title="New cards are added here">Adding here</span>}
              {item.kind === "wishlist" && <span className="badge wish" title="Cards here are wanted, not owned">Wishlist</span>}
              {item.role === "member" && <span className="badge" title={`Shared by ${item.owner.name}`}>Shared</span>}
              {item.role === "owner" && item.sharedWith.length > 0 && <span className="badge" title={`Shared with ${item.sharedWith.map((person) => person.name).join(", ")}`}>Shared</span>}
            </span>
            <span className="colline sub">
              <span className="cnt">{item.cardCount} cards, {money(item.value[store.prefs.currency], store.prefs.currency)}</span>
              {item.progress && <><Meter owned={item.progress.owned} total={item.progress.total} label={`${item.name} completion`} />
                <span className="cnt">{item.progress.total ? Math.floor((item.progress.owned / item.progress.total) * 100) : 0}%</span></>}
            </span>
          </div>
        );
      })}
    </div>
  );
}

/** Decks grouped by format in the order of the format list, Casual last; each group keeps the list's order. */
export function deckGroups(decks: Deck[]): Array<[string, Deck[]]> {
  const groups = new Map<string, Deck[]>();
  for (const deck of decks) groups.set(deck.format, [...(groups.get(deck.format) ?? []), deck]);
  const order: readonly string[] = FORMATS;
  const rank = (format: string) => (format === "casual" ? order.length : order.includes(format) ? order.indexOf(format) : order.length - 1);
  return [...groups.entries()].sort(([a], [b]) => rank(a) - rank(b));
}

export function DecksPanel({ actions }: { actions: Record<string, Action> }) {
  const store = useApp();
  const oneClick = opensOnClick(store);
  const [term, setTerm] = useState("");
  const words = term.trim().toLowerCase();
  const shown = store.decks.filter((deck) => `${deck.name} ${deck.commander ?? ""} ${(deck.themes ?? []).join(" ")}`.toLowerCase().includes(words));
  return (
    <div className="pbody flush">
      <div className="navbar">
        <input className="search" value={term} onChange={(event) => setTerm(event.target.value)} placeholder="Find a deck" aria-label="Find a deck" />
        <button type="button" className="btn small" onClick={actions.newDeck?.run}>New...</button>
      </div>
      {store.decks.length === 0 && <p className="note pad">No decks yet</p>}
      {deckGroups(shown).map(([format, decks]) => (
        <div key={format} role="group" aria-label={formatName(format)}>
          <div className="navgroup">{formatName(format)} <span className="cnt">{decks.length}</span></div>
          {decks.map((deck) => {
            // the deck selected last is where new cards go; with a collection selected last no deck is highlighted
            const selected = store.prefs.addTo === "deck" && store.deck?.id === deck.id;
            return (
              <div key={deck.id} className={selected ? "navitem colitem active" : "navitem colitem"} role="button" aria-current={selected || undefined}
                title={[deck.commander, formatName(deck.format)].filter(Boolean).join(", ")}
                {...pickOrOpen(`d:${deck.id}`, () => void store.targetDeck(deck.id), () => void store.openDeck(deck.id).then((opened) => { if (opened) store.setView("deck"); }), oneClick)} {...deckMenu(store, deck)}>
                <span className="colline">
                  <span className="nl">{deck.name}</span>
                  {selected && store.deck?.id === deck.id && <span className="target-mark strong" title="New cards are added here">Adding here</span>}
                  {(deck.role === "member" || (deck.sharedWith?.length ?? 0) > 0) && <span className="badge">Shared</span>}
                </span>
                <span className="colline sub">
                  <span className="cnt">{deck.card_count ?? 0} cards, {money(deck.value?.[store.prefs.currency] ?? 0, store.prefs.currency)}</span>
                </span>
                <DeckProfile deck={deck} />
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}

export function CardPanel({ actions }: { actions: Record<string, Action> }) {
  const store = useApp();
  const card = store.cardDetail;
  if (!card) return <div className="pbody"><p className="note">No card selected</p></div>;
  return <CardPanelSelection key={card.id} selected={card} actions={actions} />;
}

function cardPanelKeyDown(event: KeyboardEvent) {
  if (event.key === "Enter" && event.target instanceof HTMLElement && event.target.closest("summary, button")) event.stopPropagation();
}

function CardPanelSelection({ selected, actions }: { selected: CardDetail; actions: Record<string, Action> }) {
  const [id, setId] = useState(selected.id);
  if (id === selected.id) return <CardPanelContent card={selected} selectedId={selected.id} actions={actions} onVersion={setId} />;
  return <CardPanelPreview key={id} id={id} selectedId={selected.id} actions={actions} onVersion={setId} />;
}

function CardPanelPreview({ id, selectedId, actions, onVersion }: {
  id: string; selectedId: string; actions: Record<string, Action>; onVersion: (id: string) => void;
}) {
  const { data, error, retry } = usePanelResource<CardDetail>(`/api/cards/${encodeURIComponent(id)}`);
  if (!data) return <div className="pbody" onKeyDown={cardPanelKeyDown}>
    <button type="button" className="btn small" onClick={() => onVersion(selectedId)}>Back to selected card</button>
    {error ? <div role="alert" className="note err">Could not load this version: {error} <button type="button" className="btn small" onClick={retry}>Retry</button></div>
      : <p className="note">Loading the card</p>}
  </div>;
  return <CardPanelContent card={data} selectedId={selectedId} actions={actions} onVersion={onVersion} />;
}

function CardPanelContent({ card, selectedId, actions, onVersion }: {
  card: CardDetail; selectedId: string; actions: Record<string, Action>; onVersion: (id: string) => void;
}) {
  const store = useApp();
  const owned = card.owned;
  const currency = store.prefs.currency;
  const prices = card.prices;
  const copies = (item: Pick<OwnedIn, "regular" | "foil" | "etched">) =>
    [`${item.regular} regular`, `${item.foil} foil`, ...(item.etched ? [`${item.etched} etched`] : [])].join(", ");
  // the deck card or collection copy selected, for its finish
  const pickedDeckCard = card.id === selectedId && store.selection?.view === "deck" ? store.deck?.cards.find((item) => String(item.entry_id) === store.selection!.key) : undefined;
  const pickedEntry = card.id === selectedId && store.selection?.view === "collection" ? store.collection?.find((item) => entryKey(item) === store.selection!.key) : undefined;
  return (
    <div className="pbody cardpanel" onKeyDown={cardPanelKeyDown}>
      {card.id !== selectedId && <button type="button" className="btn small" onClick={() => onVersion(selectedId)}>Back to selected card</button>}
      {card.image_url && <img className="cardimg" src={card.image_url} alt={card.name} />}
      <div className="ident">{card.name} <FinishBadge finish={pickedDeckCard?.finish ?? pickedEntry?.foil} promoTypes={card.promo_types} />{pickedDeckCard && <UpgradeBadge card={pickedDeckCard} />}</div>
      <div className="sub">{card.type_line}</div>
      <div className="btnrow">
        <AddButtons store={store} card={card} large />
        <button type="button" className="btn" onClick={card.id === selectedId ? actions["wishlist.add"]?.run : () => void addCardToWishlist(store, card)}>Add to wishlist</button>
        <button type="button" className="btn" onClick={() => void store.addToCollection(card.id, card.name, undefined, undefined, true)}>Add as proxy</button>
        {actions.scan && <button type="button" className="btn" onClick={actions.scan.run}>Scan cards</button>}
      </div>
      <details className="pgrp" open>
        <summary><h4>Card</h4></summary>
        <div className="prow"><label>Mana cost</label><span>{card.mana_cost ? <SymbolText text={card.mana_cost} /> : "None"}</span></div>
        <div className="prow"><label>Mana value</label><span>{card.mana_value ?? 0}</span></div>
        {card.power != null && card.toughness != null && <div className="prow"><label>Power / toughness</label><span>{card.power}/{card.toughness}</span></div>}
        {card.oracle_text && <div className="oracle"><SymbolText text={card.oracle_text} /></div>}
      </details>
      <details className="pgrp">
        <summary>Format legality</summary>
        <CardLegalities legalities={card.legalities} />
      </details>
      <PanelSection title="Printed text and leadership">
        <PanelMarket key={card.id} card={card} section="details" />
      </PanelSection>
      <CardRulingsSection cardId={card.id} />
      <PanelSection title="Versions">
        <PanelVersions key={card.id} cardId={card.id} onSelect={onVersion} />
      </PanelSection>
      <details className="pgrp" open>
        <summary><h4>Printing</h4></summary>
        <div className="prow"><label>Set</label><span>{card.set_name} ({card.set_code.toUpperCase()})</span></div>
        <div className="prow"><label>Number</label><span>{card.collector_number}</span></div>
        <div className="prow"><label>Rarity</label><span>{capitalize(card.rarity)}</span></div>
        {card.artist && <div className="prow"><label>Artist</label><span>{card.artist}</span></div>}
        {card.released_at && <div className="prow"><label>Released</label><span>{card.released_at}</span></div>}
        {card.flavor_name && <div className="prow"><label>Also printed as</label><span>{card.flavor_name}</span></div>}
      </details>
      <PanelSection title="Store prices">
        <PanelMarket key={card.id} card={card} section="prices" />
      </PanelSection>
      <PanelSection title="Price history">
        <PanelMarket key={card.id} card={card} section="history" />
      </PanelSection>
      <PanelSection title="Found in">
        <PanelMarket key={card.id} card={card} section="found" />
      </PanelSection>
      <details className="pgrp" open>
        <summary><h4>Prices</h4></summary>
        <div className="prow"><label>Regular</label><span>{money(prices?.usd, currency)}</span></div>
        <div className="prow"><label>Foil</label><span>{money(prices?.usd_foil, currency)}</span></div>
        {prices?.usd_etched !== null && prices?.usd_etched !== undefined && (
          <div className="prow"><label>Etched</label><span>{money(prices.usd_etched, currency)}</span></div>)}
        {card.pricesUpdatedAt && <p className="note">{new Date(card.pricesUpdatedAt).toLocaleDateString()}</p>}
      </details>
      <details className="pgrp" open>
        <summary><h4>Owned</h4></summary>
        <div className="prow"><label>This printing</label><span>{copies(owned)}</span></div>
        <div className="prow"><label>All printings</label><span>{owned.allPrintings}</span></div>
        {owned.collections.map((item) => (
          <div className="prow" key={item.id}><label title={item.name}>{item.name}</label>
            <span>{item.regular || item.foil || item.etched ? copies(item) : "Other printings only"}
              {item.allPrintings > item.regular + item.foil + item.etched ? ` (${item.allPrintings} with other printings)` : ""}{item.trade ? `, ${item.trade} for trade` : ""}</span></div>
        ))}
        {!owned.collections.length && <p className="note">Not owned</p>}
        {card.wanted.map((item) => (
          <div className="prow" key={item.id}><label title={item.name}>{item.name}</label><span>Wanted: {item.allPrintings} {item.allPrintings === 1 ? "copy" : "copies"} (wishlist)</span></div>
        ))}
      </details>
    </div>
  );
}

function CardRulingsSection({ cardId }: { cardId: string }) {
  const [open, setOpen] = useState(false);
  return <details className="pgrp" onToggle={(event) => setOpen(event.currentTarget.open)}>
    <summary>Rulings</summary>
    {open && <CardRulings key={cardId} cardId={cardId} />}
  </details>;
}

function PanelSection({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return <details className="pgrp" onToggle={(event) => setOpen(event.currentTarget.open)}>
    <summary>{title}</summary>
    {open && children}
  </details>;
}

function usePanelResource<T>(url: string) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    setData(null);
    setError("");
    request<T>(url).then((value) => { if (active) setData(value); })
      .catch((reason: unknown) => { if (active) setError(reason instanceof Error ? reason.message : "The request failed."); });
    return () => { active = false; };
  }, [url, attempt]);
  return { data, error, retry: () => setAttempt((value) => value + 1) };
}

function PanelVersions({ cardId, onSelect }: { cardId: string; onSelect: (id: string) => void }) {
  const store = useApp();
  const { data, error, retry } = usePanelResource<Version[]>(`/api/cards/${encodeURIComponent(cardId)}/printings`);
  if (error) return <div role="alert" className="note err">Could not load versions: {error} <button type="button" className="btn small" onClick={retry}>Retry</button></div>;
  if (!data) return <p className="note">Loading versions</p>;
  return <VersionList cardId={cardId} versions={data} currency={store.prefs.currency} onSelect={onSelect} />;
}

function PanelMarket({ card, section }: { card: CardDetail; section: "prices" | "history" | "found" | "details" }) {
  const store = useApp();
  const { data, error, retry } = usePanelResource<Market>(`/api/cards/${encodeURIComponent(card.id)}/market`);
  if (error) return <div role="alert" className="note err">Could not load card market data: {error} <button type="button" className="btn small" onClick={retry}>Retry</button></div>;
  if (!data) return <p className="note">Loading card market data</p>;
  if (section === "prices") return <StorePrices market={data} />;
  if (section === "history") return <PriceHistory cardId={card.id} currency={store.prefs.currency} mainSource={data.mainSource} />;
  if (section === "details") return <CardTextAndLeadership card={card} market={data} />;
  return <FoundIn store={store} market={data} />;
}

function CardLegalities({ legalities }: { legalities?: string }) {
  if (!legalities) return <p className="note">Format legality is unavailable for this card.</p>;
  let value: unknown;
  try {
    value = JSON.parse(legalities) as unknown;
  } catch {
    return <p className="note err" role="alert">Could not read format legality for this card.</p>;
  }
  if (!value || typeof value !== "object" || Array.isArray(value) || Object.values(value).some((status) => typeof status !== "string")) {
    return <p className="note err" role="alert">Could not read format legality for this card.</p>;
  }
  const entries = Object.entries(value);
  if (!entries.length) return <p className="note">Format legality is unavailable for this card.</p>;
  return <div className="cardlegalities">{entries.map(([format, status]) => (
    <div key={format}><span className={`badge ${status === "legal" ? "own" : status === "banned" ? "illegal" : status === "restricted" ? "restricted" : ""}`}>{status.replace(/_/g, " ")}</span>
      <span>{formatName(format.replace(/_/g, " "))}</span></div>
  ))}</div>;
}

function CardRulings({ cardId }: { cardId: string }) {
  const [rulings, setRulings] = useState<Array<{ date: string; text: string }> | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    setRulings(null);
    setError("");
    request<Array<{ date: string; text: string }>>(`/api/cards/${encodeURIComponent(cardId)}/rulings`)
      .then((value) => { if (active) setRulings(value); })
      .catch((reason: unknown) => { if (active) setError(reason instanceof Error ? reason.message : "Could not load rulings."); });
    return () => { active = false; };
  }, [cardId, attempt]);
  return <div className="cprulings">
    {error && <div role="alert" className="note err">Could not load rulings: {error} <button type="button" className="btn small" onClick={() => setAttempt((value) => value + 1)}>Retry</button></div>}
    {rulings === null && !error && <p className="note">Loading rulings</p>}
    {rulings?.length === 0 && <p className="note">No rulings</p>}
    {rulings?.map((ruling, index) => <div className="cpruling" key={index}><span className="sub">{ruling.date}</span><p>{ruling.text}</p></div>)}
  </div>;
}

export function DeckListPanel({ actions }: { actions: Record<string, Action> }) {
  const store = useApp();
  const { deck } = store;
  if (!deck) return <div className="pbody"><NoDeck actions={actions} compact /></div>;
  const total = deck.cards.filter((card) => card.zone === "main" || card.zone === "commander").reduce((sum, card) => sum + card.quantity, 0);
  return (
    <div className="pbody flush">
      <div className="dlhead">
        <div className="ident">{deck.name}</div>
        <div className="sub">{formatName(deck.format)}, {total} cards</div>
        <DeckProfile deck={deck} />
        <ZoneButtons actions={actions} />
      </div>
      {deck.cards.length === 0 && <p className="note pad">This deck is empty</p>}
      {zoneGroups(deck.cards).filter((group) => store.prefs.deckZoneView === "all" || group.zone === store.prefs.deckZoneView).map((group) => (
        <div key={group.zone}>
          <div className="navgroup">{zoneLabel(group.zone)} <span className="cnt">{group.count}</span></div>
          {group.cards.map((card) => {
            const key = String(card.entry_id);
            const active = store.selection?.view === "deck" && store.selection.key === key;
            return (
              <div key={key} className={active ? "dlrow active" : "dlrow"} onClick={() => store.select({ view: "deck", key, printingId: card.card_id })} {...cardMenu(store, card)}>
                <span className="num">{card.quantity}</span>
                <span className="nl">{card.name}</span>
                <FinishBadge finish={card.finish} promoTypes={card.promo_types} /><UpgradeBadge card={card} />
                {(card.missing ?? 0) > 0 && <span className="badge miss" title={`${card.missing} missing`}>Missing</span>}
                <Quantity value={card.quantity} name={card.name} max={100} onChange={(quantity) => void store.setDeckQuantity(card, quantity)} />
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}

export function ReviewPanel() {
  const store = useApp();
  const { review } = store;
  if (!review) return <div className="pbody"><p className="note">No import yet</p></div>;
  return (
    <div className="pbody flush">
      <div className="revhead">
        <b>{review.title}</b>
        <span className="sub">{review.done ? "Imported" : "Preview"}: {review.report.matchedRows} matched lines ({review.report.importedQuantity} cards), {review.report.unmatched.length} skipped</span>
        <button type="button" className="btn small" onClick={() => store.setReview(null)}>Clear</button>
      </div>
      {review.report.unmatched.length === 0 && <p className="note pad">Every row matched</p>}
      {review.report.unmatched.map((item) => (
        <div className="msg" key={`${item.row}-${item.name}`}>
          <span className="lv w">Skipped</span>
          <span className="rown">Row {item.row}</span>
          <span>{item.name ? <b>{item.name}: </b> : null}{item.reason}</span>
        </div>
      ))}
    </div>
  );
}

export function PanelIcon({ name }: { name: string }) {
  return <Icon name={name} className="nicon" />;
}
