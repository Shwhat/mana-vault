import type { View } from "./types";

const views = new Set<View>(["home", "cards", "collection", "library", "deck", "play", "trade", "proxies", "purchases", "wiki", "admin"]);
export type ItemView = "collection" | "deck" | "trade" | "purchases" | "wiki";
const itemViews = new Set<View>(["collection", "deck", "trade", "purchases", "wiki"]);
export const isItemView = (view: View): view is ItemView => itemViews.has(view);
export const ITEM_NAVIGATION = "mana-vault:item-navigation";
export type ItemNavigation = { view: ItemView; id: string | null };

export type AppAddress = { view: Exclude<View, "about">; card: string | null; item: string | null };

export function appAddress(pathname: string, search = ""): AppAddress | null {
  const match = /^\/app\/([a-z]+)(?:\/card\/([^/]+))?\/?$/.exec(pathname);
  if (!match || !views.has(match[1] as View)) return null;
  try {
    const view = match[1] as Exclude<View, "about">;
    return { view, card: match[2] ? decodeURIComponent(match[2]) : null, item: isItemView(view) ? new URLSearchParams(search).get("item") || null : null };
  } catch {
    return null;
  }
}

export function appPath(view: Exclude<View, "about">, card: string | null = null, item: string | null = null): string {
  const query = item && isItemView(view) ? `?${new URLSearchParams({ item })}` : "";
  return `/app/${view}${card ? `/card/${encodeURIComponent(card)}` : ""}${query}`;
}

export function notifyItemNavigation(view: ItemView, id: string | null): void {
  window.dispatchEvent(new CustomEvent<ItemNavigation>(ITEM_NAVIGATION, { detail: { view, id } }));
}

export function loginPath(location: Pick<Location, "pathname" | "search" | "hash">): string {
  if (!/^\/(?:app\/|about(?:\/|$))/.test(location.pathname)) return "/login";
  return `/login?${new URLSearchParams({ next: `${location.pathname}${location.search}${location.hash}` })}`;
}
