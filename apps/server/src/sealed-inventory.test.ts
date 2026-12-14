import { describe, expect, it } from "vitest";
import { server } from "./release-090.test.js";

const card = { cardId: "sa1", foil: 0, condition: "NM", language: "en", quantity: 2 };

describe("sealed inventory", () => {
  it("previews fixed contents, records confirmed pulls, and keeps packs without guessing", async () => {
    const { call, database, signUp } = await server();
    const collectionId = (await call("GET", "/api/collections")).json()[0].id as string;
    database.prepare("INSERT INTO sealed_products (id, set_code, name, contents) VALUES (?, ?, ?, ?)")
      .run("product", "hoc", "Test bundle", JSON.stringify({ card: [{ set: "hoc", number: "36" }], pack: [{ count: 3 }] }));
    const created = await call("POST", "/api/sealed-inventory", { collectionId, name: "Test bundle", sealedId: "product", quantity: 2, packs: 3 });
    expect(created.statusCode).toBe(201);
    const item = created.json();
    const preview = (await call("GET", `/api/sealed-inventory/${item.id}/contents`)).json();
    expect(preview.cards).toMatchObject([{ key: { cardId: "sa1" }, quantity: 1 }]);
    expect(preview.notices).toContain("Random pack contents are not added.");
    const opened = await call("POST", `/api/sealed-inventory/${item.id}/open`, {
      collectionId, count: 1, revision: 0, keepPacks: true, cards: [card],
    });
    expect(opened.statusCode).toBe(201);
    expect(opened.json()).toMatchObject({ cards: 2, packsKept: 3 });
    const inventory = (await call("GET", "/api/sealed-inventory")).json();
    expect(inventory.find((entry: { id: string }) => entry.id === item.id)).toMatchObject({ quantity: 1, revision: 1, openings: [{ count: 1, packsKept: 3 }] });
    expect(inventory.find((entry: { name: string }) => entry.name.includes("sealed pack"))).toMatchObject({ quantity: 3 });
    expect((await call("GET", `/api/collections/${collectionId}/cards`)).json()).toMatchObject([{ id: "sa1", quantity: 2 }]);
    expect((await call("POST", `/api/sealed-inventory/${item.id}/open`, { collectionId, count: 1, revision: 0, keepPacks: false, cards: [card] })).statusCode).toBe(409);
    expect((await call("GET", `/api/collections/${collectionId}/cards`)).json()).toMatchObject([{ id: "sa1", quantity: 2 }]);
    const other = await signUp("bob");
    expect((await other("GET", "/api/sealed-inventory")).json()).toEqual([]);
    expect((await other("POST", `/api/sealed-inventory/${item.id}/open`, { collectionId, count: 1, revision: 1, keepPacks: false, cards: [] })).statusCode).toBe(404);
  });

  it("links each purchase line only once and reads its live quantities", async () => {
    const { call } = await server();
    const collectionId = (await call("GET", "/api/collections")).json()[0].id as string;
    const purchase = (await call("POST", "/api/purchases", {
      kind: "purchase", date: "2026-11-01", lines: [{ product: "booster_box", setCode: "hoc", quantity: 2, cost: 200 }],
    })).json();
    const body = { collectionId, sourceLineId: purchase.lines[0].id };
    const linked = await call("POST", "/api/sealed-inventory", body);
    expect(linked.statusCode).toBe(201);
    expect(linked.json()).toMatchObject({ quantity: 2, packs: 36, packsLeft: 72, purchaseId: purchase.id });
    expect((await call("POST", "/api/sealed-inventory", body)).statusCode).toBe(409);
    expect((await call("DELETE", `/api/purchases/${purchase.id}`)).statusCode).toBe(409);
    expect((await call("POST", `/api/sealed-inventory/${linked.json().id}/split`, { count: 1, revision: 0 })).json()).toMatchObject({ packsKept: 36 });
    expect((await call("GET", "/api/sealed-inventory")).json()[0]).toMatchObject({ quantity: 1, loosePacks: 36, packsLeft: 72 });
    const changedPacks = await call("PATCH", `/api/purchases/${purchase.id}`, {
      lines: [{ id: purchase.lines[0].id, product: "booster_box", setCode: "hoc", quantity: 2, cost: 200, packs: 12 }],
    });
    expect(changedPacks.statusCode).toBe(400);
    expect(changedPacks.json().error).toContain("separated packs");
    expect((await call("GET", "/api/sealed-inventory")).json()[0]).toMatchObject({ quantity: 1, loosePacks: 36, packsLeft: 72 });
    const opening = await call("POST", `/api/purchases/${purchase.id}/lines/${purchase.lines[0].id}/open`, { count: 1, collectionId, decklist: false });
    expect(opening.statusCode).toBe(201);
    expect((await call("GET", "/api/sealed-inventory")).json()[0]).toMatchObject({ quantity: 1, loosePacks: 35, packsLeft: 71 });
    const backup = (await call("GET", "/api/backup")).body;
    expect((await call("POST", "/api/backup/restore", backup)).statusCode).toBe(200);
    expect((await call("GET", "/api/sealed-inventory")).json()[0]).toMatchObject({ quantity: 1, loosePacks: 35, packsLeft: 71, purchaseId: purchase.id });
    expect((await call("DELETE", `/api/purchases/openings/${opening.json().id}`)).statusCode).toBe(200);
    expect((await call("GET", "/api/sealed-inventory")).json()[0]).toMatchObject({ quantity: 1, loosePacks: 36, packsLeft: 72 });
  });

  it("backs up independent products, opening history, and resulting cards", async () => {
    const { call } = await server();
    const collectionId = (await call("GET", "/api/collections")).json()[0].id as string;
    const item = (await call("POST", "/api/sealed-inventory", { collectionId, name: "Sleeves", quantity: 2, packs: 0 })).json();
    expect((await call("POST", `/api/sealed-inventory/${item.id}/open`, { collectionId, count: 1, revision: 0, keepPacks: false, cards: [card] })).statusCode).toBe(201);
    const backup = (await call("GET", "/api/backup")).body;
    expect((await call("POST", "/api/backup/restore", backup)).statusCode).toBe(200);
    const restored = (await call("GET", "/api/sealed-inventory")).json()[0];
    expect(restored).toMatchObject({ name: "Sleeves", quantity: 1, openings: [{ count: 1, cards: [{ key: { cardId: "sa1" }, quantity: 2 }] }] });
    expect((await call("GET", `/api/collections/${restored.collectionId}/cards`)).json()).toMatchObject([{ id: "sa1", quantity: 2 }]);
  });
});
