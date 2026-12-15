// ---------- host: everything that talks to the server ----------
import { appFetch, SignedOutError } from "./android/net";
import { appRequest } from "./android/offline";
import { apiUrl, appSettings, isApp, saveBlob } from "./android/platform";
import { RequestCache } from "./request-cache";
import { loginPath } from "./navigation";

const reads = new RequestCache();
export const invalidateRequests = () => reads.clear();

/**
 * In the Android app pages come from the phone, so the server's own picture addresses (custom card pictures and set
 * symbols, such as /api/custom/cards/.../picture, and card pictures under /pictures/) are made full addresses on the server.
 */
export function withServerPictures<T>(value: T): T {
  if (typeof value === "string") return (value.startsWith("/api/custom/") || value.startsWith("/api/set-symbols/") || value.startsWith("/api/art/") || value.startsWith("/pictures/") ? apiUrl(value) : value) as T;
  if (Array.isArray(value)) return value.map((item) => withServerPictures(item)) as T;
  if (value && typeof value === "object") {
    let changed = false;
    const next: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      const fixed = typeof item === "string" || (item && typeof item === "object") ? withServerPictures(item) : item;
      if (fixed !== item) changed = true;
      next[key] = fixed;
    }
    return (changed ? next : value) as T;
  }
  return value;
}

export { SignedOutError };
export const APP_VERSION = __APP_VERSION__;

/** This page's own name for live updates (0.18.0): the server does not send a page its own changes back. */
export const CLIENT_ID = Math.random().toString(36).slice(2, 12) + Date.now().toString(36);
let undoing: "undo" | "redo" | null = null;
/**
 * Runs an undo or redo step; its changes are marked "undo" or "redo" so the server knows they reverse (or repeat) an
 * earlier change. Purchase history uses it: undoing an added card unties it from its pack, other removals never do.
 */
export async function asUndo<T>(direction: "undo" | "redo", run: () => Promise<T>): Promise<T> {
  undoing = direction;
  try {
    return await run();
  } finally {
    undoing = null;
  }
}

/** Sends a request with the safety header the server requires on every change. A 401 returns to the sign-in page. */
export async function request<T>(url: string, init: RequestInit = {}): Promise<T> {
  const method = (init.method ?? "GET").toUpperCase();
  if (method !== "GET") {
    invalidateRequests();
    try {
      return await sendRequest<T>(url, init);
    } finally {
      invalidateRequests();
    }
  }
  // Cancellable searches keep their own transport. Private physical Library reads always recheck access.
  if (init.signal || init.cache === "no-store" || url.startsWith("/api/physical-library")) return sendRequest<T>(url, init);
  const scope = isApp() ? [appSettings().server, appSettings().token] : ["web"];
  const key = JSON.stringify([scope, url, { ...init, method: "GET", headers: [...new Headers(init.headers).entries()].sort() }]);
  const ttl = url === "/api/admin/accounts" ? 15_000 : url === "/api/config" || url === "/api/symbology" ? 30_000 : 0;
  return reads.read(key, () => sendRequest<T>(url, init), ttl);
}

async function sendRequest<T>(url: string, init: RequestInit): Promise<T> {
  const change = (init.method ?? "GET").toUpperCase() !== "GET";
  if (change) init = { ...init, headers: { "x-mana-vault-client": CLIENT_ID, ...(undoing ? { "x-mana-vault-undo": undoing } : {}), ...Object.fromEntries(new Headers(init.headers)) } };
  if (isApp()) {
    try {
      return withServerPictures(await appRequest<T>(url, init));
    } catch (reason) {
      if (reason instanceof SignedOutError) invalidateRequests();
      throw reason;
    }
  }
  const method = (init.method ?? "GET").toUpperCase();
  const response = await fetch(url, {
    ...init,
    credentials: "same-origin",
    headers: {
      ...(method !== "GET" ? { "x-mana-vault": "1" } : {}),
      ...(init.body !== undefined ? { "content-type": "application/json" } : {}),
      ...Object.fromEntries(new Headers(init.headers)),
    },
  });
  if (response.status === 401 && !url.startsWith("/api/password")) {
    invalidateRequests();
    window.location.href = loginPath(window.location);
    throw new SignedOutError("You are signed out.");
  }
  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as { error?: string };
    throw Object.assign(new Error(body.error ?? `The server answered with an error (${response.status}).`), { status: response.status, body });
  }
  return response.json() as Promise<T>;
}

export const jsonBody = (value: unknown) => JSON.stringify(value);

/** A plain request for a file from the server (such as a backup), signed in the same way as every other request. */
export async function fetchFile(url: string): Promise<Response> {
  if (isApp()) return appFetch(url, {}, 120_000);
  const response = await fetch(url, { credentials: "same-origin" });
  if (response.status === 401) {
    invalidateRequests();
    window.location.href = loginPath(window.location);
    throw new SignedOutError("You are signed out.");
  }
  return response;
}

/** Sends a file (a receipt) as the body of a request and reads the JSON answer. Reading a receipt can take a while. */
export async function sendFile<T>(url: string, method: "POST" | "PUT", file: Blob, name = ""): Promise<T> {
  invalidateRequests();
  try {
    return await uploadFile<T>(url, method, file, name);
  } finally {
    invalidateRequests();
  }
}

async function uploadFile<T>(url: string, method: "POST" | "PUT", file: Blob, name: string): Promise<T> {
  const init: RequestInit = { method, body: file, headers: { "content-type": file.type || "application/octet-stream", ...(name ? { "x-file-name": name } : {}) } };
  const response = isApp() ? await appFetch(url, init, 180_000)
    : await fetch(url, { ...init, credentials: "same-origin", headers: { ...(init.headers as Record<string, string>), "x-mana-vault": "1" } });
  if (response.status === 401) {
    if (!isApp()) window.location.href = loginPath(window.location);
    throw new SignedOutError("You are signed out.");
  }
  const body = (await response.json().catch(() => ({}))) as T & { error?: string };
  if (!response.ok) throw new Error(body.error ?? `The server answered with an error (${response.status}).`);
  return body;
}

export function downloadBlob(filename: string, blob: Blob) {
  if (isApp()) {
    void saveBlob(filename, blob).catch((reason: unknown) => console.error("Saving the file failed", reason));
    return;
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}

export function downloadText(filename: string, content: string, type: string) {
  downloadBlob(filename, new Blob([content], { type }));
}

export function csvCell(value: string | number | boolean | null): string {
  const text = value === null ? "" : String(value);
  return `"${text.replaceAll('"', '""')}"`;
}

export const slugify = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "deck";

/** Opens the browser file picker for several files at once; resolves with the files chosen (none when cancelled). */
export function pickFiles(accept: string): Promise<File[]> {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = accept;
    input.multiple = true;
    input.style.display = "none";
    input.addEventListener("change", () => { resolve([...(input.files ?? [])]); input.remove(); });
    input.addEventListener("cancel", () => { resolve([]); input.remove(); });
    document.body.append(input);
    input.click();
  });
}

/** Opens the browser file picker and resolves with the chosen file, or null. */
export function pickFile(accept: string): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = accept;
    input.style.display = "none";
    input.addEventListener("change", () => {
      resolve(input.files?.[0] ?? null);
      input.remove();
    });
    input.addEventListener("cancel", () => {
      resolve(null);
      input.remove();
    });
    document.body.append(input);
    input.click();
  });
}
