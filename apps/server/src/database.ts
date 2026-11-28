import { mkdirSync } from "node:fs";
import { initializeMtgjson } from "./mtgjson.js";
import { dirname } from "node:path";
import { randomUUID } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { initializeAuthTables } from "./auth.js";

export interface CardRow {
  id: string;
  oracle_id: string;
  name: string;
  mana_cost: string | null;
  mana_value: number | null;
  type_line: string;
  oracle_text: string | null;
  colors: string;
  color_identity: string;
  legalities: string;
  set_code: string;
  set_name: string;
  collector_number: string;
  rarity: string;
  image_url: string | null;
  released_at: string | null;
  artist: string | null;
}

export function openDatabase(path = process.env.DATABASE_PATH ?? "data/mana-vault.sqlite"): DatabaseSync {
  mkdirSync(dirname(path), { recursive: true });
  const database = new DatabaseSync(path);
  initializeDatabase(database);
  return database;
}

export function initializeDatabase(database: DatabaseSync): void {
  database.exec(`
    PRAGMA foreign_keys = ON;
    PRAGMA busy_timeout = 10000;
    CREATE TABLE IF NOT EXISTS cards (
      id TEXT PRIMARY KEY,
      oracle_id TEXT NOT NULL,
      name TEXT NOT NULL,
      mana_cost TEXT,
      mana_value REAL,
      type_line TEXT NOT NULL,
      oracle_text TEXT,
      colors TEXT NOT NULL DEFAULT '',
      color_identity TEXT NOT NULL DEFAULT '',
      legalities TEXT NOT NULL DEFAULT '{}',
      set_code TEXT NOT NULL,
      set_name TEXT NOT NULL,
      collector_number TEXT NOT NULL,
      rarity TEXT NOT NULL,
      image_url TEXT,
      released_at TEXT,
      artist TEXT
    );
    CREATE INDEX IF NOT EXISTS cards_name_idx ON cards(name);
    CREATE INDEX IF NOT EXISTS cards_set_code_idx ON cards(set_code);
    CREATE TABLE IF NOT EXISTS decks (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      format TEXT NOT NULL,
      mode TEXT NOT NULL CHECK(mode IN ('normal', 'theme')),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS deck_cards (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      deck_id TEXT NOT NULL REFERENCES decks(id) ON DELETE CASCADE,
      oracle_id TEXT NOT NULL,
      printing_id TEXT REFERENCES cards(id),
      quantity INTEGER NOT NULL CHECK(quantity > 0),
      zone TEXT NOT NULL CHECK(zone IN ('main', 'sideboard', 'commander'))
    );
  `);
  const columns = new Set(
    (database.prepare("PRAGMA table_info(cards)").all() as Array<{ name: string }>).map((column) => column.name),
  );
  if (!columns.has("mana_value")) database.exec("ALTER TABLE cards ADD COLUMN mana_value REAL");
  if (!columns.has("color_identity")) database.exec("ALTER TABLE cards ADD COLUMN color_identity TEXT NOT NULL DEFAULT ''");
  if (!columns.has("legalities")) database.exec("ALTER TABLE cards ADD COLUMN legalities TEXT NOT NULL DEFAULT '{}'");
  if (!columns.has("artist")) database.exec("ALTER TABLE cards ADD COLUMN artist TEXT");
  const deckCardColumns = new Set(
    (database.prepare("PRAGMA table_info(deck_cards)").all() as Array<{ name: string }>).map((column) => column.name),
  );
  if (!deckCardColumns.has("id")) {
    database.exec(`
      CREATE TABLE deck_cards_v2 (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        deck_id TEXT NOT NULL REFERENCES decks(id) ON DELETE CASCADE,
        oracle_id TEXT NOT NULL,
        printing_id TEXT REFERENCES cards(id),
        quantity INTEGER NOT NULL CHECK(quantity > 0),
        zone TEXT NOT NULL CHECK(zone IN ('main', 'sideboard', 'commander'))
      );
      INSERT INTO deck_cards_v2 (deck_id, oracle_id, printing_id, quantity, zone)
        SELECT deck_id, oracle_id, printing_id, quantity, zone FROM deck_cards;
      DROP TABLE deck_cards;
      ALTER TABLE deck_cards_v2 RENAME TO deck_cards;
    `);
  }
  database.exec(`
    CREATE UNIQUE INDEX IF NOT EXISTS deck_cards_normal_unique
      ON deck_cards(deck_id, oracle_id, zone) WHERE printing_id IS NULL;
  `);
  database.exec(`
    CREATE TABLE IF NOT EXISTS catalog_metadata (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);
  initializeAuthTables(database);
  initializeLibrary(database);
  // MTGJSON data (0.21.0): store prices, card details, boosters
  initializeMtgjson(database);
}

/** Collections, set data, ownership and sharing (0.2.0). Also moves pre-0.2.0 data into the new tables. */
function initializeLibrary(database: DatabaseSync): void {
  const cardColumns = new Set(
    (database.prepare("PRAGMA table_info(cards)").all() as Array<{ name: string }>).map((column) => column.name),
  );
  if (!cardColumns.has("finishes")) database.exec("ALTER TABLE cards ADD COLUMN finishes TEXT NOT NULL DEFAULT ''");
  if (!cardColumns.has("promo")) database.exec("ALTER TABLE cards ADD COLUMN promo INTEGER NOT NULL DEFAULT 0");
  if (!cardColumns.has("variation")) database.exec("ALTER TABLE cards ADD COLUMN variation INTEGER NOT NULL DEFAULT 0");
  const deckColumns = new Set(
    (database.prepare("PRAGMA table_info(decks)").all() as Array<{ name: string }>).map((column) => column.name),
  );
  if (!deckColumns.has("owner_id")) database.exec("ALTER TABLE decks ADD COLUMN owner_id INTEGER REFERENCES users(id) ON DELETE CASCADE");
  database.exec(`
    CREATE TABLE IF NOT EXISTS sets (
      code TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      set_type TEXT NOT NULL DEFAULT '',
      released_at TEXT,
      printed_size INTEGER,
      card_count INTEGER
    );
    CREATE TABLE IF NOT EXISTS collections (
      id TEXT PRIMARY KEY,
      owner_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      completion TEXT NOT NULL DEFAULT 'none' CHECK(completion IN ('none', 'main', 'all', 'names')),
      finish TEXT NOT NULL DEFAULT 'any' CHECK(finish IN ('any', 'regular', 'foil', 'both')),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      kind TEXT NOT NULL DEFAULT 'collection' CHECK(kind IN ('collection', 'wishlist'))
    );
    CREATE TABLE IF NOT EXISTS collection_sets (
      collection_id TEXT NOT NULL REFERENCES collections(id) ON DELETE CASCADE,
      set_code TEXT NOT NULL,
      PRIMARY KEY (collection_id, set_code)
    );
    CREATE TABLE IF NOT EXISTS collection_cards (${COLLECTION_CARDS_COLUMNS});
    CREATE TABLE IF NOT EXISTS members (
      kind TEXT NOT NULL CHECK(kind IN ('collection', 'deck')),
      item_id TEXT NOT NULL,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      display_name TEXT,
      PRIMARY KEY (kind, item_id, user_id)
    );
    CREATE TABLE IF NOT EXISTS shares (
      id TEXT PRIMARY KEY,
      kind TEXT NOT NULL CHECK(kind IN ('collection', 'deck')),
      item_id TEXT NOT NULL,
      item_name TEXT NOT NULL,
      from_user INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      to_user INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      mode TEXT NOT NULL CHECK(mode IN ('copy', 'share', 'transfer')),
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'accepted', 'declined', 'cancelled')),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      answered_at TEXT
    );
  `);
  upgradeCopies(database);
  upgradeLinks(database);
  upgradeDeckBuilder(database);
  const legacy = database.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'collection_items'").get();
  if (legacy) {
    database.exec("BEGIN");
    try {
      const count = Number(database.prepare("SELECT COUNT(*) AS count FROM collection_items").get()?.count ?? 0);
      if (count > 0) {
        const id = randomUUID();
        database.prepare("INSERT INTO collections (id, owner_id, name, completion, finish) VALUES (?, NULL, 'Main collection', 'main', 'any')").run(id);
        database.prepare(
          "INSERT INTO collection_cards (collection_id, card_id, foil, quantity) SELECT ?, card_id, foil, quantity FROM collection_items",
        ).run(id);
      }
      database.exec("DROP TABLE collection_items");
      database.exec("COMMIT");
    } catch (error) {
      database.exec("ROLLBACK");
      throw error;
    }
  }
  assignUnowned(database);
  initializePhysicalLibraryTables(database);
}

function initializePhysicalLibraryTables(database: DatabaseSync): void {
  database.exec(`
    CREATE TABLE IF NOT EXISTS physical_library_settings (
      collection_id TEXT PRIMARY KEY REFERENCES collections(id) ON DELETE CASCADE,
      shared INTEGER NOT NULL DEFAULT 0 CHECK(shared IN (0, 1)),
      revision INTEGER NOT NULL DEFAULT 0 CHECK(revision >= 0),
      taxonomy TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS physical_library_classifications (
      collection_id TEXT NOT NULL REFERENCES collections(id) ON DELETE CASCADE,
      oracle_id TEXT NOT NULL,
      roles TEXT,
      primary_mode TEXT NOT NULL CHECK(primary_mode IN ('auto', 'manual')),
      primary_id TEXT,
      staple INTEGER NOT NULL DEFAULT 0 CHECK(staple IN (0, 1)),
      revision INTEGER NOT NULL DEFAULT 0 CHECK(revision >= 0),
      PRIMARY KEY (collection_id, oracle_id)
    );
    CREATE TABLE IF NOT EXISTS physical_library_location_revisions (
      collection_id TEXT NOT NULL,
      card_id TEXT NOT NULL,
      foil INTEGER NOT NULL,
      condition TEXT NOT NULL,
      language TEXT NOT NULL,
      proxy INTEGER NOT NULL,
      revision INTEGER NOT NULL DEFAULT 0 CHECK(revision >= 0),
      PRIMARY KEY (collection_id, card_id, foil, condition, language, proxy),
      FOREIGN KEY (collection_id, card_id, foil, condition, language, proxy)
        REFERENCES collection_cards(collection_id, card_id, foil, condition, language, proxy) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS physical_library_locations (
      collection_id TEXT NOT NULL,
      card_id TEXT NOT NULL,
      foil INTEGER NOT NULL,
      condition TEXT NOT NULL,
      language TEXT NOT NULL,
      proxy INTEGER NOT NULL,
      label TEXT NOT NULL,
      quantity INTEGER NOT NULL CHECK(quantity > 0),
      PRIMARY KEY (collection_id, card_id, foil, condition, language, proxy, label),
      FOREIGN KEY (collection_id, card_id, foil, condition, language, proxy)
        REFERENCES collection_cards(collection_id, card_id, foil, condition, language, proxy) ON DELETE CASCADE
    );
    CREATE UNIQUE INDEX IF NOT EXISTS physical_library_location_label_idx
      ON physical_library_locations(collection_id, card_id, foil, condition, language, proxy, label COLLATE NOCASE);
    CREATE TRIGGER IF NOT EXISTS physical_library_location_insert
      BEFORE INSERT ON physical_library_locations
      WHEN NEW.quantity + COALESCE((
        SELECT SUM(l.quantity) FROM physical_library_locations l
        WHERE l.collection_id = NEW.collection_id AND l.card_id = NEW.card_id AND l.foil = NEW.foil
          AND l.condition = NEW.condition AND l.language = NEW.language AND l.proxy = NEW.proxy
      ), 0) > COALESCE((
        SELECT i.quantity FROM collection_cards i
        WHERE i.collection_id = NEW.collection_id AND i.card_id = NEW.card_id AND i.foil = NEW.foil
          AND i.condition = NEW.condition AND i.language = NEW.language AND i.proxy = NEW.proxy
      ), 0)
      BEGIN
        SELECT RAISE(ABORT, 'Physical Library conflict: allocated locations exceed the inventory row quantity');
      END;
    CREATE TRIGGER IF NOT EXISTS physical_library_location_update
      BEFORE UPDATE OF quantity ON physical_library_locations
      WHEN NEW.quantity + COALESCE((
        SELECT SUM(l.quantity) FROM physical_library_locations l
        WHERE l.collection_id = OLD.collection_id AND l.card_id = OLD.card_id AND l.foil = OLD.foil
          AND l.condition = OLD.condition AND l.language = OLD.language AND l.proxy = OLD.proxy AND l.label != OLD.label
      ), 0) > COALESCE((
        SELECT i.quantity FROM collection_cards i
        WHERE i.collection_id = NEW.collection_id AND i.card_id = NEW.card_id AND i.foil = NEW.foil
          AND i.condition = NEW.condition AND i.language = NEW.language AND i.proxy = NEW.proxy
      ), 0)
      BEGIN
        SELECT RAISE(ABORT, 'Physical Library conflict: allocated locations exceed the inventory row quantity');
      END;
    CREATE TRIGGER IF NOT EXISTS physical_library_collection_delete
      BEFORE DELETE ON collections
      BEGIN
        DELETE FROM physical_library_locations WHERE collection_id = OLD.id;
        DELETE FROM physical_library_location_revisions WHERE collection_id = OLD.id;
      END;
    CREATE TRIGGER IF NOT EXISTS physical_library_oracle_delete
      AFTER DELETE ON cards
      WHEN NOT EXISTS (SELECT 1 FROM cards WHERE oracle_id = OLD.oracle_id)
      BEGIN
        DELETE FROM physical_library_classifications WHERE oracle_id = OLD.oracle_id;
      END;
    CREATE TRIGGER IF NOT EXISTS physical_library_oracle_change
      AFTER UPDATE OF oracle_id ON cards
      WHEN OLD.oracle_id != NEW.oracle_id AND NOT EXISTS (SELECT 1 FROM cards WHERE oracle_id = OLD.oracle_id)
      BEGIN
        DELETE FROM physical_library_classifications WHERE oracle_id = OLD.oracle_id;
      END;
    CREATE TRIGGER IF NOT EXISTS physical_library_copy_delete
      BEFORE DELETE ON collection_cards
      WHEN EXISTS (
        SELECT 1 FROM physical_library_locations l
        WHERE l.collection_id = OLD.collection_id AND l.card_id = OLD.card_id AND l.foil = OLD.foil
          AND l.condition = OLD.condition AND l.language = OLD.language AND l.proxy = OLD.proxy
      )
      BEGIN
        SELECT RAISE(ABORT, 'Physical Library conflict: clear or reconcile recorded locations before deleting these copies');
      END;
    CREATE TRIGGER IF NOT EXISTS physical_library_copy_update
      BEFORE UPDATE OF collection_id, card_id, foil, condition, language, proxy, quantity ON collection_cards
      BEGIN
        SELECT CASE WHEN (
          NEW.collection_id != OLD.collection_id OR NEW.card_id != OLD.card_id OR NEW.foil != OLD.foil OR
          NEW.condition != OLD.condition OR NEW.language != OLD.language OR NEW.proxy != OLD.proxy
        ) AND EXISTS (
          SELECT 1 FROM physical_library_locations l
          WHERE l.collection_id = OLD.collection_id AND l.card_id = OLD.card_id AND l.foil = OLD.foil
            AND l.condition = OLD.condition AND l.language = OLD.language AND l.proxy = OLD.proxy
        ) THEN RAISE(ABORT, 'Physical Library conflict: clear or reconcile recorded locations before moving or changing this copy row') END;
        SELECT CASE WHEN NEW.quantity < OLD.quantity AND EXISTS (
          SELECT 1 FROM physical_library_locations l
          WHERE l.collection_id = OLD.collection_id AND l.card_id = OLD.card_id AND l.foil = OLD.foil
            AND l.condition = OLD.condition AND l.language = OLD.language AND l.proxy = OLD.proxy
        ) THEN RAISE(ABORT, 'Physical Library conflict: clear or reconcile recorded locations before lowering copy quantity') END;
      END;
  `);
}

/**
 * One row per kind of copy in a collection: printing, finish (0 regular, 1 foil, 2 etched), condition, language and
 * whether the copies are proxies. trade is how many of those copies are offered for trade. The purchase price, date
 * added and the misprint, altered and signed marks are details of the row (0.6.0).
 */
const COLLECTION_CARDS_COLUMNS = `
      collection_id TEXT NOT NULL REFERENCES collections(id) ON DELETE CASCADE,
      card_id TEXT NOT NULL REFERENCES cards(id) ON DELETE CASCADE,
      foil INTEGER NOT NULL DEFAULT 0 CHECK(foil IN (0, 1, 2)),
      condition TEXT NOT NULL DEFAULT 'NM' CHECK(condition IN ('M', 'NM', 'LP', 'MP', 'HP', 'DMG')),
      language TEXT NOT NULL DEFAULT 'en',
      proxy INTEGER NOT NULL DEFAULT 0 CHECK(proxy IN (0, 1)),
      quantity INTEGER NOT NULL CHECK(quantity > 0),
      trade INTEGER NOT NULL DEFAULT 0 CHECK(trade >= 0),
      purchase_price REAL,
      price_currency TEXT,
      added_at TEXT,
      misprint INTEGER NOT NULL DEFAULT 0,
      altered INTEGER NOT NULL DEFAULT 0,
      signed INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (collection_id, card_id, foil, condition, language, proxy)`;

/** Prices, flavor names, wishlists and copy details (0.3.0). Rebuilds collection_cards from 0.2.0 with the new key. */
function upgradeCopies(database: DatabaseSync): void {
  const cardColumns = new Set(
    (database.prepare("PRAGMA table_info(cards)").all() as Array<{ name: string }>).map((column) => column.name),
  );
  for (const column of ["price_usd", "price_usd_foil", "price_usd_etched", "price_eur", "price_eur_foil"]) {
    if (!cardColumns.has(column)) database.exec(`ALTER TABLE cards ADD COLUMN ${column} REAL`);
  }
  if (!cardColumns.has("flavor_name")) database.exec("ALTER TABLE cards ADD COLUMN flavor_name TEXT");
  if (!cardColumns.has("power")) database.exec("ALTER TABLE cards ADD COLUMN power TEXT");
  if (!cardColumns.has("toughness")) database.exec("ALTER TABLE cards ADD COLUMN toughness TEXT");
  database.exec("CREATE INDEX IF NOT EXISTS cards_oracle_idx ON cards(oracle_id)");
  database.exec("CREATE INDEX IF NOT EXISTS cards_flavor_idx ON cards(flavor_name) WHERE flavor_name IS NOT NULL");
  const collectionColumns = new Set(
    (database.prepare("PRAGMA table_info(collections)").all() as Array<{ name: string }>).map((column) => column.name),
  );
  if (!collectionColumns.has("kind")) {
    database.exec("ALTER TABLE collections ADD COLUMN kind TEXT NOT NULL DEFAULT 'collection' CHECK(kind IN ('collection', 'wishlist'))");
  }
  const copyColumns = new Set(
    (database.prepare("PRAGMA table_info(collection_cards)").all() as Array<{ name: string }>).map((column) => column.name),
  );
  if (!copyColumns.has("condition")) {
    database.exec("PRAGMA foreign_keys = OFF");
    database.exec("BEGIN");
    try {
      database.exec(`
        CREATE TABLE collection_cards_v3 (${COLLECTION_CARDS_COLUMNS});
        INSERT INTO collection_cards_v3 (collection_id, card_id, foil, quantity)
          SELECT collection_id, card_id, foil, quantity FROM collection_cards;
        DROP TABLE collection_cards;
        ALTER TABLE collection_cards_v3 RENAME TO collection_cards;
      `);
      database.exec("COMMIT");
    } catch (error) {
      database.exec("ROLLBACK");
      throw error;
    } finally {
      database.exec("PRAGMA foreign_keys = ON");
    }
  }
  database.exec("CREATE INDEX IF NOT EXISTS collection_cards_card_idx ON collection_cards(card_id)");
}

const tableSql = (database: DatabaseSync, name: string) =>
  String(database.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = ?").get(name)?.sql ?? "");

/** Runs schema work with foreign keys off, in one transaction. */
function rebuild(database: DatabaseSync, sql: string): void {
  database.exec("PRAGMA foreign_keys = OFF");
  database.exec("BEGIN");
  try {
    database.exec(sql);
    database.exec("COMMIT");
  } catch (error) {
    database.exec("ROLLBACK");
    throw error;
  } finally {
    database.exec("PRAGMA foreign_keys = ON");
  }
}

/**
 * Completion rule None, proxies and copy details, deck links, rulings and decks that always keep their printing (0.6.0).
 * A deck card is linked to the copies in collections that fill it; each copy fills one deck at a time.
 */
function upgradeLinks(database: DatabaseSync): void {
  if (!tableSql(database, "collections").includes("'none'")) {
    rebuild(database, `
      CREATE TABLE collections_v6 (
        id TEXT PRIMARY KEY,
        owner_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        completion TEXT NOT NULL DEFAULT 'none' CHECK(completion IN ('none', 'main', 'all', 'names')),
        finish TEXT NOT NULL DEFAULT 'any' CHECK(finish IN ('any', 'regular', 'foil', 'both')),
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        kind TEXT NOT NULL DEFAULT 'collection' CHECK(kind IN ('collection', 'wishlist'))
      );
      INSERT INTO collections_v6 (id, owner_id, name, description, completion, finish, created_at, updated_at, kind)
        SELECT id, owner_id, name, description, completion, finish, created_at, updated_at, kind FROM collections;
      DROP TABLE collections;
      ALTER TABLE collections_v6 RENAME TO collections;
    `);
  }
  const copyColumns = new Set(
    (database.prepare("PRAGMA table_info(collection_cards)").all() as Array<{ name: string }>).map((column) => column.name),
  );
  if (!copyColumns.has("proxy")) {
    rebuild(database, `
      CREATE TABLE collection_cards_v6 (${COLLECTION_CARDS_COLUMNS});
      INSERT INTO collection_cards_v6 (collection_id, card_id, foil, condition, language, quantity, trade)
        SELECT collection_id, card_id, foil, condition, language, quantity, trade FROM collection_cards;
      DROP TABLE collection_cards;
      ALTER TABLE collection_cards_v6 RENAME TO collection_cards;
    `);
  }
  database.exec("CREATE INDEX IF NOT EXISTS collection_cards_card_idx ON collection_cards(card_id)");
  const deckColumns = new Set(
    (database.prepare("PRAGMA table_info(decks)").all() as Array<{ name: string }>).map((column) => column.name),
  );
  if (!deckColumns.has("collection_id")) database.exec("ALTER TABLE decks ADD COLUMN collection_id TEXT");
  database.exec(`
    CREATE TABLE IF NOT EXISTS deck_links (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      deck_card_id INTEGER NOT NULL REFERENCES deck_cards(id) ON DELETE CASCADE,
      collection_id TEXT NOT NULL REFERENCES collections(id) ON DELETE CASCADE,
      card_id TEXT NOT NULL,
      foil INTEGER NOT NULL,
      condition TEXT NOT NULL,
      language TEXT NOT NULL,
      proxy INTEGER NOT NULL DEFAULT 0,
      quantity INTEGER NOT NULL CHECK(quantity > 0),
      UNIQUE (deck_card_id, collection_id, card_id, foil, condition, language, proxy)
    );
    CREATE INDEX IF NOT EXISTS deck_links_copy_idx ON deck_links(collection_id, card_id);
    CREATE TABLE IF NOT EXISTS rulings (
      oracle_id TEXT NOT NULL,
      published_at TEXT NOT NULL,
      source TEXT NOT NULL DEFAULT '',
      comment TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS rulings_oracle_idx ON rulings(oracle_id);
  `);
  // every deck keeps the printing of each card; a deck card without one takes the newest printing
  if (database.prepare("SELECT 1 FROM decks WHERE mode = 'normal' LIMIT 1").get() ||
    database.prepare("SELECT 1 FROM deck_cards WHERE printing_id IS NULL LIMIT 1").get()) {
    database.exec("BEGIN");
    try {
      database.exec(`
        UPDATE deck_cards SET printing_id = (
          SELECT p.id FROM cards p WHERE p.oracle_id = deck_cards.oracle_id
          ORDER BY p.released_at IS NULL, p.released_at DESC, p.promo, p.variation LIMIT 1
        ) WHERE printing_id IS NULL AND EXISTS (SELECT 1 FROM cards p WHERE p.oracle_id = deck_cards.oracle_id);
        UPDATE decks SET mode = 'theme' WHERE mode = 'normal';
      `);
      database.exec("COMMIT");
    } catch (error) {
      database.exec("ROLLBACK");
      throw error;
    }
  }
}

/**
 * The deck builder (0.7.0): a Maybeboard zone, tags on deck cards, a deck description and cover card, the deck's change
 * history, and the mana a card makes and the tokens it creates.
 */
function upgradeDeckBuilder(database: DatabaseSync): void {
  if (!tableSql(database, "deck_cards").includes("'maybeboard'")) {
    rebuild(database, `
      CREATE TABLE deck_cards_v7 (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        deck_id TEXT NOT NULL REFERENCES decks(id) ON DELETE CASCADE,
        oracle_id TEXT NOT NULL,
        printing_id TEXT REFERENCES cards(id),
        quantity INTEGER NOT NULL CHECK(quantity > 0),
        zone TEXT NOT NULL CHECK(zone IN ('main', 'sideboard', 'commander', 'maybeboard')),
        tags TEXT NOT NULL DEFAULT ''
      );
      INSERT INTO deck_cards_v7 (id, deck_id, oracle_id, printing_id, quantity, zone)
        SELECT id, deck_id, oracle_id, printing_id, quantity, zone FROM deck_cards;
      DROP TABLE deck_cards;
      ALTER TABLE deck_cards_v7 RENAME TO deck_cards;
      CREATE UNIQUE INDEX IF NOT EXISTS deck_cards_normal_unique ON deck_cards(deck_id, oracle_id, zone) WHERE printing_id IS NULL;
    `);
  }
  const deckColumns = new Set(
    (database.prepare("PRAGMA table_info(decks)").all() as Array<{ name: string }>).map((column) => column.name),
  );
  if (!deckColumns.has("description")) database.exec("ALTER TABLE decks ADD COLUMN description TEXT NOT NULL DEFAULT ''");
  if (!deckColumns.has("cover_card_id")) database.exec("ALTER TABLE decks ADD COLUMN cover_card_id TEXT");
  const cardColumns = new Set(
    (database.prepare("PRAGMA table_info(cards)").all() as Array<{ name: string }>).map((column) => column.name),
  );
  if (!cardColumns.has("produced_mana")) database.exec("ALTER TABLE cards ADD COLUMN produced_mana TEXT NOT NULL DEFAULT ''");
  if (!cardColumns.has("tokens")) database.exec("ALTER TABLE cards ADD COLUMN tokens TEXT NOT NULL DEFAULT ''");
  database.exec(`
    CREATE TABLE IF NOT EXISTS deck_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      deck_id TEXT NOT NULL REFERENCES decks(id) ON DELETE CASCADE,
      at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%d %H:%M:%f', 'now')),
      user_name TEXT NOT NULL DEFAULT '',
      change TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS deck_history_deck_idx ON deck_history(deck_id, id);
  `);
  initializeCustomTables(database);
  initializeCatalogExtras(database);
}

/**
 * 0.12.0: the rest of Scryfall's card data, kept for offline use: the language and finish treatments of each printing,
 * the full card record, Art and Oracle tags, and a price history.
 */
export function initializeCatalogExtras(database: DatabaseSync): void {
  const columns = new Set(database.prepare("PRAGMA table_info(cards)").all().map((column) => String(column.name)));
  const add = (name: string, definition: string) => {
    if (!columns.has(name)) database.exec(`ALTER TABLE cards ADD COLUMN ${name} ${definition}`);
  };
  add("lang", "TEXT NOT NULL DEFAULT 'en'");
  add("promo_types", "TEXT NOT NULL DEFAULT ''");
  add("frame_effects", "TEXT NOT NULL DEFAULT ''");
  add("frame", "TEXT NOT NULL DEFAULT ''");
  add("border_color", "TEXT NOT NULL DEFAULT ''");
  add("full_art", "INTEGER NOT NULL DEFAULT 0");
  add("keywords", "TEXT NOT NULL DEFAULT ''");
  add("printed_name", "TEXT");
  database.exec(`
    CREATE TABLE IF NOT EXISTS card_records (
      id TEXT PRIMARY KEY,
      record BLOB NOT NULL
    );
    CREATE TABLE IF NOT EXISTS card_illustrations (
      card_id TEXT NOT NULL,
      illustration_id TEXT NOT NULL,
      PRIMARY KEY (card_id, illustration_id)
    );
    CREATE INDEX IF NOT EXISTS card_illustrations_by_art ON card_illustrations(illustration_id);
    CREATE TABLE IF NOT EXISTS tags (
      id TEXT PRIMARY KEY,
      kind TEXT NOT NULL CHECK (kind IN ('art', 'oracle')),
      label TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT ''
    );
    CREATE INDEX IF NOT EXISTS tags_by_label ON tags(kind, label COLLATE NOCASE);
    CREATE TABLE IF NOT EXISTS tag_links (
      tag_id TEXT NOT NULL,
      ref TEXT NOT NULL,
      PRIMARY KEY (tag_id, ref)
    );
    CREATE INDEX IF NOT EXISTS tag_links_by_ref ON tag_links(ref);
    CREATE TABLE IF NOT EXISTS tag_children (
      tag_id TEXT NOT NULL,
      child_id TEXT NOT NULL,
      PRIMARY KEY (tag_id, child_id)
    );
    CREATE TABLE IF NOT EXISTS price_history (
      card_id TEXT NOT NULL,
      day TEXT NOT NULL,
      usd REAL, usd_foil REAL, usd_etched REAL, eur REAL, eur_foil REAL,
      PRIMARY KEY (card_id, day)
    );
    CREATE INDEX IF NOT EXISTS cards_by_lang ON cards(lang);
  `);
  // 0.17.0: prices are kept in US dollars only; stored euro prices and euro price history are dropped once
  if (!database.prepare("SELECT 1 FROM catalog_metadata WHERE key = 'eur_dropped'").get()) {
    database.exec("UPDATE cards SET price_eur = NULL, price_eur_foil = NULL WHERE price_eur IS NOT NULL OR price_eur_foil IS NOT NULL");
    database.exec("UPDATE price_history SET eur = NULL, eur_foil = NULL WHERE eur IS NOT NULL OR eur_foil IS NOT NULL");
    database.prepare("INSERT INTO catalog_metadata (key, value) VALUES ('eur_dropped', ?)").run(new Date().toISOString());
  }
}

/** Saves the treatments and language of a printing (0.12.0). */
export function cardTreatmentStatement(database: DatabaseSync) {
  return database.prepare(
    "UPDATE cards SET lang = ?, promo_types = ?, frame_effects = ?, frame = ?, border_color = ?, full_art = ?, keywords = ?, printed_name = ? WHERE id = ?",
  );
}

/** Custom cards and sets (0.9.0): cards made in the card maker are rows of the card database marked custom. */
function initializeCustomTables(database: DatabaseSync): void {
  const cardColumns = new Set((database.prepare("PRAGMA table_info(cards)").all() as Array<{ name: string }>).map((column) => column.name));
  if (!cardColumns.has("custom")) database.exec("ALTER TABLE cards ADD COLUMN custom INTEGER NOT NULL DEFAULT 0");
  // the finish a deck card is played in: 0 regular, 1 foil, 2 etched (0.10.0)
  const deckCardColumns = new Set((database.prepare("PRAGMA table_info(deck_cards)").all() as Array<{ name: string }>).map((column) => column.name));
  if (!deckCardColumns.has("finish")) database.exec("ALTER TABLE deck_cards ADD COLUMN finish INTEGER NOT NULL DEFAULT 0");
  // the version a deck card is wanted in when it is marked Upgrade wanted (0.11.0)
  if (!deckCardColumns.has("want_card_id")) database.exec("ALTER TABLE deck_cards ADD COLUMN want_card_id TEXT");
  if (!deckCardColumns.has("want_finish")) database.exec("ALTER TABLE deck_cards ADD COLUMN want_finish INTEGER NOT NULL DEFAULT 0");
  // a deck card is a printing in a finish and a zone (0.11.0): the same printing can be in a deck once regular and once foil
  database.exec(`
    DROP INDEX IF EXISTS deck_cards_theme_unique;
    CREATE UNIQUE INDEX IF NOT EXISTS deck_cards_finish_unique ON deck_cards(deck_id, oracle_id, printing_id, zone, finish) WHERE printing_id IS NOT NULL;
  `);
  // the picture of a two-faced card's back face, for printing proxies (0.9.0)
  if (!cardColumns.has("back_image_url")) database.exec("ALTER TABLE cards ADD COLUMN back_image_url TEXT");
  database.exec(`
    CREATE TABLE IF NOT EXISTS custom_sets (
      code TEXT PRIMARY KEY,
      owner_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      symbol BLOB,
      symbol_type TEXT,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%d %H:%M:%f', 'now'))
    );
    CREATE TABLE IF NOT EXISTS custom_cards (
      id TEXT PRIMARY KEY,
      owner_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      design TEXT NOT NULL DEFAULT '{}',
      picture BLOB,
      picture_type TEXT,
      back_picture BLOB,
      back_picture_type TEXT,
      art BLOB,
      art_type TEXT,
      back_art BLOB,
      back_art_type TEXT,
      version INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%d %H:%M:%f', 'now')),
      updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%d %H:%M:%f', 'now'))
    );
    CREATE INDEX IF NOT EXISTS cards_custom_idx ON cards(custom);
  `);
  initializeExtras(database);
}

/** Tables and columns added in 0.15.0: more Scryfall data, custom set symbols and the art library. */
function initializeExtras(database: DatabaseSync): void {
  const columnsOf = (table: string) => new Set((database.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>).map((column) => column.name));
  const sets = columnsOf("sets");
  for (const [column, type] of [["icon_svg_uri", "TEXT"], ["parent_set_code", "TEXT"], ["block", "TEXT"], ["block_code", "TEXT"],
    ["digital", "INTEGER NOT NULL DEFAULT 0"], ["foil_only", "INTEGER NOT NULL DEFAULT 0"], ["nonfoil_only", "INTEGER NOT NULL DEFAULT 0"]] as const) {
    if (!sets.has(column)) database.exec(`ALTER TABLE sets ADD COLUMN ${column} ${type}`);
  }
  // a printing Scryfall deleted keeps its row, marked, so copies of it keep their name (0.15.0)
  if (!columnsOf("cards").has("removed")) database.exec("ALTER TABLE cards ADD COLUMN removed INTEGER NOT NULL DEFAULT 0");
  if (!columnsOf("custom_sets").has("rarity_colors")) database.exec("ALTER TABLE custom_sets ADD COLUMN rarity_colors INTEGER NOT NULL DEFAULT 1");
  // a white common symbol for sets where black would not stand out (0.21.0)
  if (!columnsOf("custom_sets").has("common_white")) database.exec("ALTER TABLE custom_sets ADD COLUMN common_white INTEGER NOT NULL DEFAULT 0");
  // 0.20.0: a set symbol for each rarity, used instead of the main symbol on cards of that rarity
  database.exec(`
    CREATE TABLE IF NOT EXISTS custom_set_symbols (
      code TEXT NOT NULL,
      rarity TEXT NOT NULL CHECK(rarity IN ('common', 'uncommon', 'rare', 'mythic', 'special')),
      symbol BLOB NOT NULL,
      symbol_type TEXT NOT NULL,
      PRIMARY KEY (code, rarity)
    );
  `);
  database.exec(`
    CREATE TABLE IF NOT EXISTS set_symbols (
      code TEXT PRIMARY KEY,
      uri TEXT NOT NULL,
      svg TEXT NOT NULL,
      saved_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%d %H:%M:%f', 'now'))
    );
    CREATE TABLE IF NOT EXISTS symbology (
      symbol TEXT PRIMARY KEY,
      code TEXT NOT NULL,
      english TEXT NOT NULL DEFAULT '',
      mana_value REAL,
      colors TEXT NOT NULL DEFAULT '',
      hybrid INTEGER NOT NULL DEFAULT 0,
      phyrexian INTEGER NOT NULL DEFAULT 0,
      represents_mana INTEGER NOT NULL DEFAULT 0,
      funny INTEGER NOT NULL DEFAULT 0,
      position INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS migrations_applied (
      id TEXT PRIMARY KEY,
      performed_at TEXT,
      strategy TEXT NOT NULL,
      old_id TEXT NOT NULL,
      new_id TEXT,
      note TEXT,
      applied_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%d %H:%M:%f', 'now'))
    );
    CREATE TABLE IF NOT EXISTS catalogs (
      name TEXT PRIMARY KEY,
      items TEXT NOT NULL,
      saved_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%d %H:%M:%f', 'now'))
    );
    CREATE TABLE IF NOT EXISTS card_backs (
      id TEXT PRIMARY KEY,
      bytes BLOB NOT NULL,
      type TEXT NOT NULL,
      saved_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%d %H:%M:%f', 'now'))
    );
    CREATE TABLE IF NOT EXISTS art_library (
      id TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      bytes BLOB NOT NULL,
      type TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%d %H:%M:%f', 'now'))
    );
    CREATE INDEX IF NOT EXISTS art_library_user ON art_library(user_id, created_at);
  `);
}

/** Collections and decks without an owner (from before accounts owned data) go to the oldest account. */
export function assignUnowned(database: DatabaseSync): void {
  const oldest = database.prepare("SELECT id FROM users ORDER BY id LIMIT 1").get();
  if (!oldest) return;
  database.prepare("UPDATE collections SET owner_id = ? WHERE owner_id IS NULL").run(oldest.id as number);
  database.prepare("UPDATE decks SET owner_id = ? WHERE owner_id IS NULL").run(oldest.id as number);
}

/** Card details that 0.2.0 added; kept separate so older callers of cardInsertStatement keep working. */
export function cardExtrasStatement(database: DatabaseSync) {
  return database.prepare("UPDATE cards SET finishes = ?, promo = ?, variation = ? WHERE id = ?");
}

/** The colors of mana a card makes and the tokens it creates (0.7.0), stored on each card database update. */
export function cardBuilderStatement(database: DatabaseSync) {
  return database.prepare("UPDATE cards SET produced_mana = ?, tokens = ? WHERE id = ?");
}

/** Prices and the flavor name (0.3.0), stored on each card database update. */
export function cardPricesStatement(database: DatabaseSync) {
  return database.prepare(
    "UPDATE cards SET price_usd = ?, price_usd_foil = ?, price_usd_etched = ?, price_eur = ?, price_eur_foil = ?, flavor_name = ? WHERE id = ?",
  );
}

export function cardInsertStatement(database: DatabaseSync) {
  return database.prepare(`
    INSERT INTO cards (
      id, oracle_id, name, mana_cost, mana_value, type_line, oracle_text, colors,
      color_identity, legalities, set_code, set_name, collector_number, rarity, image_url, released_at, artist
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      oracle_id = excluded.oracle_id,
      name = excluded.name,
      mana_cost = excluded.mana_cost,
      mana_value = excluded.mana_value,
      type_line = excluded.type_line,
      oracle_text = excluded.oracle_text,
      colors = excluded.colors,
      color_identity = excluded.color_identity,
      legalities = excluded.legalities,
      set_code = excluded.set_code,
      set_name = excluded.set_name,
      collector_number = excluded.collector_number,
      rarity = excluded.rarity,
      image_url = excluded.image_url,
      released_at = excluded.released_at,
      artist = excluded.artist
  `);
}
