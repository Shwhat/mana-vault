import type { FastifyInstance, FastifyReply } from "fastify";
import type { DatabaseSync } from "node:sqlite";
import { access, entryColumns, listCollections, toEntry } from "./library.js";
import { collectionLinks, rowKey } from "./links.js";
import {
  defaultTaxonomy, suggestRoles, type Classification, type TaxonomyNode, validateTaxonomy,
} from "./physical-library-model.js";

type CopyKey = { cardId: string; foil: number; condition: string; language: string; proxy: boolean };
type Location = { label: string; quantity: number };

const defaultClassification = (): Classification => ({
  roles: null, primaryMode: "auto", primaryId: null, staple: false, revision: 0,
});
const intRevision = (value: unknown): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
const roleIds = new Set(defaultTaxonomy().filter((node) => node.parentId !== null).map((node) => node.id));
const validRoles = (roles: unknown): roles is string[] | null =>
  roles === null || (Array.isArray(roles) && roles.length <= roleIds.size &&
    roles.every((role) => typeof role === "string" && roleIds.has(role)) && new Set(roles).size === roles.length);

function storedJson(value: unknown, description: string): unknown {
  if (typeof value !== "string") throw new Error(`Invalid stored Physical Library ${description}`);
  try { return JSON.parse(value) as unknown; } catch { throw new Error(`Invalid stored Physical Library ${description}`); }
}

function librarySettings(database: DatabaseSync, collectionId: string, owner: boolean, sharedToMember: boolean) {
  const row = database.prepare(
    "SELECT shared, revision, taxonomy FROM physical_library_settings WHERE collection_id = ?",
  ).get(collectionId);
  if (!owner && !sharedToMember) {
    return { shared: false, revision: 0, taxonomy: defaultTaxonomy() };
  }
  if (!row) return { shared: false, revision: 0, taxonomy: defaultTaxonomy() };
  const taxonomy = storedJson(row.taxonomy, "taxonomy");
  if (!validateTaxonomy(taxonomy) || (row.shared !== 0 && row.shared !== 1) || !intRevision(row.revision)) {
    throw new Error("Invalid stored Physical Library settings");
  }
  return {
    shared: row.shared === 1,
    revision: row.revision,
    taxonomy,
  };
}

function classificationOf(database: DatabaseSync, collectionId: string, oracleId: string, allowed: boolean): Classification {
  if (!allowed) return defaultClassification();
  const row = database.prepare(
    "SELECT roles, primary_mode, primary_id, staple, revision FROM physical_library_classifications WHERE collection_id = ? AND oracle_id = ?",
  ).get(collectionId, oracleId);
  if (!row) return defaultClassification();
  const roles = row.roles === null ? null : storedJson(row.roles, "roles");
  if (!validRoles(roles) || (row.primary_mode !== "manual" && row.primary_mode !== "auto") ||
    (row.primary_id !== null && (typeof row.primary_id !== "string" || !roleIds.has(row.primary_id))) ||
    (row.primary_mode === "auto" && row.primary_id !== null) ||
    (row.primary_id !== null && roles !== null && !roles.includes(String(row.primary_id))) ||
    (row.staple !== 0 && row.staple !== 1) || !intRevision(row.revision)) {
    throw new Error("Invalid stored Physical Library classification");
  }
  return {
    roles,
    primaryMode: row.primary_mode,
    primaryId: row.primary_id as string | null,
    staple: row.staple === 1,
    revision: row.revision,
  };
}

function locationsOf(database: DatabaseSync, key: CopyKey, collectionId: string, allowed: boolean) {
  if (!allowed) return { locations: [] as Location[], revision: 0 };
  const row = database.prepare(
    `SELECT revision FROM physical_library_location_revisions
     WHERE collection_id = ? AND card_id = ? AND foil = ? AND condition = ? AND language = ? AND proxy = ?`,
  ).get(collectionId, key.cardId, key.foil, key.condition, key.language, key.proxy ? 1 : 0);
  const locations = database.prepare(
    `SELECT label, quantity FROM physical_library_locations
     WHERE collection_id = ? AND card_id = ? AND foil = ? AND condition = ? AND language = ? AND proxy = ?
     ORDER BY label COLLATE NOCASE`,
  ).all(collectionId, key.cardId, key.foil, key.condition, key.language, key.proxy ? 1 : 0)
    .map((item) => ({ label: String(item.label), quantity: Number(item.quantity) }));
  return { locations, revision: Number(row?.revision ?? 0) };
}

function editable(database: DatabaseSync, collectionId: string, userId: number) {
  const permission = access(database, "collection", collectionId, userId);
  if (!permission) return null;
  const row = database.prepare("SELECT kind FROM collections WHERE id = ?").get(collectionId);
  if (row?.kind !== "collection") return null;
  const shared = Boolean(database.prepare(
    "SELECT shared FROM physical_library_settings WHERE collection_id = ?",
  ).get(collectionId)?.shared);
  return { ...permission, shared, canEdit: permission.role === "owner" || shared };
}

function conflict(reply: FastifyReply, message: string) {
  return reply.code(409).send({ error: message });
}

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : "Could not save Physical Library data";
}

function parseCopyKey(value: unknown): CopyKey | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const body = value as Record<string, unknown>;
  if (typeof body.cardId !== "string" || !body.cardId || body.cardId.length > 200 ||
    (body.foil !== 0 && body.foil !== 1 && body.foil !== 2) ||
    typeof body.condition !== "string" || !["M", "NM", "LP", "MP", "HP", "DMG"].includes(body.condition) ||
    typeof body.language !== "string" || !/^[a-z]{2,3}(?:-[a-z0-9]{2,8})?$/i.test(body.language) ||
    typeof body.proxy !== "boolean") return null;
  return {
    cardId: body.cardId, foil: body.foil, condition: body.condition, language: body.language, proxy: body.proxy,
  };
}

function begin(database: DatabaseSync): void {
  database.exec("BEGIN IMMEDIATE");
}

function finish(database: DatabaseSync, work: () => void): void {
  begin(database);
  try {
    work();
    database.exec("COMMIT");
  } catch (error) {
    database.exec("ROLLBACK");
    throw error;
  }
}

export function registerPhysicalLibraryRoutes(app: FastifyInstance, database: DatabaseSync): void {
  app.get("/api/physical-library", async (request, reply) => {
    reply.header("cache-control", "no-store");
    const userId = request.user!.id;
    const collections = listCollections(database, userId)
      .filter((collection) => collection.kind === "collection")
      .map((collection) => {
        const permission = access(database, "collection", collection.id, userId)!;
        const setting = librarySettings(database, collection.id, permission.role === "owner", false);
        const shared = permission.role === "owner" ? setting.shared : Boolean(
          database.prepare("SELECT shared FROM physical_library_settings WHERE collection_id = ?").get(collection.id)?.shared,
        );
        const canEdit = permission.role === "owner" || shared;
        const settings = permission.role === "owner"
          ? setting
          : librarySettings(database, collection.id, false, shared);
        return {
          id: collection.id,
          name: collection.name,
          ownerId: permission.ownerId,
          canEdit,
          shared,
          revision: settings.revision,
          taxonomy: settings.taxonomy,
        };
      });
    const entries = collections.flatMap((collection) => {
      const links = collectionLinks(database, collection.id);
      return database.prepare(
        `SELECT ${entryColumns()}, c.oracle_text, i.collection_id
         FROM collection_cards i JOIN cards c ON c.id = i.card_id
         WHERE i.collection_id = ? ORDER BY c.name COLLATE NOCASE, c.set_code, c.collector_number, i.foil, i.condition, i.language, i.proxy`,
      ).all(collection.id).map((row) => {
        const entry = toEntry(row);
        const key: CopyKey = {
          cardId: String(row.id), foil: Number(row.foil), condition: String(row.condition),
          language: String(row.language), proxy: Boolean(entry.proxy),
        };
        return {
          ...entry,
          oracle_text: row.oracle_text === null ? null : String(row.oracle_text),
          collection_id: collection.id,
          collection_name: collection.name,
          decks: links.get(rowKey(key.cardId, key.foil, key.condition, key.language, key.proxy)) ?? [],
          library: {
            classification: classificationOf(database, collection.id, String(row.oracle_id), collection.canEdit),
            ...locationsOf(database, key, collection.id, collection.canEdit),
          },
        };
      });
    });
    return { collections, entries };
  });

  app.put<{ Params: { collectionId: string }; Body: unknown }>(
    "/api/collections/:collectionId/library/settings",
    async (request, reply) => {
      const body = request.body as Record<string, unknown> | null;
      if (!body || typeof body !== "object" || !intRevision(body.revision) || typeof body.shared !== "boolean" ||
        !validateTaxonomy(body.taxonomy)) {
        return reply.code(400).send({ error: "Provide a revision, sharing setting, and complete valid taxonomy" });
      }
      const requestedRevision = body.revision as number;
      const requestedShared = body.shared as boolean;
      const requestedTaxonomy = body.taxonomy as TaxonomyNode[];
      const userId = request.user!.id;
      const collectionId = request.params.collectionId;
      let updated: ReturnType<typeof librarySettings> | undefined;
      try {
        finish(database, () => {
          const permission = editable(database, collectionId, userId);
          if (!permission) throw new RouteError(404, "Collection not found");
          if (permission.role !== "owner" && !permission.shared) throw new RouteError(403, "The collection owner has not shared Library data");
          if (permission.role !== "owner" && requestedShared !== permission.shared) {
            throw new RouteError(403, "Only the collection owner can change Library sharing");
          }
          const current = librarySettings(database, collectionId, permission.role === "owner", permission.shared);
          if (requestedRevision !== current.revision) throw new RouteError(409, "Physical Library settings changed; reload before saving");
          const revision = current.revision + 1;
          database.prepare(
            `INSERT INTO physical_library_settings (collection_id, shared, revision, taxonomy) VALUES (?, ?, ?, ?)
             ON CONFLICT(collection_id) DO UPDATE SET shared = excluded.shared, revision = excluded.revision, taxonomy = excluded.taxonomy`,
          ).run(collectionId, requestedShared ? 1 : 0, revision, JSON.stringify(requestedTaxonomy));
          updated = { shared: requestedShared, revision, taxonomy: requestedTaxonomy };
        });
      } catch (error) {
        if (error instanceof RouteError) return reply.code(error.status).send({ error: error.message });
        throw error;
      }
      return updated;
    },
  );

  app.put<{ Params: { collectionId: string }; Body: unknown }>(
    "/api/collections/:collectionId/library/classification",
    async (request, reply) => {
      const body = request.body as Record<string, unknown> | null;
      const roles = body?.roles;
      if (!body || typeof body !== "object" || typeof body.oracleId !== "string" || !body.oracleId ||
        body.oracleId.length > 200 || !intRevision(body.revision) || !validRoles(roles) ||
        (body.primaryMode !== "auto" && body.primaryMode !== "manual") ||
        (body.primaryId !== null && typeof body.primaryId !== "string") ||
        typeof body.staple !== "boolean" ||
        (body.primaryMode === "auto" && body.primaryId !== null) ||
        (body.primaryId !== null && (!roleIds.has(body.primaryId as string) ||
          (roles !== null && !roles.includes(body.primaryId as string))))) {
        return reply.code(400).send({ error: "Provide a valid classification, role selection, primary role, and revision" });
      }
      const oracleId = body.oracleId as string;
      const requestedRevision = body.revision as number;
      const requestedRoles = roles as string[] | null;
      const primaryMode = body.primaryMode as "auto" | "manual";
      const primaryId = body.primaryId as string | null;
      const staple = body.staple as boolean;
      const userId = request.user!.id;
      const collectionId = request.params.collectionId;
      let updated: Classification | undefined;
      try {
        finish(database, () => {
          const permission = editable(database, collectionId, userId);
          if (!permission) throw new RouteError(404, "Collection not found");
          if (!permission.canEdit) throw new RouteError(403, "The collection owner has not shared Library data");
          const cards = database.prepare(
            `SELECT DISTINCT c.type_line, c.oracle_text FROM collection_cards i JOIN cards c ON c.id = i.card_id
             WHERE i.collection_id = ? AND c.oracle_id = ?`,
          ).all(collectionId, oracleId);
          if (!cards.length) throw new RouteError(404, "Card not found in this collection");
          if (requestedRoles === null && primaryId !== null && !cards.some((card) =>
            suggestRoles({ type_line: String(card.type_line), oracle_text: card.oracle_text === null ? null : String(card.oracle_text) }).includes(primaryId))) {
            throw new RouteError(400, "The manual primary role must be among the card's suggested roles");
          }
          const current = classificationOf(database, collectionId, oracleId, true);
          if (requestedRevision !== current.revision) throw new RouteError(409, "Card classification changed; reload before saving");
          const revision = current.revision + 1;
          database.prepare(
            `INSERT INTO physical_library_classifications
              (collection_id, oracle_id, roles, primary_mode, primary_id, staple, revision)
             VALUES (?, ?, ?, ?, ?, ?, ?)
             ON CONFLICT(collection_id, oracle_id) DO UPDATE SET roles = excluded.roles, primary_mode = excluded.primary_mode,
               primary_id = excluded.primary_id, staple = excluded.staple, revision = excluded.revision`,
          ).run(collectionId, oracleId, requestedRoles === null ? null : JSON.stringify(requestedRoles),
            primaryMode, primaryId, staple ? 1 : 0, revision);
          updated = {
            roles: requestedRoles === null ? null : [...requestedRoles],
            primaryMode,
            primaryId,
            staple,
            revision,
          };
        });
      } catch (error) {
        if (error instanceof RouteError) return reply.code(error.status).send({ error: error.message });
        throw error;
      }
      return updated;
    },
  );

  app.put<{ Params: { collectionId: string }; Body: unknown }>(
    "/api/collections/:collectionId/library/locations",
    async (request, reply) => {
      const body = request.body as Record<string, unknown> | null;
      const key = parseCopyKey(body);
      const locations = body?.locations;
      if (!body || !key || !intRevision(body.revision) || !Array.isArray(locations) || locations.length > 100 ||
        !locations.every((location) => location && typeof location === "object" && !Array.isArray(location) &&
          typeof location.label === "string" && location.label.trim().length > 0 && location.label.trim().length <= 120 &&
          !/[\u0000-\u001f\u007f]/.test(location.label) && intRevision(location.quantity) && location.quantity > 0 && location.quantity <= 10_000)) {
        return reply.code(400).send({ error: "Provide an inventory row, revision, and valid physical locations" });
      }
      const normalized = (locations as Location[]).map((location) => ({ label: location.label.trim(), quantity: location.quantity }));
      if (new Set(normalized.map((location) => location.label.toLocaleLowerCase())).size !== normalized.length) {
        return reply.code(400).send({ error: "Physical location labels must be unique for this inventory row" });
      }
      const total = normalized.reduce((sum, location) => sum + location.quantity, 0);
      const userId = request.user!.id;
      const collectionId = request.params.collectionId;
      let result: { locations: Location[]; revision: number } | undefined;
      try {
        finish(database, () => {
          const permission = editable(database, collectionId, userId);
          if (!permission) throw new RouteError(404, "Collection not found");
          if (!permission.canEdit) throw new RouteError(403, "The collection owner has not shared Library data");
          const copy = database.prepare(
            `SELECT quantity FROM collection_cards
             WHERE collection_id = ? AND card_id = ? AND foil = ? AND condition = ? AND language = ? AND proxy = ?`,
          ).get(collectionId, key.cardId, key.foil, key.condition, key.language, key.proxy ? 1 : 0);
          if (!copy) throw new RouteError(404, "Inventory row not found in this collection");
          if (total > Number(copy.quantity)) throw new RouteError(400, "Location quantities cannot exceed the inventory row quantity");
          const current = locationsOf(database, key, collectionId, true);
          if (body.revision !== current.revision) throw new RouteError(409, "Physical locations changed; reload before saving");
          const revision = current.revision + 1;
          database.prepare(
            `INSERT INTO physical_library_location_revisions
              (collection_id, card_id, foil, condition, language, proxy, revision)
             VALUES (?, ?, ?, ?, ?, ?, ?)
             ON CONFLICT(collection_id, card_id, foil, condition, language, proxy) DO UPDATE SET revision = excluded.revision`,
          ).run(collectionId, key.cardId, key.foil, key.condition, key.language, key.proxy ? 1 : 0, revision);
          database.prepare(
            `DELETE FROM physical_library_locations
             WHERE collection_id = ? AND card_id = ? AND foil = ? AND condition = ? AND language = ? AND proxy = ?`,
          ).run(collectionId, key.cardId, key.foil, key.condition, key.language, key.proxy ? 1 : 0);
          const insert = database.prepare(
            `INSERT INTO physical_library_locations
              (collection_id, card_id, foil, condition, language, proxy, label, quantity)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          );
          for (const location of normalized) {
            insert.run(collectionId, key.cardId, key.foil, key.condition, key.language, key.proxy ? 1 : 0, location.label, location.quantity);
          }
          result = { locations: normalized, revision };
        });
      } catch (error) {
        if (error instanceof RouteError) return reply.code(error.status).send({ error: error.message });
        const message = errorText(error);
        if (message.startsWith("Physical Library conflict:")) return conflict(reply, message);
        throw error;
      }
      return result;
    },
  );
}

class RouteError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}
