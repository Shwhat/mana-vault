import { describe, expect, it } from "vitest";
import { appAddress, appPath, loginPath } from "./navigation";

describe("application addresses", () => {
  it("round-trips an item and card in the same address", () => {
    const url = new URL(appPath("collection", "card/1", "binder + one"), "http://localhost");
    expect(appAddress(url.pathname, url.search)).toEqual({ view: "collection", card: "card/1", item: "binder + one" });
  });

  it("rejects malformed or unknown paths and ignores item parameters for other views", () => {
    expect(appAddress("/app/cards/card/%XX")).toBeNull();
    expect(appAddress("/app/unknown")).toBeNull();
    expect(appAddress("/app/cards", "?item=ignored")).toEqual({ view: "cards", card: null, item: null });
  });

  it("retains internal destinations when a session expires", () => {
    expect(loginPath({ pathname: "/app/wiki", search: "?item=note+one", hash: "#part" }))
      .toBe("/login?next=%2Fapp%2Fwiki%3Fitem%3Dnote%2Bone%23part");
    expect(loginPath({ pathname: "/share/token", search: "", hash: "" })).toBe("/login");
  });
});
