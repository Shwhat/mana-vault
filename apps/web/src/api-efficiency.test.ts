import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RequestCache } from "./request-cache";
import { startPolling } from "./polling";

vi.mock("./android/offline", () => ({ appRequest: vi.fn() }));
const platform = vi.hoisted(() => ({ app: false, server: "one", token: "token-one" }));
vi.mock("./android/platform", () => ({
  isApp: () => platform.app,
  appSettings: () => ({ server: platform.server, token: platform.token }),
  apiUrl: (url: string) => url,
  saveBlob: vi.fn(),
}));

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => { resolve = done; });
  return { promise, resolve };
}

let visibility = "visible";
let documentEvents: EventTarget;

beforeEach(() => {
  vi.resetModules();
  vi.useFakeTimers();
  platform.app = false;
  visibility = "visible";
  documentEvents = new EventTarget();
  Object.defineProperty(documentEvents, "visibilityState", { get: () => visibility });
  vi.stubGlobal("document", documentEvents);
  vi.stubGlobal("window", {
    setTimeout: (fn: () => void, ms: number) => setTimeout(fn, ms),
    clearTimeout: (id: number) => clearTimeout(id),
    addEventListener: vi.fn(), removeEventListener: vi.fn(),
    matchMedia: () => null, location: { href: "/" },
  });
  vi.stubGlobal("__APP_VERSION__", "test");
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("shared JSON requests", () => {
  it("coalesces concurrent reads, isolates mutable answers, expires and invalidates completed reads", async () => {
    const cache = new RequestCache();
    const answer = deferred<{ rows: number[] }>();
    const load = vi.fn(() => answer.promise);
    const reads = Array.from({ length: 6 }, () => cache.read("accounts", load, 15_000));
    expect(load).toHaveBeenCalledTimes(1);
    answer.resolve({ rows: [1] });
    const values = await Promise.all(reads);
    values[0]!.rows.push(2);
    expect((await cache.read("accounts", load, 15_000)).rows).toEqual([1]);
    await vi.advanceTimersByTimeAsync(15_001);
    await cache.read("accounts", load, 15_000);
    expect(load).toHaveBeenCalledTimes(2);
    cache.clear();
    await cache.read("accounts", load, 15_000);
    expect(load).toHaveBeenCalledTimes(3);
  });

  it("does not reuse a failed request or repopulate the cache from a pre-invalidation read", async () => {
    const cache = new RequestCache();
    await expect(cache.read("read", () => Promise.reject(new Error("Forbidden")), 100)).rejects.toThrow("Forbidden");
    const old = deferred<number>();
    const stale = cache.read("read", () => old.promise, 100);
    cache.clear();
    expect(await cache.read("read", async () => 2, 100)).toBe(2);
    old.resolve(1);
    expect(await stale).toBe(1);
    expect(await cache.read("read", async () => 3, 100)).toBe(2);
  });

  it("bounds completed reference reads even when a large concurrent batch finishes together", async () => {
    const cache = new RequestCache();
    const answer = deferred<number>();
    const load = vi.fn(() => answer.promise);
    const reads = Array.from({ length: 101 }, (_, i) => cache.read(String(i), load, 15_000));
    answer.resolve(1);
    await Promise.all(reads);
    await cache.read("100", load, 15_000);
    expect(load).toHaveBeenCalledTimes(101);
    await cache.read("0", load, 15_000);
    expect(load).toHaveBeenCalledTimes(102);
  });

  it("invalidates accounts after mutations but never caches or shares private Library or cancellable reads", async () => {
    const fetch = vi.fn(async (_url: string, _init?: RequestInit) => new Response(JSON.stringify({ ok: true })));
    vi.stubGlobal("fetch", fetch);
    const { request } = await import("./api");
    await Promise.all(Array.from({ length: 6 }, () => request("/api/admin/accounts")));
    expect(fetch).toHaveBeenCalledTimes(1);
    await request("/api/admin/accounts/2", { method: "PUT", body: "{}" });
    await request("/api/admin/accounts");
    expect(fetch).toHaveBeenCalledTimes(3);
    await Promise.all([request("/api/physical-library"), request("/api/physical-library")]);
    await Promise.all([request("/api/cards", { signal: new AbortController().signal }), request("/api/cards", { signal: new AbortController().signal })]);
    expect(fetch).toHaveBeenCalledTimes(7);
    expect(fetch.mock.calls[0]?.[1]).toMatchObject({ credentials: "same-origin" });
  });

  it("separates Android sessions and retains authorization failures", async () => {
    platform.app = true;
    const { appRequest } = await import("./android/offline");
    vi.mocked(appRequest).mockResolvedValue({ ok: true });
    const { request } = await import("./api");
    await request("/api/admin/accounts");
    platform.token = "token-two";
    await request("/api/admin/accounts");
    expect(appRequest).toHaveBeenCalledTimes(2);
    platform.app = false;
    const fetch = vi.fn(async () => new Response('{"error":"Forbidden"}', { status: 403 }));
    vi.stubGlobal("fetch", fetch);
    await expect(request("/api/admin/accounts")).rejects.toMatchObject({ status: 403 });
    await expect(request("/api/admin/accounts")).rejects.toMatchObject({ status: 403 });
    expect(fetch).toHaveBeenCalledTimes(2);
  });
});

describe("foreground polling", () => {
  it("never overlaps slow requests, pauses hidden pages and refreshes on return", async () => {
    const pending = deferred<void>();
    const run = vi.fn(() => pending.promise);
    const poll = startPolling(run, 1000);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(run).toHaveBeenCalledTimes(1);
    visibility = "hidden";
    documentEvents.dispatchEvent(new Event("visibilitychange"));
    pending.resolve();
    await vi.advanceTimersByTimeAsync(120_000);
    expect(run).toHaveBeenCalledTimes(1);
    visibility = "visible";
    documentEvents.dispatchEvent(new Event("visibilitychange"));
    await vi.advanceTimersByTimeAsync(0);
    expect(run).toHaveBeenCalledTimes(2);
    poll.stop();
    documentEvents.dispatchEvent(new Event("visibilitychange"));
    await vi.advanceTimersByTimeAsync(10_000);
    expect(run).toHaveBeenCalledTimes(2);
  });

  it("does not start hidden, and cleanup prevents a pending completion from restarting polling", async () => {
    visibility = "hidden";
    const pending = deferred<void>();
    const run = vi.fn(() => pending.promise);
    const remove = vi.spyOn(documentEvents, "removeEventListener");
    const poll = startPolling(run, 1000);
    expect(run).not.toHaveBeenCalled();
    visibility = "visible";
    documentEvents.dispatchEvent(new Event("visibilitychange"));
    expect(run).toHaveBeenCalledTimes(1);
    poll.stop();
    pending.resolve();
    await vi.advanceTimersByTimeAsync(5000);
    expect(run).toHaveBeenCalledTimes(1);
    expect(remove).toHaveBeenCalledWith("visibilitychange", expect.any(Function));
  });
});

describe("preference writes", () => {
  it("skips unchanged preferences and coalesces rapid changes into one write", async () => {
    const fetch = vi.fn(async () => new Response("{}"));
    vi.stubGlobal("fetch", fetch);
    const { loadPrefs, savePrefs, samePrefs } = await import("./prefs");
    const prefs = await loadPrefs();
    savePrefs({ ...prefs });
    await vi.advanceTimersByTimeAsync(400);
    expect(fetch).toHaveBeenCalledTimes(1);
    savePrefs({ ...prefs, theme: "dark" });
    savePrefs({ ...prefs, theme: "system" });
    await vi.advanceTimersByTimeAsync(400);
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(samePrefs({ a: 1, b: [2] }, { b: [2], a: 1 })).toBe(true);
    expect(samePrefs({ a: 1 }, { b: 1 })).toBe(false);
  });

  it("serializes different writes and keeps a failed change pending without retrying in a loop", async () => {
    const first = deferred<Response>();
    const second = deferred<Response>();
    const fetch = vi.fn().mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise).mockResolvedValue(new Response("{}"));
    vi.stubGlobal("fetch", fetch);
    const { defaultPrefs, savePrefsNow, prefsPending } = await import("./prefs");
    const prefs = defaultPrefs();
    const one = savePrefsNow({ ...prefs, theme: "dark" });
    let secondFinished = false;
    const two = savePrefsNow({ ...prefs, theme: "system" }).then(() => { secondFinished = true; });
    expect(fetch).toHaveBeenCalledTimes(1);
    first.resolve(new Response("{}"));
    await vi.advanceTimersByTimeAsync(0);
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(secondFinished).toBe(false);
    second.resolve(new Response("{}"));
    await Promise.all([one, two]);
    expect(fetch).toHaveBeenCalledTimes(2);
    fetch.mockResolvedValueOnce(new Response('{"error":"Unavailable"}', { status: 503 }));
    await expect(savePrefsNow(prefs)).rejects.toThrow("Unavailable");
    expect(prefsPending()).toBe(true);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(fetch).toHaveBeenCalledTimes(3);
  });
});
