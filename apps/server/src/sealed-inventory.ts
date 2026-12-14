import { randomUUID } from "node:crypto";
import type { FastifyInstance } from "fastify";
import type { DatabaseSync } from "node:sqlite";
import { readCopyKey, type CopyKey } from "./copies.js";
import { access, lowerWishlists } from "./library.js";
import { relinkRemoved } from "./links.js";
import { fixedSealedContents } from "./sealed.js";

type Fetcher = (url: string, init?: RequestInit) => Promise<Response>;
type InventoryRow = {
  id: string; collection_id: string; name: string; sealed_id: string | null;
  quantity: number; packs: number; source_line_id: string | null; revision: number;
};
const record = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object" && !Array.isArray(value);
const integer = (value: unknown, min: number, max: number): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= min && value <= max;
const cleanName = (value: unknown) => typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";

export function initializeSealedInventory(db: DatabaseSync) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS sealed_inventory_items (
      id TEXT PRIMARY KEY,
      collection_id TEXT NOT NULL REFERENCES collections(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      sealed_id TEXT,
      quantity INTEGER NOT NULL CHECK(quantity >= 0),
      packs INTEGER NOT NULL DEFAULT 0 CHECK(packs >= 0),
      source_line_id TEXT UNIQUE REFERENCES purchase_lines(id) ON DELETE CASCADE,
      revision INTEGER NOT NULL DEFAULT 0
    );
    CREATE INDEX IF NOT EXISTS sealed_inventory_collection ON sealed_inventory_items(collection_id);
    CREATE TABLE IF NOT EXISTS sealed_inventory_openings (
      id TEXT PRIMARY KEY,
      item_id TEXT NOT NULL REFERENCES sealed_inventory_items(id) ON DELETE CASCADE,
      count INTEGER NOT NULL CHECK(count > 0),
      cards TEXT NOT NULL,
      packs_kept INTEGER NOT NULL DEFAULT 0,
      collection_id TEXT REFERENCES collections(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
    );
  `);
}

function transaction<T>(db: DatabaseSync, run: () => T): T {
  db.exec("BEGIN");
  try {
    const result = run();
    db.exec("COMMIT");
    return result;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

function canUseCollection(db: DatabaseSync, collectionId: string, userId: number) {
  return !!access(db, "collection", collectionId, userId)
    && db.prepare("SELECT kind FROM collections WHERE id = ?").get(collectionId)?.kind === "collection";
}

function itemFor(db: DatabaseSync, id: string, userId: number): InventoryRow | null {
  const row = db.prepare("SELECT * FROM sealed_inventory_items WHERE id = ?").get(id) as InventoryRow | undefined;
  if (!row || !canUseCollection(db, row.collection_id, userId)) return null;
  if (row.source_line_id && !db.prepare(
    "SELECT 1 FROM purchase_lines l JOIN purchase_entries e ON e.id = l.entry_id WHERE l.id = ? AND e.user_id = ?",
  ).get(row.source_line_id, userId)) return null;
  return row;
}

function present(db: DatabaseSync, row: InventoryRow) {
  const line = row.source_line_id ? db.prepare(
    "SELECT l.*, e.id AS purchase_id FROM purchase_lines l JOIN purchase_entries e ON e.id = l.entry_id WHERE l.id = ?",
  ).get(row.source_line_id) : undefined;
  const quantity = line ? Math.max(0, Number(line.quantity) - Number(line.opened) - Number(line.sold)) : row.quantity;
  const packs = line ? Number(line.packs) : row.packs;
  const packsLeft = line && packs > 0
    ? Math.max(0, Number(line.quantity) * packs - Number(line.packs_opened) - Number(line.sold) * packs) : null;
  const loosePacks = line && packs > 0 ? Math.max(0, Number(line.opened) * packs - Number(line.packs_opened)) : null;
  return {
    id: row.id, collectionId: row.collection_id, name: line ? String(line.name || row.name) : row.name,
    sealedId: line ? (line.sealed_id ? String(line.sealed_id) : null) : row.sealed_id,
    quantity, packs, packsLeft, loosePacks, revision: row.revision, purchaseId: line ? String(line.purchase_id) : null,
    sourceLineId: row.source_line_id,
    openings: db.prepare("SELECT id, count, cards, packs_kept, collection_id, created_at FROM sealed_inventory_openings WHERE item_id = ? ORDER BY created_at DESC")
      .all(row.id).map((opening) => {
        const cards = JSON.parse(String(opening.cards)) as Array<{ key: CopyKey; quantity: number }>;
        return { id: String(opening.id), count: Number(opening.count), cards: cards.map((card) => ({
          ...card, name: String(db.prepare("SELECT name FROM cards WHERE id = ?").get(card.key.cardId)?.name ?? card.key.cardId),
        })), packsKept: Number(opening.packs_kept), collectionId: opening.collection_id, createdAt: String(opening.created_at) };
      }),
  };
}

export function registerSealedInventoryRoutes(app: FastifyInstance, db: DatabaseSync, fetcher: Fetcher = fetch) {
  app.get("/api/sealed-inventory", async (request) => {
    const userId = request.user!.id;
    return (db.prepare("SELECT * FROM sealed_inventory_items ORDER BY name COLLATE NOCASE, id").all() as InventoryRow[])
      .filter((row) => !!itemFor(db, row.id, userId)).map((row) => present(db, row));
  });

  app.get<{ Querystring: { q?: string } }>("/api/sealed-inventory/catalog", async (request, reply) => {
    const term = request.query.q;
    if (typeof term !== "string" || term.trim().length < 2 || term.length > 100) return reply.code(400).send({ error: "Enter at least two characters" });
    const like = `%${term.trim().replace(/[\\%_]/g, "\\$&")}%`;
    return db.prepare("SELECT id, name, set_code, product FROM sealed_products WHERE name LIKE ? ESCAPE '\\' ORDER BY name LIMIT 30").all(like);
  });

  app.get("/api/sealed-inventory/purchase-lines", async (request) => db.prepare(`
    SELECT l.id, l.entry_id, l.product, l.name, l.set_code, l.quantity, l.opened, l.sold, l.packs, l.packs_opened, e.date
    FROM purchase_lines l JOIN purchase_entries e ON e.id = l.entry_id
    WHERE e.user_id = ? AND e.kind = 'purchase' AND l.product != 'single'
      AND NOT EXISTS (SELECT 1 FROM sealed_inventory_items i WHERE i.source_line_id = l.id)
    ORDER BY e.date DESC, l.position
  `).all(request.user!.id).map((line) => ({
    id: String(line.id), entryId: String(line.entry_id), date: String(line.date),
    label: `${String(line.name || line.product).replace(/_/g, " ")}${line.set_code ? ` (${String(line.set_code).toUpperCase()})` : ""}`,
    sealed: Math.max(0, Number(line.quantity) - Number(line.opened) - Number(line.sold)),
    packsLeft: Number(line.packs) ? Math.max(0, Number(line.quantity) * Number(line.packs) - Number(line.packs_opened) - Number(line.sold) * Number(line.packs)) : null,
  })));

  app.post<{ Body: unknown }>("/api/sealed-inventory", async (request, reply) => {
    const body = request.body;
    const userId = request.user!.id;
    if (!record(body) || typeof body.collectionId !== "string" || !canUseCollection(db, body.collectionId, userId)) {
      return reply.code(400).send({ error: "Choose an accessible collection" });
    }
    const source = typeof body.sourceLineId === "string" && body.sourceLineId ? body.sourceLineId : null;
    let name = cleanName(body.name);
    let sealedId: string | null = typeof body.sealedId === "string" && body.sealedId ? body.sealedId : null;
    let quantity = body.quantity;
    let packs = body.packs;
    if (source) {
      const owner = access(db, "collection", body.collectionId, userId);
      const line = db.prepare(
        "SELECT l.* FROM purchase_lines l JOIN purchase_entries e ON e.id = l.entry_id WHERE l.id = ? AND e.user_id = ? AND e.kind = 'purchase' AND l.product != 'single'",
      ).get(source, userId);
      if (!line || owner?.role !== "owner") return reply.code(400).send({ error: "Choose your own purchase line and collection" });
      if (db.prepare("SELECT 1 FROM sealed_inventory_items WHERE source_line_id = ?").get(source)) {
        return reply.code(409).send({ error: "That purchase line is already in sealed inventory" });
      }
      name = String(line.name || line.product).replace(/_/g, " ");
      sealedId = line.sealed_id ? String(line.sealed_id) : null;
      quantity = 0;
      packs = 0;
    }
    if (!name || name.length > 200 || !integer(quantity, source ? 0 : 1, 10000) || !integer(packs, 0, 10000)) {
      return reply.code(400).send({ error: "Enter a product name, quantity, and valid pack count" });
    }
    if (sealedId && !db.prepare("SELECT 1 FROM sealed_products WHERE id = ?").get(sealedId)) {
      return reply.code(400).send({ error: "The selected catalog product is unavailable" });
    }
    const id = randomUUID();
    db.prepare("INSERT INTO sealed_inventory_items (id, collection_id, name, sealed_id, quantity, packs, source_line_id) VALUES (?, ?, ?, ?, ?, ?, ?)")
      .run(id, body.collectionId, name, sealedId, quantity, packs, source);
    return reply.code(201).send(present(db, itemFor(db, id, userId)!));
  });

  app.get<{ Params: { id: string } }>("/api/sealed-inventory/:id/contents", async (request, reply) => {
    const row = itemFor(db, request.params.id, request.user!.id);
    if (!row) return reply.code(404).send({ error: "Sealed product not found" });
    const sealedId = row.source_line_id
      ? db.prepare("SELECT sealed_id FROM purchase_lines WHERE id = ?").get(row.source_line_id)?.sealed_id : row.sealed_id;
    if (typeof sealedId !== "string" || !sealedId) return reply.code(400).send({ error: "This product has no catalog match" });
    try {
      const contents = await fixedSealedContents(db, sealedId, fetcher);
      if (!contents) return reply.code(404).send({ error: "The catalog product is unavailable" });
      return contents;
    } catch (error) {
      return reply.code(502).send({ error: error instanceof Error ? error.message : "Could not load product contents" });
    }
  });

  app.patch<{ Params: { id: string }; Body: unknown }>("/api/sealed-inventory/:id", async (request, reply) => {
    const row = itemFor(db, request.params.id, request.user!.id);
    if (!row) return reply.code(404).send({ error: "Sealed product not found" });
    if (row.source_line_id) return reply.code(400).send({ error: "Edit this product in its linked purchase" });
    const body = request.body;
    if (!record(body) || !cleanName(body.name) || cleanName(body.name).length > 200
      || !integer(body.quantity, 0, 10000) || !integer(body.packs, 0, 10000) || !integer(body.revision, 0, Number.MAX_SAFE_INTEGER)) {
      return reply.code(400).send({ error: "Enter a product name, quantity, and valid pack count" });
    }
    const changed = db.prepare("UPDATE sealed_inventory_items SET name = ?, quantity = ?, packs = ?, revision = revision + 1 WHERE id = ? AND revision = ?")
      .run(cleanName(body.name), body.quantity, body.packs, row.id, body.revision);
    if (!changed.changes) return reply.code(409).send({ error: "The product changed. Reload and try again." });
    return present(db, itemFor(db, row.id, request.user!.id)!);
  });

  app.delete<{ Params: { id: string } }>("/api/sealed-inventory/:id", async (request, reply) => {
    const row = itemFor(db, request.params.id, request.user!.id);
    if (!row) return reply.code(404).send({ error: "Sealed product not found" });
    db.prepare("DELETE FROM sealed_inventory_items WHERE id = ?").run(row.id);
    return { removed: true };
  });

  app.post<{ Params: { id: string }; Body: unknown }>("/api/sealed-inventory/:id/split", async (request, reply) => {
    const row = itemFor(db, request.params.id, request.user!.id);
    if (!row) return reply.code(404).send({ error: "Sealed product not found" });
    if (!row.source_line_id) return reply.code(400).send({ error: "Use Open to separate packs from an independent product" });
    const body = request.body;
    if (!record(body) || !integer(body.count, 1, 10000) || !integer(body.revision, 0, Number.MAX_SAFE_INTEGER)) {
      return reply.code(400).send({ error: "Choose how many sealed products to separate" });
    }
    const count = body.count;
    const revision = body.revision;
    try {
      const separated = transaction(db, () => {
        const line = db.prepare("SELECT * FROM purchase_lines WHERE id = ?").get(row.source_line_id!);
        if (!line || Number(line.packs) <= 0) throw new Error("This purchase product has no pack count");
        const sealed = Number(line.quantity) - Number(line.opened) - Number(line.sold);
        if (count > sealed) throw new Error(`Only ${Math.max(0, sealed)} products remain sealed`);
        const change = db.prepare("UPDATE sealed_inventory_items SET revision = revision + 1 WHERE id = ? AND revision = ?").run(row.id, revision);
        if (!change.changes) throw new Error("The product changed. Reload and try again.");
        const units = Number(line.opened) + count;
        db.prepare("UPDATE purchase_lines SET separated_units = ?, opened = ? WHERE id = ?").run(units, units, row.source_line_id!);
        return count * Number(line.packs);
      });
      return { packsKept: separated };
    } catch (error) {
      return reply.code(409).send({ error: error instanceof Error ? error.message : "Could not separate packs" });
    }
  });

  app.post<{ Params: { id: string }; Body: unknown }>("/api/sealed-inventory/:id/open", async (request, reply) => {
    const row = itemFor(db, request.params.id, request.user!.id);
    if (!row) return reply.code(404).send({ error: "Sealed product not found" });
    if (row.source_line_id) return reply.code(400).send({ error: "Open this product from its linked purchase" });
    const body = request.body;
    if (!record(body) || !integer(body.count, 1, 10000) || !integer(body.revision, 0, Number.MAX_SAFE_INTEGER)
      || !Array.isArray(body.cards) || body.cards.length > 1000 || typeof body.keepPacks !== "boolean"
      || typeof body.collectionId !== "string" || !canUseCollection(db, body.collectionId, request.user!.id)) {
      return reply.code(400).send({ error: "Send the opening count, revision, confirmed cards and pack choice" });
    }
    if (body.keepPacks && !row.packs) return reply.code(400).send({ error: "This product does not have a pack count" });
    const count = body.count;
    const revision = body.revision;
    const collectionId = body.collectionId;
    const changes: Array<{ key: CopyKey; quantity: number }> = [];
    for (const raw of body.cards) {
      if (!record(raw)) return reply.code(400).send({ error: "Invalid confirmed card" });
      const key = readCopyKey(raw);
      if (!key || key.proxy || !integer(raw.quantity, 1, 10000) || !db.prepare("SELECT 1 FROM cards WHERE id = ?").get(key.cardId)) {
        return reply.code(400).send({ error: "Choose a valid card, finish, language and quantity" });
      }
      const old = changes.find((item) => JSON.stringify(item.key) === JSON.stringify(key));
      if (old) old.quantity += raw.quantity;
      else changes.push({ key, quantity: raw.quantity });
    }
    const kept = body.keepPacks ? count * row.packs : 0;
    if (kept > 10000 || changes.some((item) => item.quantity > 10000)) return reply.code(400).send({ error: "The opening exceeds the quantity limit" });
    try {
      const result = transaction(db, () => {
        if (!canUseCollection(db, row.collection_id, request.user!.id) || !canUseCollection(db, collectionId, request.user!.id)) throw new Error("Collection access changed");
        const updated = db.prepare("UPDATE sealed_inventory_items SET quantity = quantity - ?, revision = revision + 1 WHERE id = ? AND quantity >= ? AND revision = ?")
          .run(count, row.id, count, revision);
        if (!updated.changes) throw new Error("The product changed or does not have enough sealed items. Reload and try again.");
        const upsert = db.prepare(`INSERT INTO collection_cards (collection_id, card_id, foil, condition, language, proxy, quantity, added_at)
          VALUES (?, ?, ?, ?, ?, 0, ?, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
          ON CONFLICT(collection_id, card_id, foil, condition, language, proxy) DO UPDATE SET quantity = quantity + excluded.quantity`);
        for (const { key, quantity } of changes) {
          const existing = db.prepare("SELECT quantity FROM collection_cards WHERE collection_id = ? AND card_id = ? AND foil = ? AND condition = ? AND language = ? AND proxy = 0")
            .get(collectionId, key.cardId, key.foil, key.condition, key.language);
          if (Number(existing?.quantity ?? 0) + quantity > 10000) throw new Error("Adding these cards exceeds the collection quantity limit");
          upsert.run(collectionId, key.cardId, key.foil, key.condition, key.language, quantity);
          relinkRemoved(db, collectionId, key);
        }
        const wishlist = lowerWishlists(db, request.user!.id, changes.map(({ key, quantity }) => ({ cardId: key.cardId, quantity, proxy: false })));
        if (kept) db.prepare("INSERT INTO sealed_inventory_items (id, collection_id, name, quantity, packs) VALUES (?, ?, ?, ?, 0)")
          .run(randomUUID(), row.collection_id, `${row.name} - sealed pack`.slice(0, 200), kept);
        const openingId = randomUUID();
        db.prepare("INSERT INTO sealed_inventory_openings (id, item_id, count, cards, packs_kept, collection_id) VALUES (?, ?, ?, ?, ?, ?)")
          .run(openingId, row.id, count, JSON.stringify(changes), kept, collectionId);
        db.prepare("UPDATE collections SET updated_at = strftime('%Y-%m-%d %H:%M:%f', 'now') WHERE id = ?").run(collectionId);
        return { openingId, packsKept: kept, cards: changes.reduce((sum, item) => sum + item.quantity, 0), wishlist: [...wishlist], wishAsk: wishlist.ask };
      });
      return reply.code(201).send(result);
    } catch (error) {
      return reply.code(409).send({ error: error instanceof Error ? error.message : "Could not open product" });
    }
  });
}

export function sealedInventoryBackup(db: DatabaseSync, userId: number) {
  return db.prepare(`SELECT i.* FROM sealed_inventory_items i JOIN collections c ON c.id = i.collection_id
    WHERE c.owner_id = ? ORDER BY i.id`).all(userId).map((item) => ({
    ...item, openings: db.prepare("SELECT * FROM sealed_inventory_openings WHERE item_id = ? ORDER BY created_at, id").all(String(item.id)),
  }));
}

export function restoreSealedInventory(db: DatabaseSync, userId: number, raw: unknown, collectionOf: (id: string) => string | null) {
  if (raw === undefined) return;
  if (!Array.isArray(raw) || raw.length > 100000) throw new Error("Backup sealed inventory is invalid");
  for (const item of raw) {
    if (!record(item) || typeof item.id !== "string" || typeof item.collection_id !== "string" || !cleanName(item.name)
      || cleanName(item.name).length > 200 || !integer(item.quantity, 0, 10000) || !integer(item.packs, 0, 10000)
      || !integer(item.revision, 0, Number.MAX_SAFE_INTEGER) || !(item.sealed_id === null || typeof item.sealed_id === "string")
      || !(item.source_line_id === null || typeof item.source_line_id === "string") || !Array.isArray(item.openings) || item.openings.length > 10000) {
      throw new Error("Backup sealed inventory is invalid");
    }
    const collection = collectionOf(item.collection_id);
    if (!collection) throw new Error("Backup sealed inventory refers to a missing collection");
    if (item.source_line_id && !db.prepare("SELECT 1 FROM purchase_lines l JOIN purchase_entries e ON e.id = l.entry_id WHERE l.id = ? AND e.user_id = ?").get(item.source_line_id, userId)) {
      throw new Error("Backup sealed inventory refers to a missing purchase line");
    }
    const id = randomUUID();
    db.prepare("INSERT INTO sealed_inventory_items (id, collection_id, name, sealed_id, quantity, packs, source_line_id, revision) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
      .run(id, collection, cleanName(item.name), item.sealed_id, item.quantity, item.packs, item.source_line_id, item.revision);
    for (const opening of item.openings) {
      if (!record(opening) || !integer(opening.count, 1, 10000) || !integer(opening.packs_kept, 0, 10000)
        || typeof opening.cards !== "string" || opening.cards.length > 300000 || typeof opening.created_at !== "string" || !Number.isFinite(Date.parse(opening.created_at))) {
        throw new Error("Backup sealed opening is invalid");
      }
      let cards: unknown;
      try { cards = JSON.parse(opening.cards) as unknown; } catch { throw new Error("Backup sealed opening is invalid"); }
      if (!Array.isArray(cards) || cards.length > 1000 || cards.some((card) =>
        !record(card) || !record(card.key) || !readCopyKey(card.key) || !integer(card.quantity, 1, 10000))) {
        throw new Error("Backup sealed opening is invalid");
      }
      const destination = typeof opening.collection_id === "string" ? collectionOf(opening.collection_id) : null;
      db.prepare("INSERT INTO sealed_inventory_openings (id, item_id, count, cards, packs_kept, collection_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
        .run(randomUUID(), id, opening.count, opening.cards, opening.packs_kept, destination, opening.created_at);
    }
  }
}
