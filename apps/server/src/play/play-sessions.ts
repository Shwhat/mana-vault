import { randomUUID } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import type { ServerEvent } from "@mana-vault/playmat-protocol";
import { engineIdentity } from "./engine-identity.js";
import { PlaymatConnection, PlaymatRpcError } from "./playmat-connection.js";

export type PlaySessionOptions = Readonly<{
  url: string;
  timeoutMs?: number;
}>;

export type PlayerEvent = Readonly<{
  id: number;
  event: ServerEvent;
}>;

const MAX_EVENTS_PER_USER = 1000;
const GAME_EVENTS = new Set([
  "START_GAME", "GAME_INIT", "GAME_UPDATE_AND_INFORM", "GAME_INFORM_PERSONAL", "GAME_ERROR", "GAME_UPDATE",
  "GAME_TARGET", "GAME_CHOOSE_ABILITY", "GAME_CHOOSE_PILE", "GAME_CHOOSE_CHOICE", "GAME_ASK", "GAME_SELECT",
  "GAME_PLAY_MANA", "GAME_PLAY_XMANA", "GAME_GET_AMOUNT", "GAME_GET_MULTI_AMOUNT", "GAME_OVER", "END_GAME_INFO",
]);
const PLAYER_PROMPT_EVENTS = new Set([
  "GAME_TARGET", "GAME_CHOOSE_ABILITY", "GAME_CHOOSE_PILE", "GAME_CHOOSE_CHOICE", "GAME_ASK", "GAME_SELECT",
  "GAME_PLAY_MANA", "GAME_PLAY_XMANA", "GAME_GET_AMOUNT", "GAME_GET_MULTI_AMOUNT",
]);
const GAME_STATE_EVENTS = new Set(["GAME_INIT", "GAME_UPDATE", "GAME_UPDATE_AND_INFORM", "GAME_INFORM_PERSONAL"]);

type GameSnapshot = { state?: PlayerEvent; prompt?: PlayerEvent };

class PlaySessionEndedError extends Error {}
export class PlaySessionTakenOverError extends Error {
  constructor() { super("The engine session was signed in elsewhere. Automatic recovery has stopped."); }
}

export type InterruptedEngineGame = { gameId: string; reason: "server_restart"; interruptedAt: string };

export class PlaySessionManager {
  readonly #connections = new Map<number, Promise<PlaymatConnection>>();
  readonly #events = new Map<number, PlayerEvent[]>();
  readonly #games = new Map<number, Set<string>>();
  readonly #gameSnapshots = new Map<number, Map<string, GameSnapshot>>();
  readonly #gamesToRestore = new Map<number, Set<string>>();
  readonly #gameMessageIds = new Map<number, Map<string, number>>();
  readonly #claimedGameMessages = new Map<number, Map<string, string>>();
  readonly #listeners = new Map<number, Set<(event: PlayerEvent) => void>>();
  readonly #takenOver = new Set<number>();
  readonly #streams = new Map<number, string>();
  readonly #initialStream = randomUUID();
  #nextEventId = 0;

  constructor(
    private readonly database: DatabaseSync,
    private readonly options: PlaySessionOptions,
  ) {
    database.exec(`
      CREATE TABLE IF NOT EXISTS play_engine_games (
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        game_id TEXT NOT NULL,
        status TEXT NOT NULL CHECK(status IN ('active', 'interrupted')),
        interrupted_at TEXT,
        PRIMARY KEY(user_id, game_id)
      );
      UPDATE play_engine_games SET status = 'interrupted', interrupted_at = CURRENT_TIMESTAMP WHERE status = 'active';
    `);
  }

  eventStream(userId: number): string {
    return this.#streams.get(userId) ?? this.#initialStream;
  }

  interruptedGames(userId: number): InterruptedEngineGame[] {
    return this.database.prepare(
      "SELECT game_id, interrupted_at FROM play_engine_games WHERE user_id = ? AND status = 'interrupted' ORDER BY interrupted_at DESC LIMIT 50",
    ).all(userId).map((row) => ({ gameId: String(row.game_id), reason: "server_restart", interruptedAt: String(row.interrupted_at) }));
  }

  dismissInterruptedGame(userId: number, gameId: string): boolean {
    return this.database.prepare(
      "DELETE FROM play_engine_games WHERE user_id = ? AND game_id = ? AND status = 'interrupted'",
    ).run(userId, gameId).changes > 0;
  }

  snapshotEvents(userId: number): PlayerEvent[] {
    const events = this.activeGames(userId).flatMap((game) => game.events);
    events.push(...(this.#events.get(userId) ?? []).filter(({ event }) => event.method === "GAME_OVER" || event.method === "END_GAME_INFO"));
    return events.sort((a, b) => a.id - b.id);
  }

  cursorExpired(userId: number, afterId: number): boolean {
    const queue = this.#events.get(userId);
    return queue?.length === MAX_EVENTS_PER_USER && afterId < queue[0]!.id;
  }

  async connectionFor(userId: number): Promise<PlaymatConnection> {
    if (this.#takenOver.has(userId)) throw new PlaySessionTakenOverError();
    const existing = this.#connections.get(userId);
    if (existing) {
      const connection = await existing;
      const current = this.#connections.get(userId);
      if (current !== existing) {
        if (!current) throw new Error("Playmat session ended while connecting");
        return current;
      }
      if (!connection.isClosed && !this.#gamesToRestore.get(userId)?.size) return connection;
      if (connection.wasTakenOver) {
        this.#connections.delete(userId);
        this.#takenOver.add(userId);
        throw new PlaySessionTakenOverError();
      }
      if (connection.isClosed) {
        this.#streams.set(userId, randomUUID());
        this.#events.delete(userId);
        this.#gameSnapshots.delete(userId);
        this.#gameMessageIds.delete(userId);
        this.#claimedGameMessages.delete(userId);
      }

      let restored: PlaymatConnection | undefined;
      let reconnecting: Promise<PlaymatConnection>;
      reconnecting = Promise.resolve().then(async () => {
        restored = connection.isClosed ? await connection.reconnect() : connection;
        if (this.#connections.get(userId) !== reconnecting) {
          throw new PlaySessionEndedError("Playmat session ended while reconnecting");
        }
        if (restored !== connection) this.#gamesToRestore.set(userId, new Set(this.#games.get(userId)));
        const remaining = this.#gamesToRestore.get(userId);
        for (const gameId of remaining ?? []) {
          if (!this.ownsGame(userId, gameId)) {
            remaining?.delete(gameId);
            continue;
          }
          const joined = await restored.call("gameJoin", gameId, restored.sessionId);
          if (joined !== true) throw new Error("Playmat could not restore the active game");
          // Restored login can publish the new stream's state before the idempotent gameJoin.
          if (!this.#gameSnapshots.get(userId)?.get(gameId)?.state && this.ownsGame(userId, gameId)) {
            await this.waitForEvent(userId, 0, (event) =>
              event.kind === "event" && event.objectId === gameId && (GAME_STATE_EVENTS.has(event.method) || event.method === "GAME_OVER"),
            this.options.timeoutMs ?? 15_000);
          }
          remaining?.delete(gameId);
        }
        if (this.#connections.get(userId) !== reconnecting) {
          throw new PlaySessionEndedError("Playmat session ended while reconnecting");
        }
        this.#gamesToRestore.delete(userId);
        return restored;
      }).catch(async (error: unknown) => {
        if (this.#connections.get(userId) === reconnecting) {
          this.#connections.set(userId, restored ? Promise.resolve(restored) : existing);
        } else {
          if (restored && !restored.isClosed) await restored.disconnect();
          throw new PlaySessionEndedError("Playmat session ended while reconnecting", { cause: error });
        }
        if (error instanceof PlaymatRpcError && error.reason === "signedInElsewhere") {
          this.#takenOver.add(userId);
          throw new PlaySessionTakenOverError();
        }
        throw error;
      });
      this.#connections.set(userId, reconnecting);
      return reconnecting;
    }

    let opening: Promise<PlaymatConnection>;
    opening = PlaymatConnection.connect({
      url: this.options.url,
      engineName: engineIdentity(this.database, userId),
      timeoutMs: this.options.timeoutMs,
      onEvent: (event) => this.#recordEvent(userId, event),
    }).catch((error: unknown) => {
      if (this.#connections.get(userId) === opening) this.#connections.delete(userId);
      if (error instanceof PlaymatRpcError && error.reason === "signedInElsewhere") {
        this.#takenOver.add(userId);
        throw new PlaySessionTakenOverError();
      }
      throw error;
    });
    this.#connections.set(userId, opening);
    const connection = await opening;
    if (this.#connections.get(userId) !== opening) {
      await connection.disconnect();
      throw new Error("Playmat session ended while connecting");
    }
    return connection;
  }

  startSession(userId: number): Promise<PlaymatConnection> {
    this.#takenOver.delete(userId);
    return this.connectionFor(userId);
  }

  eventsFor(userId: number, afterId: number, limit = 100): readonly PlayerEvent[] {
    return (this.#events.get(userId) ?? [])
      .filter(({ id }) => id > afterId)
      .slice(0, limit);
  }

  latestEventId(userId: number): number {
    return this.#events.get(userId)?.at(-1)?.id ?? this.#nextEventId;
  }

  async waitForEvent(
    userId: number,
    afterId: number,
    predicate: (event: ServerEvent) => boolean,
    timeoutMs = 15_000,
  ): Promise<PlayerEvent> {
    const queued = this.eventsFor(userId, afterId, MAX_EVENTS_PER_USER).find(({ event }) => predicate(event));
    if (queued) return queued;
    return new Promise((resolve, reject) => {
      const listeners = this.#listeners.get(userId) ?? new Set<(event: PlayerEvent) => void>();
      const cleanup = () => {
        clearTimeout(timer);
        listeners.delete(listener);
        if (!listeners.size) this.#listeners.delete(userId);
      };
      const listener = (playerEvent: PlayerEvent) => {
        if (playerEvent.id <= afterId || !predicate(playerEvent.event)) return;
        cleanup();
        resolve(playerEvent);
      };
      const timer = setTimeout(() => {
        cleanup();
        reject(new Error("Timed out waiting for the Playmat game event"));
      }, timeoutMs);
      listeners.add(listener);
      this.#listeners.set(userId, listeners);
    });
  }

  registerGame(userId: number, gameId: string): void {
    this.database.prepare(
      "INSERT INTO play_engine_games (user_id, game_id, status) VALUES (?, ?, 'active') ON CONFLICT(user_id, game_id) DO UPDATE SET status = 'active', interrupted_at = NULL",
    ).run(userId, gameId);
    const games = this.#games.get(userId) ?? new Set<string>();
    games.add(gameId);
    this.#games.set(userId, games);
  }

  activeGames(userId: number): { gameId: string; events: PlayerEvent[] }[] {
    return [...(this.#games.get(userId) ?? [])].map((gameId) => {
      const snapshot = this.#gameSnapshots.get(userId)?.get(gameId);
      const prompt = snapshot?.prompt;
      const currentPrompt = prompt && this.#gameMessageIds.get(userId)?.get(gameId) === prompt.event.messageId
        ? prompt : undefined;
      const events = [snapshot?.state, currentPrompt].filter((event): event is PlayerEvent => event !== undefined);
      return { gameId, events: events.sort((a, b) => a.id - b.id) };
    });
  }

  unregisterGame(userId: number, gameId: string): void {
    this.database.prepare("DELETE FROM play_engine_games WHERE user_id = ? AND game_id = ?").run(userId, gameId);
    const games = this.#games.get(userId);
    games?.delete(gameId);
    if (!games?.size) this.#games.delete(userId);
    const snapshots = this.#gameSnapshots.get(userId);
    snapshots?.delete(gameId);
    if (!snapshots?.size) this.#gameSnapshots.delete(userId);
    const messageIds = this.#gameMessageIds.get(userId);
    messageIds?.delete(gameId);
    if (!messageIds?.size) this.#gameMessageIds.delete(userId);
    const claimed = this.#claimedGameMessages.get(userId);
    claimed?.delete(gameId);
    if (!claimed?.size) this.#claimedGameMessages.delete(userId);
  }

  ownsGame(userId: number, gameId: string): boolean {
    return this.#games.get(userId)?.has(gameId) ?? false;
  }

  claimGameMessage(userId: number, gameId: string, messageId: number): boolean {
    if (this.#gameMessageIds.get(userId)?.get(gameId) !== messageId) return false;
    const claimed = this.#claimedGameMessages.get(userId) ?? new Map<string, string>();
    if (claimed.has(gameId)) return false;
    claimed.set(gameId, this.eventStream(userId));
    this.#claimedGameMessages.set(userId, claimed);
    return true;
  }

  finishGameMessage(userId: number, gameId: string, messageId: number, accepted: boolean, stream = this.eventStream(userId)): void {
    const claimed = this.#claimedGameMessages.get(userId);
    if (claimed?.get(gameId) !== stream) return;
    claimed?.delete(gameId);
    if (!claimed?.size) this.#claimedGameMessages.delete(userId);
    if (accepted && this.#gameMessageIds.get(userId)?.get(gameId) === messageId) {
      this.#gameMessageIds.get(userId)?.delete(gameId);
    }
  }

  async disconnectUser(userId: number, preserveInterruptionNotice = false): Promise<void> {
    if (!preserveInterruptionNotice) this.database.prepare("DELETE FROM play_engine_games WHERE user_id = ? AND status = 'active'").run(userId);
    const connection = this.#connections.get(userId);
    this.#connections.delete(userId);
    this.#takenOver.delete(userId);
    this.#events.delete(userId);
    this.#games.delete(userId);
    this.#gameSnapshots.delete(userId);
    this.#gamesToRestore.delete(userId);
    this.#gameMessageIds.delete(userId);
    this.#claimedGameMessages.delete(userId);
    this.#streams.set(userId, randomUUID());
    if (!connection) return;
    try {
      await (await connection).disconnect();
    } catch (error) {
      if (!(error instanceof PlaySessionEndedError)) throw error;
    }
  }

  async disconnectIfUnauthorized(userId: number): Promise<void> {
    const account = this.database.prepare("SELECT disabled FROM users WHERE id = ?").get(userId);
    const session = this.database.prepare(
      "SELECT 1 FROM sessions WHERE user_id = ? AND expires_at > ? LIMIT 1",
    ).get(userId, Date.now());
    const device = this.database.prepare("SELECT 1 FROM devices WHERE user_id = ? LIMIT 1").get(userId);
    if (account && Number(account.disabled) === 0 && (session || device)) return;
    await this.disconnectUser(userId);
  }

  async disconnectAll(onError: (userId: number, error: unknown) => void, forRestart = false): Promise<void> {
    if (forRestart) this.database.exec("UPDATE play_engine_games SET status = 'interrupted', interrupted_at = CURRENT_TIMESTAMP WHERE status = 'active'");
    const userIds = [...this.#connections.keys()];
    const results = await Promise.allSettled(userIds.map((userId) => this.disconnectUser(userId, forRestart)));
    this.#takenOver.clear();
    results.forEach((result, index) => {
      if (result.status === "rejected") onError(userIds[index]!, result.reason);
    });
  }

  startExpirySweep(onError: (userId: number, error: unknown) => void): () => void {
    const timer = setInterval(() => {
      void this.#disconnectExpired(onError);
    }, 60_000);
    timer.unref();
    return () => clearInterval(timer);
  }

  #recordEvent(userId: number, event: ServerEvent): void {
    if (!this.#connections.has(userId) || event.kind !== "event" || !GAME_EVENTS.has(event.method)) return;
    const queue = this.#events.get(userId) ?? [];
    const playerEvent = Object.freeze({ id: ++this.#nextEventId, event });
    queue.push(playerEvent);
    if (queue.length > MAX_EVENTS_PER_USER) queue.splice(0, queue.length - MAX_EVENTS_PER_USER);
    this.#events.set(userId, queue);
    if (event.objectId && this.ownsGame(userId, event.objectId)
      && (GAME_STATE_EVENTS.has(event.method) || PLAYER_PROMPT_EVENTS.has(event.method))) {
      const snapshots = this.#gameSnapshots.get(userId) ?? new Map<string, GameSnapshot>();
      const snapshot = snapshots.get(event.objectId) ?? {};
      if (GAME_STATE_EVENTS.has(event.method)) snapshot.state = playerEvent;
      if (PLAYER_PROMPT_EVENTS.has(event.method)) snapshot.prompt = playerEvent;
      snapshots.set(event.objectId, snapshot);
      this.#gameSnapshots.set(userId, snapshots);
    }
    if (event.objectId && PLAYER_PROMPT_EVENTS.has(event.method)) {
      const messageIds = this.#gameMessageIds.get(userId) ?? new Map<string, number>();
      messageIds.set(event.objectId, event.messageId);
      this.#gameMessageIds.set(userId, messageIds);
    }
    if (event.objectId && event.method === "GAME_OVER" && this.ownsGame(userId, event.objectId)) this.unregisterGame(userId, event.objectId);
    for (const listener of [...(this.#listeners.get(userId) ?? [])]) listener(playerEvent);
  }

  async #disconnectExpired(onError: (userId: number, error: unknown) => void): Promise<void> {
    for (const userId of this.#connections.keys()) {
      try {
        await this.disconnectIfUnauthorized(userId);
      } catch (error) {
        onError(userId, error);
      }
    }
  }
}
