// Tests for 0.18.0: the card layout model (places, moving, hiding, one layout or one per section).
import { describe, expect, it } from "vitest";
import { defaultCardLayout, defaultPipLayout, hiddenItems, layoutFor, moveItem, readCardLayout, readPipLayout, setLayout, setSame } from "./card-layout";

describe("card layout", () => {
  it("starts with the pips in one row, the price at its right and the buttons at the bottom", () => {
    const layout = defaultPipLayout();
    expect(layout.left).toEqual(["count", "printings", "finish", "marks"]);
    expect(layout.right).toEqual(["price"]);
    expect(layout.bottom).toEqual(["buttons"]);
    expect(hiddenItems(layout)).toEqual([]);
  });

  it("moves an item to a place, before another item, or hides it", () => {
    let layout = moveItem(defaultPipLayout(), "count", "tl");
    expect(layout.tl).toEqual(["count"]);
    expect(layout.left).not.toContain("count");
    layout = moveItem(layout, "price", "left", "finish");
    expect(layout.left).toEqual(["printings", "price", "finish", "marks"]);
    layout = moveItem(layout, "buttons", "off");
    expect(hiddenItems(layout)).toEqual(["buttons"]);
  });

  it("reads saved layouts, dropping unknown places, unknown items and repeats", () => {
    const layout = readPipLayout({ tl: ["count", "nonsense"], left: ["count", "price"], nowhere: ["finish"] });
    expect(layout.tl).toEqual(["count"]);
    expect(layout.left).toEqual(["price"]);
    expect(hiddenItems(layout)).toEqual(["printings", "finish", "marks", "lines", "roles", "buttons"]);
    expect(readCardLayout(null)).toEqual(defaultCardLayout());
    // 0.19.0: a layout saved before Finish lines shows them on the second line; a newer one keeps them hidden
    expect(readCardLayout({ all: { left: ["count"] } }).all.full).toEqual(["lines", "roles"]);
    expect(readCardLayout({ version: 2, all: { left: ["count"] } }).all.full).toEqual(["roles"]);
    expect(readCardLayout({ version: 3, all: { left: ["count"] } }).all.full).toEqual([]);
  });

  it("inherits Collections for a new Library section and preserves intentionally hidden roles", () => {
    const old = { version: 2, same: false, all: defaultPipLayout(), sections: { collection: { tl: ["count"], bottom: ["buttons"] } } };
    const upgraded = readCardLayout(old);
    expect(layoutFor(upgraded, "library").tl).toEqual(["count"]);
    expect(layoutFor(upgraded, "library").full).toEqual(["roles"]);
    const hidden = setLayout(upgraded, "library", moveItem(layoutFor(upgraded, "library"), "roles", "off"));
    expect(hiddenItems(layoutFor(readCardLayout(hidden), "library"))).toContain("roles");
    expect(layoutFor(readCardLayout(hidden), "collection").full).toContain("roles");
  });

  it("keeps one layout for all sections, or one per section starting from the current one", () => {
    let prefs = defaultCardLayout();
    prefs = setLayout(prefs, "deck", moveItem(layoutFor(prefs, "deck"), "price", "br"));
    expect(layoutFor(prefs, "search").br).toEqual(["price"]);
    prefs = setSame(prefs, false, "search");
    prefs = setLayout(prefs, "deck", moveItem(layoutFor(prefs, "deck"), "price", "tr"));
    expect(layoutFor(prefs, "deck").tr).toEqual(["price"]);
    expect(layoutFor(prefs, "search").br).toEqual(["price"]);
    prefs = setSame(prefs, true, "deck");
    expect(layoutFor(prefs, "collection").tr).toEqual(["price"]);
  });
});
