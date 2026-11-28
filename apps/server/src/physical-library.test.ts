import { randomUUID } from "node:crypto";
import { rmSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterEach, describe, expect, it } from "vitest";
import { createBackup, inspectBackup, restoreBackup } from "./backup.js";
import { buildApp } from "./app.js";
import { cardInsertStatement, openDatabase } from "./database.js";
import {
  ccncLocation, defaultTaxonomy, effectivePrimary, effectiveRoles, libraryColor, suggestRoles, validateTaxonomy,
} from "./physical-library-model.js";

const closers: Array<() => Promise<void>> = [];
afterEach(async () => {
  for (const close of closers.splice(0)) await close();
});

async function server(database = new DatabaseSync(":memory:")) {
  const app = await buildApp(database, undefined, undefined, undefined, {
    passwordIterations: 1000, addressAttemptLimit: 1000, pictureDownloads: false, mtgjsonSchedule: false,
  });
  cardInsertStatement(database).run(
    "sage", "sage-oracle", "Reclamation Sage", "{2}{G}", 3, "Creature \u2014 Elf Shaman",
    "When Reclamation Sage enters the battlefield, you may destroy target artifact or enchantment.",
    "G", "G", "{}", "tst", "Test Set", "1", "uncommon", null, "2024-01-01", null,
  );
  cardInsertStatement(database).run(
    "sage-foil", "sage-oracle", "Reclamation Sage", "{2}{G}", 3, "Creature \u2014 Elf Shaman",
    "When Reclamation Sage enters the battlefield, you may destroy target artifact or enchantment.",
    "G", "G", "{}", "tst", "Test Set", "2", "uncommon", null, "2024-01-01", null,
  );
  cardInsertStatement(database).run(
    "counter", "counter-oracle", "Counterspell", "{U}{U}", 2, "Instant", "Counter target spell.",
    "U", "U", "{}", "tst", "Test Set", "3", "uncommon", null, "2024-01-01", null,
  );
  database.prepare("UPDATE cards SET finishes = 'nonfoil,foil' WHERE id IN ('sage', 'sage-foil')").run();
  let closed = false;
  const close = async () => {
    if (closed) return;
    closed = true;
    await app.close();
    database.close();
  };
  closers.push(close);
  const guard = { "x-mana-vault": "1" };
  const users: Record<string, { cookie: string; id: number }> = {};
  const call = (user: string, method: string, url: string, payload?: unknown) => app.inject({
    method: method as "GET",
    url,
    headers: { ...(method === "GET" ? {} : guard), cookie: users[user]!.cookie },
    ...(payload !== undefined ? { payload: payload as object } : {}),
  });
  const signUp = async (name: string) => {
    const response = await app.inject({ method: "POST", url: "/api/signup", headers: guard, payload: { name, password: "correct horse" } });
    users[name] = { cookie: String(response.headers["set-cookie"]).split(";")[0]!, id: response.json().id };
    const collection = (await call(name, "POST", "/api/collections", { name: "Binder" })).json();
    return String(collection.id);
  };
  return { app, database, users, call, signUp, close };
}

describe("Physical Library shared model", () => {
  it("suggests multiple stable functional roles and distinguishes automatic from an empty override", () => {
    const sage = {
      type_line: "Creature \u2014 Elf Shaman",
      oracle_text: "When Reclamation Sage enters the battlefield, you may destroy target artifact or enchantment.",
    };
    const charm = {
      type_line: "Instant",
      oracle_text: "Choose one \u2014 Exile all cards from target player's graveyard; or destroy target artifact; or each creature deals 1 damage to its controller.",
    };
    expect(suggestRoles(sage)).toEqual(["320", "640"]);
    expect(suggestRoles(charm)).toEqual(["320", "730"]);
    expect(effectiveRoles(sage, { roles: null, primaryMode: "auto", primaryId: null, staple: false, revision: 0 })).toEqual(["320", "640"]);
    const intentionallyEmpty = { roles: [], primaryMode: "manual" as const, primaryId: null, staple: false, revision: 1 };
    expect(effectiveRoles(sage, intentionallyEmpty)).toEqual([]);
    expect(effectivePrimary(sage, { roles: ["640", "320"], primaryMode: "auto", primaryId: null, staple: false, revision: 0 })).toBe("320");
    expect(effectivePrimary(sage, { ...intentionallyEmpty, roles: ["640"], primaryId: "640" })).toBe("640");
  });

  it("validates fixed stable taxonomy identities independently from mutable order and codes", () => {
    const taxonomy = defaultTaxonomy();
    expect(taxonomy).toHaveLength(50);
    expect(validateTaxonomy(taxonomy)).toBe(true);
    const swapped = taxonomy.map((node) => ({ ...node }));
    const threeTen = swapped.find((node) => node.id === "310")!;
    const threeTwenty = swapped.find((node) => node.id === "320")!;
    [threeTen.code, threeTwenty.code] = [threeTwenty.code, threeTen.code];
    threeTen.order = 1;
    threeTwenty.order = 0;
    expect(validateTaxonomy(swapped)).toBe(true);
    expect(validateTaxonomy(swapped.map((node) => node.id === "320" ? { ...node, parentId: "400" } : node))).toBe(false);
    expect(validateTaxonomy(swapped.map((node) => node.id === "310" ? { ...node, code: "330" } : node))).toBe(false);
    expect(validateTaxonomy(swapped.map((node) => node.id === "000" ? { ...node, order: 10_001 } : node))).toBe(false);
  });

  it("recognizes basic ramp, ritual, damage, recursion and graveyard hate without mixing their roles", () => {
    const rolesFor = (type_line: string, oracle_text: string) => suggestRoles({ type_line, oracle_text });
    expect(rolesFor("Sorcery", "Search your library for a basic land card, put that card onto the battlefield tapped, then shuffle.")).toContain("110");
    expect(rolesFor("Instant", "Add {B}{B}{B}.")).toContain("130");
    expect(rolesFor("Instant", "Lightning Bolt deals 3 damage to any target.")).toContain("530");
    const reanimate = rolesFor("Sorcery", "Return target creature card from your graveyard to the battlefield.");
    expect(reanimate).toContain("430");
    expect(reanimate).not.toContain("730");
    const regrowth = rolesFor("Sorcery", "Return target card from your graveyard to your hand.");
    expect(regrowth).not.toContain("430");
    expect(regrowth).not.toContain("730");
    expect(rolesFor("Instant", "Exile all cards from target player's graveyard.")).toContain("730");
  });

  it("builds CCNC suggestions for buckets, rarity, staples and unknown or multiface metadata", () => {
    const card = (values: Partial<{ rarity: string; colors: string; type_line: string; mana_value: number | null }> = {}) => ({
      rarity: "common", colors: "G", type_line: "Creature \u2014 Elf", mana_value: 1, ...values,
    });
    expect(ccncLocation(card({ mana_value: 0 }))).toBe("B-G-C-0-1");
    expect(ccncLocation(card({ mana_value: 1 }))).toBe("B-G-C-0-1");
    expect(ccncLocation(card({ mana_value: 2 }))).toBe("B-G-C-2");
    expect(ccncLocation(card({ mana_value: 6 }))).toBe("B-G-C-6+");
    expect(ccncLocation(card({ mana_value: 7 }))).toBe("B-G-C-6+");
    expect(ccncLocation(card({ rarity: "rare", colors: "U", type_line: "Instant", mana_value: null }))).toBe("R-U-N");
    expect(ccncLocation(card({ rarity: "uncommon", mana_value: 2 }), true)).toBe("R-G-C");
    expect(ccncLocation(card({ rarity: "special" }))).toBeNull();
    expect(ccncLocation(card({ type_line: "Land Creature \u2014 Dryad", mana_value: null }))).toBe("B-L-C");
    expect(ccncLocation(card({ colors: "W,R", type_line: "Sorcery", mana_value: 2 }))).toBe("B-M-N-2");
    expect(ccncLocation(card({ colors: "", type_line: "Artifact", mana_value: 0 }))).toBe("B-C-N-0-1");
    expect(ccncLocation(card({ mana_value: 2.5 }))).toBeNull();
    expect(ccncLocation(card({ colors: "?", mana_value: 2 }))).toBeNull();
    expect(ccncLocation(card({ type_line: "Land // Land \u2014 Forest", mana_value: null }))).toBeNull();
    expect(libraryColor({ colors: "R, G", type_line: "Instant" })).toBe("M");
    expect(ccncLocation(card({ rarity: "rare", colors: "WUBG" }))).toBe("R-M-C");
    expect(libraryColor({ colors: "G", type_line: "Land Creature" })).toBe("L");
    expect(libraryColor({ colors: "?", type_line: "Artifact" })).toBeNull();
    expect(ccncLocation(card({ type_line: "Artifact - Creature", colors: "", mana_value: 2 }))).toBe("B-C-N-2");
    expect(ccncLocation(card({ type_line: "Artifact \u2014 Land", colors: "", mana_value: 2 }))).toBe("B-C-N-2");
    expect(ccncLocation(card({ type_line: "Land Creature \u2014 Dryad", colors: "", mana_value: null }))).toBe("B-L-C");
  });
});

describe("Physical Library API", () => {
  it("allows manual homes from automatic roles and validates them in backups", async () => {
    const { call, signUp, users, database } = await server();
    const collectionId = await signUp("ann");
    await call("ann", "POST", `/api/collections/${collectionId}/cards`, { cardId: "counter", quantity: 1, foil: false });
    const payload = { oracleId: "counter-oracle", revision: 0, roles: null, primaryMode: "manual", primaryId: "340", staple: false };
    const result = await call("ann", "PUT", `/api/collections/${collectionId}/library/classification`, payload);
    expect(result.statusCode).toBe(200);
    expect(result.json()).toMatchObject({ roles: null, primaryMode: "manual", primaryId: "340", revision: 1 });
    expect((await call("ann", "PUT", `/api/collections/${collectionId}/library/classification`, {
      ...payload, revision: 1, primaryId: "320",
    })).statusCode).toBe(400);
    const backup = createBackup(database, users.ann!.id);
    expect(inspectBackup(JSON.stringify(backup)).collectionEntryCount).toBe(1);
    const invalid = structuredClone(backup);
    invalid.physicalLibrary!.classifications[0]!.primary_id = "320";
    expect(() => inspectBackup(JSON.stringify(invalid))).toThrow(/invalid suggested primary/);
    restoreBackup(database, JSON.stringify(backup), users.ann!.id);
    const restored = (await call("ann", "GET", "/api/physical-library")).json().entries[0];
    expect(restored.library.classification).toMatchObject({ roles: null, primaryMode: "manual", primaryId: "340" });
    expect((await call("ann", "PUT", `/api/collections/${restored.collection_id}/library/classification`, {
      ...payload, revision: 1, primaryId: null,
    })).statusCode).toBe(200);
  });

  it("rejects malformed stored settings and classifications rather than hiding corruption", async () => {
    const { call, signUp, database } = await server();
    const id = await signUp("ann");
    await call("ann", "POST", `/api/collections/${id}/cards`, { cardId: "sage", foil: false });
    const settings = { revision: 0, shared: false, taxonomy: defaultTaxonomy() };
    await call("ann", "PUT", `/api/collections/${id}/library/settings`, settings);
    database.prepare("UPDATE physical_library_settings SET taxonomy = ? WHERE collection_id = ?").run("{bad", id);
    expect((await call("ann", "GET", "/api/physical-library")).statusCode).toBe(500);
    expect((await call("ann", "PUT", `/api/collections/${id}/library/settings`, { ...settings, revision: 1 })).statusCode).toBe(500);
    database.prepare("UPDATE physical_library_settings SET taxonomy = ? WHERE collection_id = ?").run("[]", id);
    expect((await call("ann", "GET", "/api/physical-library")).statusCode).toBe(500);
    database.prepare("UPDATE physical_library_settings SET taxonomy = ? WHERE collection_id = ?").run(JSON.stringify(settings.taxonomy), id);
    await call("ann", "PUT", `/api/collections/${id}/library/classification`, {
      oracleId: "sage-oracle", revision: 0, roles: [], primaryMode: "manual", primaryId: null, staple: false,
    });
    database.prepare("UPDATE physical_library_classifications SET roles = ? WHERE collection_id = ?").run("{bad", id);
    expect((await call("ann", "GET", "/api/physical-library")).statusCode).toBe(500);
    expect((await call("ann", "PUT", `/api/collections/${id}/library/classification`, {
      oracleId: "sage-oracle", revision: 1, roles: null, primaryMode: "auto", primaryId: null, staple: false,
    })).statusCode).toBe(500);
    database.prepare("UPDATE physical_library_classifications SET roles = ? WHERE collection_id = ?").run('["unknown"]', id);
    expect((await call("ann", "GET", "/api/physical-library")).statusCode).toBe(500);
  });

  it("returns linked decks separately from actual recorded locations", async () => {
    const { call, signUp, database, users } = await server();
    const collectionId = await signUp("ann");
    await call("ann", "POST", `/api/collections/${collectionId}/cards`, { cardId: "sage", quantity: 2, foil: false });
    database.prepare("INSERT INTO decks (id, name, format, mode, owner_id) VALUES ('deck-1', 'Elves', 'commander', 'theme', ?)").run(users.ann!.id);
    const deckCard = database.prepare("INSERT INTO deck_cards (deck_id, oracle_id, printing_id, quantity, zone) VALUES ('deck-1', 'sage-oracle', 'sage', 1, 'main')").run();
    database.prepare("INSERT INTO deck_links (deck_card_id, collection_id, card_id, foil, condition, language, proxy, quantity) VALUES (?, ?, 'sage', 0, 'NM', 'en', 0, 1)")
      .run(Number(deckCard.lastInsertRowid), collectionId);
    const entry = (await call("ann", "GET", "/api/physical-library")).json().entries[0];
    expect(entry.decks).toEqual([{ id: "deck-1", name: "Elves", quantity: 1 }]);
    expect(entry.library.locations).toEqual([]);
  });

  it("does not export another owner's custom design just because its oracle has a classification", async () => {
    const { call, signUp, database, users } = await server();
    const collectionId = await signUp("ann");
    await signUp("bob");
    const customId = `custom-${randomUUID()}`;
    cardInsertStatement(database).run(
      customId, "sage-oracle", "Private custom Sage", null, 3, "Creature", "Private design text",
      "G", "G", "{}", "tst", "Test Set", "4", "rare", null, "2024-01-01", null,
    );
    database.prepare("UPDATE cards SET custom = 1 WHERE id = ?").run(customId);
    database.prepare("INSERT INTO custom_cards (id, owner_id, design) VALUES (?, ?, ?)").run(customId, users.bob!.id, '{"private":"design"}');
    await call("ann", "POST", `/api/collections/${collectionId}/cards`, { cardId: "sage", foil: false });
    await call("ann", "PUT", `/api/collections/${collectionId}/library/classification`, {
      oracleId: "sage-oracle", revision: 0, roles: ["320"], primaryMode: "manual", primaryId: "320", staple: false,
    });
    const backup = createBackup(database, users.ann!.id);
    expect(backup.cards.some((card) => card.id === customId)).toBe(false);
    expect(backup.customCards.some((card) => card.id === customId)).toBe(false);
    expect(inspectBackup(JSON.stringify(backup)).collectionEntryCount).toBe(1);
  });

  it("cleans up an orphan classification when the last oracle metadata is permanently deleted", async () => {
    const { call, signUp, database, users } = await server();
    const collectionId = await signUp("ann");
    await call("ann", "POST", `/api/collections/${collectionId}/cards`, { cardId: "counter", foil: false });
    await call("ann", "PUT", `/api/collections/${collectionId}/library/classification`, {
      oracleId: "counter-oracle", revision: 0, roles: ["340"], primaryMode: "manual", primaryId: "340", staple: false,
    });
    await call("ann", "PUT", `/api/collections/${collectionId}/cards`, {
      items: [{ cardId: "counter", foil: false, quantity: 0 }],
    });
    database.prepare("DELETE FROM cards WHERE id = 'counter'").run();
    expect(database.prepare("SELECT 1 FROM physical_library_classifications WHERE oracle_id = 'counter-oracle'").get()).toBeUndefined();
    expect(() => inspectBackup(JSON.stringify(createBackup(database, users.ann!.id)))).not.toThrow();
  });
  it("shares owner-controlled taxonomy and classifications, revokes private data immediately, and checks revisions", async () => {
    const context = await server();
    const { call, users, signUp } = context;
    const collectionId = await signUp("ann");
    await signUp("bob");
    await call("ann", "POST", `/api/collections/${collectionId}/cards`, { cardId: "sage", quantity: 2, foil: false });

    let response = await call("ann", "GET", "/api/physical-library");
    let initial = response.json();
    expect(response.statusCode).toBe(200);
    expect(response.headers["cache-control"]).toBe("no-store");
    const ownerCollection = initial.collections.find((collection: { id: string }) => collection.id === collectionId);
    expect(ownerCollection).toMatchObject({ canEdit: true, shared: false, revision: 0 });
    expect(ownerCollection.taxonomy).toHaveLength(50);
    expect(initial.entries).toHaveLength(1);
    expect(initial.entries[0]).toMatchObject({
      oracle_text: expect.stringContaining("artifact or enchantment"),
      collection_id: collectionId,
      library: { classification: { roles: null, primaryMode: "auto", primaryId: null, staple: false, revision: 0 }, locations: [], revision: 0 },
    });

    const taxonomy = ownerCollection.taxonomy.map((node: { id: string; code: string; order: number }) => ({ ...node }));
    const roleA = taxonomy.find((node: { id: string }) => node.id === "310")!;
    const roleB = taxonomy.find((node: { id: string }) => node.id === "320")!;
    [roleA.code, roleB.code] = [roleB.code, roleA.code];
    const saved = await call("ann", "PUT", `/api/collections/${collectionId}/library/settings`, { revision: 0, shared: true, taxonomy });
    expect(saved.statusCode).toBe(200);
    expect(saved.json()).toMatchObject({ shared: true, revision: 1 });
    expect((await call("ann", "PUT", `/api/collections/${collectionId}/library/settings`, {
      revision: 0, shared: false, taxonomy,
    })).statusCode).toBe(409);
    const invalid = taxonomy.map((node: { id: string; code: string }) => node.id === "310" ? { ...node, code: "330" } : node);
    expect((await call("ann", "PUT", `/api/collections/${collectionId}/library/settings`, {
      revision: 1, shared: true, taxonomy: invalid,
    })).statusCode).toBe(400);

    await call("ann", "POST", "/api/shares", { kind: "collection", itemId: collectionId, toUser: users.bob!.id, mode: "share" });
    const offer = (await call("bob", "GET", "/api/shares")).json().inbox[0];
    await call("bob", "POST", `/api/shares/${offer.id}/accept`, { name: "Shared binder" });
    let member = (await call("bob", "GET", "/api/physical-library")).json();
    expect(member.collections.find((collection: { id: string }) => collection.id === collectionId))
      .toMatchObject({ canEdit: true, shared: true, revision: 1 });
    expect(member.entries[0].library.classification.roles).toBeNull();
    const classified = await call("bob", "PUT", `/api/collections/${collectionId}/library/classification`, {
      oracleId: "sage-oracle", revision: 0, roles: ["320", "640"], primaryMode: "manual", primaryId: "640", staple: false,
    });
    expect(classified.statusCode).toBe(200);
    expect(classified.json()).toMatchObject({ roles: ["320", "640"], primaryId: "640", revision: 1 });
    const updatedOwnerCollection = (await call("ann", "GET", "/api/physical-library")).json().collections
      .find((collection: { id: string }) => collection.id === collectionId);
    expect(updatedOwnerCollection.taxonomy.find((node: { id: string }) => node.id === "310").code).toBe("320");
    expect((await call("bob", "PUT", `/api/collections/${collectionId}/library/classification`, {
      oracleId: "sage-oracle", revision: 0, roles: [], primaryMode: "manual", primaryId: null, staple: false,
    })).statusCode).toBe(409);
    expect((await call("ann", "GET", "/api/physical-library")).json().entries[0].library.classification.roles).toEqual(["320", "640"]);

    const privateAgain = await call("ann", "PUT", `/api/collections/${collectionId}/library/settings`, {
      revision: 1, shared: false, taxonomy,
    });
    expect(privateAgain.json().revision).toBe(2);
    member = (await call("bob", "GET", "/api/physical-library")).json();
    const hiddenCollection = member.collections.find((collection: { id: string }) => collection.id === collectionId);
    expect(hiddenCollection).toMatchObject({ canEdit: false, shared: false, revision: 0 });
    expect(hiddenCollection.taxonomy).toEqual(defaultTaxonomy());
    expect(member.entries[0].library).toMatchObject({
      classification: { roles: null, revision: 0 }, locations: [], revision: 0,
    });
    expect((await call("bob", "PUT", `/api/collections/${collectionId}/library/classification`, {
      oracleId: "sage-oracle", revision: 0, roles: [], primaryMode: "manual", primaryId: null, staple: false,
    })).statusCode).toBe(403);
    await call("bob", "DELETE", `/api/members/collection/${collectionId}/${users.bob!.id}`);
    expect((await call("bob", "GET", "/api/physical-library")).json().collections)
      .not.toContainEqual(expect.objectContaining({ id: collectionId }));
  });

  it("preserves Library data when a collection is transferred and blocks a lossy merge", async () => {
    const { call, signUp, users } = await server();
    const collectionId = await signUp("ann");
    const destinationId = await signUp("bob");
    await call("ann", "POST", `/api/collections/${collectionId}/cards`, { cardId: "sage", quantity: 1, foil: false });
    const taxonomy = defaultTaxonomy();
    await call("ann", "PUT", `/api/collections/${collectionId}/library/settings`, { revision: 0, shared: true, taxonomy });
    await call("ann", "PUT", `/api/collections/${collectionId}/library/classification`, {
      oracleId: "sage-oracle", revision: 0, roles: ["320"], primaryMode: "manual", primaryId: "320", staple: false,
    });
    await call("ann", "PUT", `/api/collections/${collectionId}/library/locations`, {
      cardId: "sage", foil: 0, condition: "NM", language: "en", proxy: false, revision: 0,
      locations: [{ label: "Trade box", quantity: 1 }],
    });
    await call("ann", "POST", "/api/shares", {
      kind: "collection", itemId: collectionId, toUser: users.bob!.id, mode: "transfer",
    });
    const offer = (await call("bob", "GET", "/api/shares")).json().inbox[0];
    expect((await call("bob", "POST", `/api/shares/${offer.id}/accept`, { mergeInto: destinationId })).statusCode).toBe(409);
    expect((await call("ann", "GET", "/api/physical-library")).json().entries[0].library.locations)
      .toEqual([{ label: "Trade box", quantity: 1 }]);
    expect((await call("bob", "POST", `/api/shares/${offer.id}/accept`, {})).statusCode).toBe(200);
    const transferred = (await call("bob", "GET", "/api/physical-library")).json();
    expect(transferred.collections.find((collection: { id: string }) => collection.id === collectionId))
      .toMatchObject({ ownerId: users.bob!.id, shared: true, canEdit: true });
    expect(transferred.entries.find((entry: { collection_id: string }) => entry.collection_id === collectionId).library)
      .toMatchObject({ classification: { roles: ["320"] }, locations: [{ label: "Trade box", quantity: 1 }] });
  });

  it("allocates copies with CAS, prevents over-allocation and inventory changes, and safely clears on collection deletion", async () => {
    const { call, signUp, database } = await server();
    const collectionId = await signUp("ann");
    const destinationId = (await call("ann", "POST", "/api/collections", { name: "Other box" })).json().id as string;
    await call("ann", "POST", `/api/collections/${collectionId}/cards`, { cardId: "sage", quantity: 2, foil: false });
    const key = { cardId: "sage", foil: 0, condition: "NM", language: "en", proxy: false };
    let response = await call("ann", "PUT", `/api/collections/${collectionId}/library/locations`, {
      ...key, revision: 0, locations: [{ label: "Drawer A", quantity: 1 }, { label: "Binder 1", quantity: 1 }],
    });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      locations: [{ label: "Drawer A", quantity: 1 }, { label: "Binder 1", quantity: 1 }], revision: 1,
    });
    expect((await call("ann", "PUT", `/api/collections/${collectionId}/library/locations`, {
      ...key, revision: 0, locations: [],
    })).statusCode).toBe(409);
    expect((await call("ann", "PUT", `/api/collections/${collectionId}/library/locations`, {
      ...key, revision: 1, locations: [{ label: "Too many", quantity: 3 }],
    })).statusCode).toBe(400);
    expect((await call("ann", "PUT", `/api/collections/${collectionId}/cards`, {
      items: [{ ...key, quantity: 1 }],
    })).statusCode).toBe(409);
    expect((await call("ann", "POST", `/api/collections/${collectionId}/move`, {
      to: destinationId, items: [{ ...key, quantity: 1 }],
    })).statusCode).toBe(409);
    expect((await call("ann", "POST", `/api/collections/${collectionId}/printing`, {
      ...key, to: "sage-foil", quantity: 2,
    })).statusCode).toBe(409);
    expect((await call("ann", "POST", "/api/purchases", {
      kind: "card_sale", date: "2026-11-28",
      sales: [{ ...key, collectionId, quantity: 1, price: 1 }],
    })).statusCode).toBe(409);
    expect(Number(database.prepare("SELECT quantity FROM collection_cards WHERE collection_id = ? AND card_id = 'sage'").get(collectionId)?.quantity)).toBe(2);
    expect((await call("ann", "GET", "/api/physical-library")).json().entries[0].library.locations).toHaveLength(2);
    const clear = await call("ann", "PUT", `/api/collections/${collectionId}/library/locations`, { ...key, revision: 1, locations: [] });
    expect(clear.json()).toEqual({ locations: [], revision: 2 });
    await call("ann", "PUT", `/api/collections/${collectionId}/library/locations`, {
      ...key, revision: 2, locations: [{ label: "One allocated copy", quantity: 1 }],
    });
    expect((await call("ann", "PUT", `/api/collections/${collectionId}/cards`, {
      items: [{ ...key, quantity: 1 }],
    })).statusCode).toBe(409);
    const clearAgain = await call("ann", "PUT", `/api/collections/${collectionId}/library/locations`, {
      ...key, revision: 3, locations: [],
    });
    expect(clearAgain.json().revision).toBe(4);
    expect((await call("ann", "PUT", `/api/collections/${collectionId}/cards`, {
      items: [{ ...key, quantity: 1 }],
    })).statusCode).toBe(200);
    await call("ann", "PUT", `/api/collections/${collectionId}/library/locations`, {
      ...key, revision: 4, locations: [{ label: "Moved cards", quantity: 1 }],
    });
    expect((await call("ann", "DELETE", `/api/collections/${collectionId}`)).statusCode).toBe(200);
    expect(database.prepare("SELECT 1 FROM physical_library_locations WHERE collection_id = ?").get(collectionId)).toBeUndefined();
  });

  it("persists to disk, remaps restored collection data, and accepts backups without the optional Library section", async () => {
    const path = join(process.cwd(), `.physical-library-${randomUUID()}.sqlite`);
    const database = openDatabase(path);
    const context = await server(database);
    try {
      const { call, signUp, users } = context;
      const collectionId = await signUp("ann");
      await signUp("bob");
      await call("ann", "POST", `/api/collections/${collectionId}/cards`, { cardId: "sage", quantity: 2, foil: false });
      const taxonomy = defaultTaxonomy();
      const settings = await call("ann", "PUT", `/api/collections/${collectionId}/library/settings`, {
        revision: 0, shared: true, taxonomy,
      });
      const classification = await call("ann", "PUT", `/api/collections/${collectionId}/library/classification`, {
        oracleId: "sage-oracle", revision: 0, roles: null, primaryMode: "auto", primaryId: null, staple: true,
      });
      const key = { cardId: "sage", foil: 0, condition: "NM", language: "en", proxy: false };
      await call("ann", "PUT", `/api/collections/${collectionId}/library/locations`, {
        ...key, revision: 0, locations: [{ label: "Cabinet", quantity: 2 }],
      });
      expect(settings.statusCode).toBe(200);
      expect(classification.statusCode).toBe(200);
      await context.close();

      const reopened = openDatabase(path);
      try {
        expect(reopened.prepare("SELECT shared, revision FROM physical_library_settings WHERE collection_id = ?").get(collectionId))
          .toMatchObject({ shared: 1, revision: 1 });
        const backup = createBackup(reopened, users.ann!.id);
        const oldBackup = { ...backup } as Record<string, unknown>;
        delete oldBackup.physicalLibrary;
        expect(inspectBackup(JSON.stringify(oldBackup)).collectionCount).toBe(2);
        const malformedBackup = {
          ...backup,
          physicalLibrary: {
            ...backup.physicalLibrary!,
            locations: backup.physicalLibrary!.locations.map((item) => ({
              ...item, locations: [{ label: "Overallocated", quantity: 3 }],
            })),
          },
        };
        expect(() => inspectBackup(JSON.stringify(malformedBackup))).toThrow(/exceed the inventory quantity/);
        restoreBackup(reopened, JSON.stringify(backup), users.ann!.id);
        const restored = reopened.prepare("SELECT id FROM collections WHERE owner_id = ? AND name = 'Binder'").get(users.ann!.id);
        const restoredId = String(restored?.id);
        expect(restoredId).not.toBe(collectionId);
        expect(reopened.prepare("SELECT shared, revision FROM physical_library_settings WHERE collection_id = ?").get(restoredId))
          .toMatchObject({ shared: 1, revision: 1 });
        expect(reopened.prepare("SELECT roles, staple FROM physical_library_classifications WHERE collection_id = ? AND oracle_id = 'sage-oracle'").get(restoredId))
          .toMatchObject({ roles: null, staple: 1 });
        expect(reopened.prepare("SELECT label, quantity FROM physical_library_locations WHERE collection_id = ?").get(restoredId))
          .toMatchObject({ label: "Cabinet", quantity: 2 });
        const otherUserBackup = createBackup(reopened, users.bob!.id);
        expect(otherUserBackup.physicalLibrary).toEqual({ settings: [], classifications: [], locations: [] });
      } finally {
        reopened.close();
      }
    } finally {
      await context.close();
      for (const suffix of ["", "-wal", "-shm"]) rmSync(`${path}${suffix}`, { force: true });
    }
  });
});
