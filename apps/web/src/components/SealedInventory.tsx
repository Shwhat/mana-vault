import { useCallback, useEffect, useState } from "react";
import { request } from "../api";
import { finishCode } from "../scan-state";
import { type Store, useApp } from "../store";
import { FINISHES, type FinishCode } from "../types";
import type { Entry } from "../purchase-state";
import { choices, Picker } from "./Picker";
import { confirmDialog, customDialog } from "./Dialog";
import { openDialog, SingleFinder } from "./PurchaseDialogs";
import { askWishlists, type WishAsk } from "./WishlistAsk";

type Pull = { cardId: string; name: string; setCode: string; number: string; foil: FinishCode; condition: string; language: string; quantity: number };
type Item = {
  id: string; collectionId: string; name: string; sealedId: string | null; quantity: number; packs: number; packsLeft: number | null; loosePacks: number | null;
  revision: number; purchaseId: string | null; sourceLineId: string | null;
  openings: Array<{ id: string; count: number; packsKept: number; createdAt: string; cards: Array<{ key: { cardId: string }; name: string; quantity: number }> }>;
};
type CatalogItem = { id: string; name: string; set_code: string; product: string };
type PurchaseLine = { id: string; date: string; label: string; sealed: number; packsLeft: number | null };
type FixedContents = {
  cards: Array<{ key: { cardId: string; foil: FinishCode; condition: string; language: string }; quantity: number; name: string; setCode: string; number: string }>;
  missing: string[]; notices: string[];
};
const quantity = (text: string, min: number) => {
  const parsed = Number(text);
  return text.trim() && Number.isSafeInteger(parsed) && parsed >= min && parsed <= 10000 ? parsed : null;
};

function ProductEditor({ collectionId, item, close, changed }: { collectionId: string; item?: Item; close: () => void; changed: () => void }) {
  const [name, setName] = useState(item?.name ?? "");
  const [count, setCount] = useState(String(item?.quantity ?? 1));
  const [packs, setPacks] = useState(String(item?.packs ?? 0));
  const [sealedId, setSealedId] = useState(item?.sealedId ?? "");
  const [matches, setMatches] = useState<CatalogItem[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const find = async () => {
    setError("");
    try { setMatches(await request<CatalogItem[]>(`/api/sealed-inventory/catalog?q=${encodeURIComponent(name)}`)); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Could not search products."); }
  };
  const save = async () => {
    if (busy) return;
    setError("");
    const number = quantity(count, item ? 0 : 1);
    const packCount = quantity(packs, 0);
    if (!name.trim() || number === null || packCount === null) return setError("Enter a product name and valid counts.");
    setBusy(true);
    try {
      await request(item ? `/api/sealed-inventory/${encodeURIComponent(item.id)}` : "/api/sealed-inventory", {
        method: item ? "PATCH" : "POST",
        body: JSON.stringify(item ? { name, quantity: number, packs: packCount, revision: item.revision }
          : { collectionId, name, quantity: number, packs: packCount, sealedId: sealedId || null }),
      });
      close();
      changed();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save product.");
    } finally { setBusy(false); }
  };
  return (
    <div className="purchaseedit">
      {error && <p className="note err" role="alert">{error}</p>}
      <div className="prow"><label htmlFor="sealed-name">Product name</label><input id="sealed-name" className="input" value={name} onChange={(event) => { setName(event.target.value); if (!item) setSealedId(""); }} maxLength={200} /></div>
      {!item && <><div className="btnrow"><button type="button" className="btn small" disabled={name.trim().length < 2 || busy} onClick={() => void find()}>Find catalog product</button>
        {sealedId && <span className="sub">Catalog product selected</span>}</div>
        {matches.map((match) => <div key={match.id}><button type="button" className="lnk" onClick={() => { setName(match.name); setSealedId(match.id); setMatches([]); }}>{match.name} ({match.set_code.toUpperCase()})</button></div>)}
        <p className="note">Catalog matching is optional. Accessories and other products can be entered by name.</p></>}
      <div className="prow"><label htmlFor="sealed-count">Sealed quantity</label><input id="sealed-count" className="num" type="number" min={item ? 0 : 1} max={10000} value={count} onChange={(event) => setCount(event.target.value)} /></div>
      <div className="prow"><label htmlFor="sealed-packs">Packs per product</label><input id="sealed-packs" className="num" type="number" min={0} max={10000} value={packs} onChange={(event) => setPacks(event.target.value)} /></div>
      <p className="note">Enter zero for individual packs, decks or accessories. Pack contents are never guessed.</p>
      <div className="btnrow end"><button type="button" className="btn primary" disabled={busy} onClick={() => void save()}>Save product</button></div>
    </div>
  );
}

function LinkPurchase({ collectionId, close, changed }: { collectionId: string; close: () => void; changed: () => void }) {
  const [lines, setLines] = useState<PurchaseLine[] | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    void request<PurchaseLine[]>("/api/sealed-inventory/purchase-lines").then((value) => { if (active) setLines(value); })
      .catch((reason: unknown) => { if (active) setError(reason instanceof Error ? reason.message : "Could not load purchase lines."); });
    return () => { active = false; };
  }, []);
  const link = async (id: string) => {
    if (busy) return;
    setBusy(true);
    try {
      await request("/api/sealed-inventory", { method: "POST", body: JSON.stringify({ collectionId, sourceLineId: id }) });
      close();
      changed();
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not link purchase."); }
    finally { setBusy(false); }
  };
  return <div className="purchaseedit">
    {error && <p className="note err" role="alert">{error}</p>}
    <p className="note">The purchase remains the source of quantities. Linking does not create another purchase or duplicate products.</p>
    {lines?.length === 0 && <p className="note">No unlinked product lines found.</p>}
    {lines?.map((line) => <div className="prow" key={line.id}><span>{line.label} ({line.date}), {line.sealed} sealed{line.packsLeft !== null ? `, ${line.packsLeft} packs left` : ""}</span>
      <button type="button" className="btn small" disabled={busy} onClick={() => void link(line.id)}>Link</button></div>)}
    {!lines && !error && <p className="note">Loading purchase lines</p>}
  </div>;
}

function OpenProduct({ item, close, changed }: { item: Item; close: () => void; changed: () => void }) {
  const store = useApp();
  const [count, setCount] = useState("1");
  const [collectionId, setCollectionId] = useState(item.collectionId);
  const [keepPacks, setKeepPacks] = useState(false);
  const [pulls, setPulls] = useState<Pull[]>([]);
  const [finding, setFinding] = useState(false);
  const [messages, setMessages] = useState<string[]>([]);
  const [previewed, setPreviewed] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const collections = (store.collections ?? []).filter((entry) => entry.kind === "collection");
  const preview = async () => {
    const howMany = quantity(count, 1);
    if (howMany === null || howMany > item.quantity) return setError("Choose a valid number of sealed products.");
    setBusy(true);
    setError("");
    try {
      const contents = await request<FixedContents>(`/api/sealed-inventory/${encodeURIComponent(item.id)}/contents`);
      setPulls((current) => [...current, ...contents.cards.map((card) => ({
        ...card.key, name: card.name, setCode: card.setCode, number: card.number, quantity: card.quantity * howMany,
      }))]);
      setMessages([...contents.notices, ...contents.missing]);
      setPreviewed(true);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not preview contents."); }
    finally { setBusy(false); }
  };
  const save = async () => {
    const howMany = quantity(count, 1);
    if (busy) return;
    if (!howMany || howMany > item.quantity || !collectionId || pulls.some((pull) => !Number.isSafeInteger(pull.quantity) || pull.quantity < 1 || pull.quantity > 10000)) {
      return setError("Choose a valid opening count, destination and card quantities.");
    }
    setError("");
    setBusy(true);
    try {
      const result = await request<{ cards: number; packsKept: number; wishAsk?: WishAsk[] }>(`/api/sealed-inventory/${encodeURIComponent(item.id)}/open`, {
        method: "POST", body: JSON.stringify({ count: howMany, revision: item.revision, collectionId, keepPacks,
          cards: pulls.map(({ cardId, foil, condition, language, quantity: amount }) => ({ cardId, foil, condition, language, quantity: amount })) }),
      });
      close();
      changed();
      askWishlists(result.wishAsk);
      store.flash(`Opened ${howMany} product${howMany === 1 ? "" : "s"}; added ${result.cards} cards${result.packsKept ? ` and kept ${result.packsKept} sealed packs` : ""}.`);
      try { await store.refreshAfterChange(); } catch (reason) { store.fail(reason, "The opening was saved, but collections could not be refreshed."); }
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not open product."); }
    finally { setBusy(false); }
  };
  return <div className="purchaseedit">
    {error && <p className="note err" role="alert">{error}</p>}
    <div className="prow"><label htmlFor="sealed-open-count">Products to open</label><input id="sealed-open-count" type="number" className="num" min={1} max={item.quantity} disabled={previewed} value={count} onChange={(event) => setCount(event.target.value)} /><span className="sub">of {item.quantity} sealed</span></div>
    <div className="prow"><label>Cards go to</label><Picker label="Cards go to collection" value={collectionId} options={collections.map((entry) => ({ value: entry.id, label: entry.name }))} onChange={setCollectionId} /></div>
    {item.packs > 0 && <label className="ck"><input type="checkbox" checked={keepPacks} onChange={(event) => setKeepPacks(event.target.checked)} /> Keep the {item.packs} packs per product sealed</label>}
    {keepPacks && <p className="note">Only add cards outside those sealed packs. Open the packs separately to record their pulls.</p>}
    <p className="note">Only the confirmed cards below are added. Random pulls must be entered or copied from the scanned list.</p>
    <div className="btnrow">
      {item.sealedId && <button type="button" className="btn small" disabled={busy || previewed} onClick={() => void preview()}>{previewed ? "Fixed contents added" : "Add fixed contents preview"}</button>}
      <button type="button" className="btn small" onClick={() => setFinding(!finding)}>Find cards...</button>
      <button type="button" className="btn small" disabled={!store.scanItems.length} onClick={() => {
        const scanned = store.scanItems.filter((scan) => !scan.proxy).map((scan) => ({
          cardId: scan.card.id, name: scan.card.name, setCode: scan.card.set_code, number: scan.card.collector_number,
          foil: finishCode(scan), condition: scan.condition ?? "NM", language: scan.language ?? "en", quantity: scan.quantity,
        }));
        setPulls((current) => [...current, ...scanned]);
        setMessages(["The scanned list was copied, not cleared. Proxy scans are not included."]);
      }}>Copy scanned list</button>
    </div>
    {finding && <SingleFinder onClose={() => setFinding(false)} onAdd={(card, foil) => setPulls((current) => [...current, {
      cardId: card.id, name: card.name, setCode: card.set_code, number: card.collector_number, foil, condition: "NM", language: card.lang ?? "en", quantity: 1,
    }])} />}
    {messages.map((message, index) => <p className="note" key={`${index}-${message}`}>{message}</p>)}
    {pulls.map((pull, index) => <div className="prow" key={index}>
      <span className="grow">{pull.name} ({pull.setCode.toUpperCase()} {pull.number})</span>
      <Picker label={`Finish for ${pull.name}`} value={String(pull.foil)} options={choices(FINISHES.map(([value, label]) => [String(value), label]))}
        onChange={(value) => setPulls((current) => current.map((entry, at) => at === index ? { ...entry, foil: Number(value) as FinishCode } : entry))} />
      <input type="number" className="num" aria-label={`Quantity of ${pull.name}`} min={1} max={10000} value={pull.quantity}
        onChange={(event) => setPulls((current) => current.map((entry, at) => at === index ? { ...entry, quantity: Number(event.target.value) } : entry))} />
      <button type="button" className="btn small" aria-label={`Remove ${pull.name}`} onClick={() => setPulls((current) => current.filter((_, at) => at !== index))}>Remove</button>
    </div>)}
    <div className="btnrow end"><button type="button" className="btn primary" disabled={busy || !collectionId} onClick={() => void save()}>Confirm opening</button></div>
  </div>;
}

function SplitPurchase({ item, close, changed }: { item: Item; close: () => void; changed: () => void }) {
  const [count, setCount] = useState("1");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const split = async () => {
    const howMany = quantity(count, 1);
    if (!howMany || howMany > item.quantity) return setError("Choose a valid number of sealed products.");
    setBusy(true);
    setError("");
    try {
      await request(`/api/sealed-inventory/${encodeURIComponent(item.id)}/split`, {
        method: "POST", body: JSON.stringify({ count: howMany, revision: item.revision }),
      });
      close();
      changed();
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not separate packs."); }
    finally { setBusy(false); }
  };
  return <div className="purchaseedit">
    {error && <p className="note err" role="alert">{error}</p>}
    <p>Separate the product into sealed packs without opening the packs. The purchase quantities update automatically.</p>
    <div className="prow"><label htmlFor="split-count">Products to separate</label><input id="split-count" type="number" className="num" min={1} max={item.quantity} value={count} onChange={(event) => setCount(event.target.value)} />
      <span className="sub">{item.packs} packs each</span></div>
    <div className="btnrow end"><button type="button" className="btn primary" disabled={busy} onClick={() => void split()}>Keep packs sealed</button></div>
  </div>;
}

export function SealedInventory({ collectionId }: { collectionId: string }) {
  const store = useApp();
  const [items, setItems] = useState<Item[] | null>(null);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    try { setItems(await request<Item[]>("/api/sealed-inventory")); setError(""); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Could not load sealed inventory."); }
  }, []);
  useEffect(() => { void load(); }, [load, collectionId]);
  const changed = () => { void load(); };
  const openPurchase = async (item: Item) => {
    try {
      const entry = await request<Entry>(`/api/purchases/${encodeURIComponent(item.purchaseId!)}`);
      const line = entry.lines.find((candidate) => candidate.id === item.sourceLineId);
      if (!line) throw new Error("The purchase line is no longer available.");
      openDialog(store, entry, line, changed);
    } catch (reason) { store.fail(reason, "Could not open purchase."); }
  };
  const remove = async (item: Item) => {
    const message = item.purchaseId ? "Remove this link? The purchase and its quantities are unchanged."
      : "Remove this product and its opening history? Cards already added to collections will remain.";
    if (!await confirmDialog("Remove sealed product", message, "Remove")) return;
    try { await request(`/api/sealed-inventory/${encodeURIComponent(item.id)}`, { method: "DELETE" }); changed(); }
    catch (reason) { store.fail(reason, "Could not remove sealed product."); }
  };
  const shown = items?.filter((item) => item.collectionId === collectionId);
  const owner = store.collections?.find((collection) => collection.id === collectionId)?.role === "owner";
  return <div className="list purchasewrap">
    <div className="btnrow">
      <button type="button" className="btn primary" onClick={() => customDialog("Add sealed product", (close) => <ProductEditor collectionId={collectionId} close={close} changed={changed} />, 620, "Cancel")}>Add product...</button>
      {owner && <button type="button" className="btn" onClick={() => customDialog("Link purchase product", (close) => <LinkPurchase collectionId={collectionId} close={close} changed={changed} />, 620, "Cancel")}>Link purchase...</button>}
    </div>
    <p className="note">Track unopened products in this collection. Opening adds only confirmed cards; linked purchases keep their own quantities.</p>
    {error && <p className="note err" role="alert">{error}</p>}
    {!items && !error && <p className="note">Loading sealed inventory</p>}
    {shown?.length === 0 && <p className="note">No sealed products in this collection.</p>}
    {shown?.map((item) => <div className="pgrp" key={item.id}>
      <div className="prow"><b className="grow">{item.name}</b><span>{item.quantity} sealed{item.packsLeft !== null ? `, ${item.packsLeft} packs left (${item.loosePacks ?? 0} loose)` : ""}</span>
        {item.purchaseId && <span className="badge">Purchase linked</span>}</div>
      <div className="btnrow">
        <button type="button" className="btn small" disabled={!item.quantity && !(item.packsLeft && item.packsLeft > 0)}
          onClick={() => item.purchaseId ? void openPurchase(item) : customDialog(`Open ${item.name}`, (close) => <OpenProduct item={item} close={close} changed={changed} />, 760, "Cancel")}>Open...</button>
        {item.purchaseId && item.packs > 0 && item.quantity > 0 && <button type="button" className="btn small"
          onClick={() => customDialog(`Separate ${item.name}`, (close) => <SplitPurchase item={item} close={close} changed={changed} />, 520, "Cancel")}>Keep packs sealed...</button>}
        {!item.purchaseId && <button type="button" className="btn small" onClick={() => customDialog("Edit sealed product", (close) => <ProductEditor collectionId={collectionId} item={item} close={close} changed={changed} />, 620, "Cancel")}>Edit...</button>}
        <button type="button" className="btn small" onClick={() => void remove(item)}>{item.purchaseId ? "Unlink..." : "Remove..."}</button>
      </div>
      {item.openings.length > 0 && <details><summary>Opening history ({item.openings.length})</summary>
        {item.openings.map((opening) => <div key={opening.id}><p className="note">{opening.createdAt.slice(0, 10)}: opened {opening.count}, recorded {opening.cards.reduce((sum, card) => sum + card.quantity, 0)} cards{opening.packsKept ? `, kept ${opening.packsKept} packs sealed` : ""}.</p>
          <ul>{opening.cards.map((card, index) => <li key={`${card.key.cardId}-${index}`}>{card.quantity} {card.name}</li>)}</ul></div>)}</details>}
    </div>)}
  </div>;
}
