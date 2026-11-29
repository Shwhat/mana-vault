import { expect, signUp, test } from "./fixtures";

test("offers engine-approved actions, combat choices and named targets", async ({ page }) => {
  await signUp(page, "playboardselect");
  const created = await page.request.post("/api/decks", {
    headers: { "x-mana-vault": "1" },
    data: { name: "Engine selection test deck", format: "commander" },
  });
  expect(created.status()).toBe(201);
  const deckId = String((await created.json()).id);
  try {
    const added = await page.request.post(`/api/decks/${deckId}/cards`, {
      headers: { "x-mana-vault": "1" },
      data: { cardId: "sol-ring", zone: "main", quantity: 1 },
    });
    expect(added.status()).toBe(201);

    const gameId = "test-engine-game";
    const chosenCardId = "11111111-1111-4111-8111-111111111111";
    const unavailableCardId = "22222222-2222-4222-8222-222222222222";
    const abilityId = "33333333-3333-4333-8333-333333333333";
    const defender = "44444444-4444-4444-8444-444444444444";
    const libraryCardId = "55555555-5555-4555-8555-555555555555";
    const submittedActions: { expectedMessageId?: number; type?: string; data?: string | number | boolean }[] = [];
    const events = [
      {
        id: 1,
        event: {
          method: "GAME_UPDATE",
          objectId: gameId,
          messageId: 1,
          data: {
            gameView: {
              turn: 2,
              phase: "COMBAT",
              step: "DECLARE_ATTACKERS",
              activePlayerName: "You",
              priorityPlayerName: "Opponent",
              players: [{
                playerId: "player",
                name: "You",
                life: 20,
                handCount: 0,
                libraryCount: 60,
                battlefield: {
                  [chosenCardId]: { id: chosenCardId, name: "Available Sol Ring" },
                  [unavailableCardId]: { id: unavailableCardId, name: "Unavailable Creature" },
                },
              }, { playerId: defender, name: "Opponent", battlefield: {} }],
              myHand: {},
              canPlayObjects: {
                objects: {
                  [chosenCardId]: { basicPlayAbilities: [{ id: "play", value: "Play" }] },
                },
              },
            },
          },
        },
      },
      {
        id: 2,
        event: {
          method: "GAME_SELECT",
          objectId: gameId,
          messageId: 2,
          data: { message: "Choose an object" },
        },
      },
      {
        id: 3,
        event: {
          method: "GAME_PLAY_MANA",
          objectId: gameId,
          messageId: 3,
          data: {
            message: "Pay mana",
            gameView: {
              canPlayObjects: {
                objects: {
                  [chosenCardId]: { basicManaAbilities: [{ id: "tap", value: "Tap for mana" }] },
                },
              },
            },
          },
        },
      },
      {
        id: 4,
        event: {
          method: "GAME_CHOOSE_ABILITY",
          objectId: gameId,
          messageId: 4,
          data: { message: "Choose an ability", choices: { [abilityId]: "1. Add two mana" } },
        },
      },
      {
        id: 5,
        event: {
          method: "GAME_ASK",
          objectId: gameId,
          messageId: 5,
          data: { message: "Keep this hand?", options: { "UI.left.btn.text": "Mulligan", "UI.right.btn.text": "Keep", webPrompt: "mulligan" } },
        },
      },
      {
        id: 6,
        event: {
          method: "GAME_SELECT", objectId: gameId, messageId: 6,
          data: { message: "Select attackers", options: { possibleAttackers: [chosenCardId] } },
        },
      },
      {
        id: 7,
        event: {
          method: "GAME_TARGET", objectId: gameId, messageId: 7,
          data: { message: "Choose defender", targets: [defender] },
        },
      },
      {
        id: 8,
        event: {
          method: "GAME_SELECT", objectId: gameId, messageId: 8,
          data: { message: "Select blockers", options: { possibleBlockers: [chosenCardId] } },
        },
      },
      {
        id: 9,
        event: {
          method: "GAME_SELECT", objectId: gameId, messageId: 9,
          data: { message: "Confirm blockers", options: { possibleBlockers: [] } },
        },
      },
      {
        id: 10,
        event: {
          method: "GAME_TARGET", objectId: gameId, messageId: 10,
          data: { message: "Choose a target", targets: [], options: { possibleTargets: [chosenCardId] } },
        },
      },
      {
        id: 11,
        event: {
          method: "GAME_TARGET", objectId: gameId, messageId: 11,
          data: {
            message: "Choose a card",
            cardsView1: { [libraryCardId]: { id: libraryCardId, name: "Library Card" } },
          },
        },
      },
      {
        id: 12,
        event: { method: "GAME_SELECT", objectId: gameId, messageId: 12, data: { message: "Priority" } },
      },
      {
        id: 13,
        event: {
          method: "GAME_SELECT", objectId: gameId, messageId: 13,
          data: { message: "Confirm attackers", options: { possibleAttackers: [] } },
        },
      },
      {
        id: 14,
        event: { method: "GAME_GET_AMOUNT", objectId: gameId, messageId: 14, data: { message: "Choose an amount", min: 3, max: 5 } },
      },
      {
        id: 15,
        event: { method: "GAME_GET_AMOUNT", objectId: gameId, messageId: 15, data: { message: "Choose another amount", min: -3, max: 2 } },
      },
      {
        id: 16,
        event: { method: "GAME_GET_AMOUNT", objectId: gameId, messageId: 16, data: { message: "Choose an unsupported amount", min: 10001, max: 20000 } },
      },
      {
        id: 17,
        event: { method: "GAME_GET_AMOUNT", objectId: gameId, messageId: 17, data: { message: "Choose a large amount", min: -20000, max: 20000 } },
      },
      {
        id: 18,
        event: { method: "GAME_CHOOSE_PILE", objectId: gameId, messageId: 18,
          data: { message: "Choose a pile", cardsView1: { [chosenCardId]: { id: chosenCardId, name: "Sol Ring" } }, cardsView2: {} } },
      },
      {
        id: 19,
        event: { method: "GAME_CHOOSE_PILE", objectId: gameId, messageId: 19,
          data: { message: "Choose another pile", cardsView1: {}, cardsView2: { [libraryCardId]: { id: libraryCardId, name: "Library Card" } } } },
      },
      {
        id: 20,
        event: { method: "GAME_CHOOSE_CHOICE", objectId: gameId, messageId: 20,
          data: { choice: { message: "Choose a mode", required: true, keyChoices: { [abilityId]: "Draw cards" }, choices: [] } } },
      },
      {
        id: 21,
        event: { method: "GAME_CHOOSE_CHOICE", objectId: gameId, messageId: 21,
          data: { choice: { message: "Choose a color", required: true, choices: ["Red", "Blue"], keyChoices: {}, specialEnabled: true, specialText: "Remember choice" } } },
      },
      {
        id: 22,
        event: { method: "GAME_CHOOSE_CHOICE", objectId: gameId, messageId: 22,
          data: { choice: { message: "Optional choice", required: false, choices: ["White"], keyChoices: {}, specialEnabled: true, specialText: "Remember choice" } } },
      },
      {
        id: 23,
        event: { method: "GAME_CHOOSE_CHOICE", objectId: gameId, messageId: 23,
          data: { choice: { message: "Optional special", required: false, choices: [], keyChoices: {}, specialEnabled: true, specialCanBeEmpty: true, specialText: "Special mode" } } },
      },
      {
        id: 24,
        event: { method: "GAME_CHOOSE_CHOICE", objectId: gameId, messageId: 24,
          data: { choice: { message: "Search options", required: true, choices: Array.from({ length: 101 }, (_, index) => `Option ${index + 1}`), keyChoices: {} } } },
      },
      {
        id: 25,
        event: { method: "GAME_GET_MULTI_AMOUNT", objectId: gameId, messageId: 25, data: {
          min: 3, max: 3, options: { header: "Distribute mana", canCancel: false },
          messages: [{ message: "Red", min: 0, max: 3, defaultValue: 3 }, { message: "Blue", min: 0, max: 3, defaultValue: 0 }],
        } },
      },
      {
        id: 26,
        event: { method: "GAME_GET_MULTI_AMOUNT", objectId: gameId, messageId: 26, data: {
          min: 0, max: 4, options: { canCancel: true },
          messages: [{ message: "Green", min: 0, max: 4, defaultValue: 1 }],
        } },
      },
      {
        id: 27,
        event: { method: "GAME_CHOOSE_PILE", objectId: gameId, messageId: 27, data: { message: "Incomplete pile", cardsView1: {} } },
      },
    ];

    await page.route("**/api/play/**", async (route) => {
      const request = route.request();
      const url = new URL(request.url());
      if (url.pathname === "/api/play/status" && request.method() === "GET") {
        await route.fulfill({ json: { enabled: true } });
      } else if (url.pathname === "/api/play/options" && request.method() === "GET") {
        await route.fulfill({ json: {
          gameTypes: [{ name: "Two Player Duel" }],
          deckTypes: [{ name: "Constructed - Modern" }],
        } });
      } else if (url.pathname === "/api/play/games/active") {
        await route.fulfill({ json: { games: [], cursor: 0 } });
      } else if (url.pathname === "/api/play/games" && request.method() === "POST") {
        await route.fulfill({ json: { tableId: "test-engine-table", gameId } });
      } else if (url.pathname === "/api/play/events" && request.method() === "GET") {
        const after = Number(url.searchParams.get("after"));
        const nextEvents = after === 0
          ? events.slice(0, 2)
          : after >= 2 && after < events.length && submittedActions.length >= after - 1 ? [events[after]] : [];
        await route.fulfill({ json: { events: nextEvents } });
      } else if (url.pathname.endsWith("/actions") && request.method() === "POST") {
        submittedActions.push(JSON.parse(request.postData() ?? "{}") as typeof submittedActions[number]);
        await route.fulfill({ json: {} });
      } else {
        await route.continue();
      }
    });

    await page.reload();
    await page.locator("#modetabs .mtab", { hasText: "Play" }).click();
    await page.getByLabel("Saved deck").selectOption(deckId);
    await page.getByLabel("Game type").selectOption("Two Player Duel");
    await page.getByLabel("Deck format").selectOption("Constructed - Modern");
    await page.getByRole("button", { name: "Start against AI" }).click();
    const chooseCard = page.getByRole("button", { name: "Choose Available Sol Ring" });
    await expect(chooseCard).toBeVisible();
    const progress = page.getByLabel("Game progress");
    await expect(progress).toContainText("Turn 2");
    await expect(progress).toContainText("Phase: combat");
    await expect(progress).toContainText("Step: declare attackers");
    await expect(progress).toContainText("Active: You");
    await expect(progress).toContainText("Priority: Opponent");
    await expect(page.getByRole("button", { name: "Pass priority", exact: true })).toBeVisible();
    await expect(page.getByText("This prompt requires an engine response format not available in the workspace yet.")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Choose Unavailable Creature" })).toHaveCount(0);
    await chooseCard.click();
    await expect.poll(() => submittedActions).toHaveLength(1);
    await expect(submittedActions[0]).toMatchObject({
      expectedMessageId: 2,
      type: "sendPlayerUUID",
      data: chosenCardId,
    });
    const tapForMana = page.getByRole("button", { name: "Tap Available Sol Ring for mana" });
    await expect(tapForMana).toBeVisible();
    await tapForMana.click();
    await expect.poll(() => submittedActions).toHaveLength(2);
    await expect(submittedActions[1]).toMatchObject({
      expectedMessageId: 3,
      type: "sendPlayerUUID",
      data: chosenCardId,
    });
    await page.getByRole("button", { name: "1. Add two mana" }).click();
    await expect.poll(() => submittedActions).toHaveLength(3);
    await expect(submittedActions[2]).toMatchObject({
      expectedMessageId: 4,
      type: "sendPlayerUUID",
      data: abilityId,
    });
    await expect(page.getByRole("button", { name: "Mulligan" })).toBeVisible();
    await expect(page.locator(".play-prompt")).toHaveAttribute("data-web-prompt", "mulligan");
    await page.getByRole("button", { name: "Keep" }).click();
    await expect.poll(() => submittedActions).toHaveLength(4);
    await expect(submittedActions[3]).toMatchObject({
      expectedMessageId: 5,
      type: "sendPlayerBoolean",
      data: false,
    });
    await page.getByRole("button", { name: "Select Available Sol Ring as attacker" }).click();
    await expect.poll(() => submittedActions).toHaveLength(5);
    await expect(submittedActions[4]).toMatchObject({ expectedMessageId: 6, type: "sendPlayerUUID", data: chosenCardId });
    await page.getByRole("button", { name: "Opponent", exact: true }).click();
    await expect.poll(() => submittedActions).toHaveLength(6);
    await expect(submittedActions[5]).toMatchObject({ expectedMessageId: 7, type: "sendPlayerUUID", data: defender });
    await page.getByRole("button", { name: "Select Available Sol Ring as blocker" }).click();
    await expect.poll(() => submittedActions).toHaveLength(7);
    await expect(submittedActions[6]).toMatchObject({ expectedMessageId: 8, type: "sendPlayerUUID", data: chosenCardId });
    await expect(page.getByRole("button", { name: "Pass priority", exact: true })).toHaveCount(0);
    await page.getByRole("button", { name: "Finish blockers" }).click();
    await expect.poll(() => submittedActions).toHaveLength(8);
    await expect(submittedActions[7]).toMatchObject({ expectedMessageId: 9, type: "sendPlayerBoolean", data: true });
    await page.getByRole("button", { name: "Available Sol Ring", exact: true }).click();
    await expect.poll(() => submittedActions).toHaveLength(9);
    await expect(submittedActions[8]).toMatchObject({ expectedMessageId: 10, type: "sendPlayerUUID", data: chosenCardId });
    await page.getByRole("button", { name: "Library Card", exact: true }).click();
    await expect.poll(() => submittedActions).toHaveLength(10);
    await expect(submittedActions[9]).toMatchObject({ expectedMessageId: 11, type: "sendPlayerUUID", data: libraryCardId });
    await page.getByRole("button", { name: "Pass priority", exact: true }).click();
    await expect.poll(() => submittedActions).toHaveLength(11);
    await expect(submittedActions[10]).toMatchObject({ expectedMessageId: 12, type: "sendPlayerBoolean", data: false });
    await page.getByRole("button", { name: "Finish attackers" }).click();
    await expect.poll(() => submittedActions).toHaveLength(12);
    await expect(submittedActions[11]).toMatchObject({ expectedMessageId: 13, type: "sendPlayerBoolean", data: true });
    const amount = page.getByLabel("Amount");
    const submit = page.getByRole("button", { name: "Submit", exact: true });
    await expect(amount).toHaveValue("3");
    await amount.fill("6");
    await expect(submit).toBeDisabled();
    await amount.fill("3.5");
    await expect(submit).toBeDisabled();
    await amount.fill("");
    await expect(submit).toBeDisabled();
    await amount.fill("4");
    await submit.click();
    await expect.poll(() => submittedActions).toHaveLength(13);
    await expect(submittedActions[12]).toMatchObject({ expectedMessageId: 14, type: "sendPlayerInteger", data: 4 });
    await expect(amount).toHaveValue("-3");
    await page.getByRole("button", { name: "Cancel", exact: true }).click();
    await expect.poll(() => submittedActions).toHaveLength(14);
    await expect(submittedActions[13]).toMatchObject({ expectedMessageId: 15, type: "sendPlayerBoolean", data: false });
    await expect(page.getByText("This engine amount range is invalid or outside the workspace limit of -10000 to 10000.")).toBeVisible();
    await expect(submit).toHaveCount(0);
    await page.getByRole("button", { name: "Cancel", exact: true }).click();
    await expect(amount).toHaveValue("-10000");
    await expect(page.getByText("The workspace supports amounts from -10000 to 10000.")).toBeVisible();
    await amount.fill("10001");
    await expect(submit).toBeDisabled();
    await amount.fill("10000");
    await submit.click();
    await expect.poll(() => submittedActions).toHaveLength(16);
    await expect(submittedActions[15]).toMatchObject({ expectedMessageId: 17, type: "sendPlayerInteger", data: 10000 });
    const prompt = page.locator(".play-prompt");
    await expect(prompt).toContainText("Sol Ring");
    await expect(prompt).toContainText("Empty pile");
    await expect(prompt).not.toContainText("response format not available");
    await prompt.getByRole("button", { name: "Choose pile 1" }).click();
    await expect.poll(() => submittedActions).toHaveLength(17);
    await expect(submittedActions[16]).toMatchObject({ expectedMessageId: 18, type: "sendPlayerBoolean", data: true });
    await expect(prompt).toContainText("Library Card");
    await prompt.getByRole("button", { name: "Choose pile 2" }).click();
    await expect.poll(() => submittedActions).toHaveLength(18);
    await expect(submittedActions[17]).toMatchObject({ expectedMessageId: 19, type: "sendPlayerBoolean", data: false });
    await expect(prompt).toContainText("Choose a mode");
    await expect(prompt.getByRole("button", { name: "Cancel", exact: true })).toHaveCount(0);
    await prompt.getByRole("button", { name: "Draw cards" }).click();
    await expect.poll(() => submittedActions).toHaveLength(19);
    await expect(submittedActions[18]).toMatchObject({ expectedMessageId: 20, type: "sendPlayerString", data: abilityId });
    await prompt.getByLabel("Remember choice").check();
    await prompt.getByRole("button", { name: "Blue", exact: true }).click();
    await expect.poll(() => submittedActions).toHaveLength(20);
    await expect(submittedActions[19]).toMatchObject({ expectedMessageId: 21, type: "sendPlayerString", data: "#Blue" });
    await expect(prompt.getByLabel("Remember choice")).not.toBeChecked();
    await prompt.getByRole("button", { name: "Cancel", exact: true }).click();
    await expect.poll(() => submittedActions).toHaveLength(21);
    await expect(submittedActions[20]).toMatchObject({ expectedMessageId: 22, type: "sendPlayerString", data: "" });
    await expect(prompt).toContainText("A special choice with no selected item is not available in the workspace.");
    await prompt.getByRole("button", { name: "Cancel", exact: true }).click();
    await expect.poll(() => submittedActions).toHaveLength(22);
    await expect(submittedActions[21]).toMatchObject({ expectedMessageId: 23, type: "sendPlayerString", data: "" });
    await expect(prompt).toContainText("Showing the first 100 choices.");
    await expect(prompt.getByRole("button", { name: "Option 101", exact: true })).toHaveCount(0);
    await prompt.getByLabel("Search choices").fill("Option 101");
    await prompt.getByRole("button", { name: "Option 101", exact: true }).click();
    await expect.poll(() => submittedActions).toHaveLength(23);
    await expect(submittedActions[22]).toMatchObject({ expectedMessageId: 24, type: "sendPlayerString", data: "Option 101" });
    const red = prompt.getByLabel("Red", { exact: true });
    const blue = prompt.getByLabel("Blue", { exact: true });
    const submitAmounts = prompt.getByRole("button", { name: "Submit amounts" });
    await expect(red).toHaveValue("3");
    await expect(prompt.getByRole("button", { name: "Cancel", exact: true })).toHaveCount(0);
    await red.fill("2.5");
    await expect(submitAmounts).toBeDisabled();
    await red.fill("");
    await expect(submitAmounts).toBeDisabled();
    await red.fill("2");
    await expect(submitAmounts).toBeDisabled();
    await blue.fill("2");
    await expect(submitAmounts).toBeDisabled();
    await blue.fill("1");
    await submitAmounts.click();
    await expect.poll(() => submittedActions).toHaveLength(24);
    await expect(submittedActions[23]).toMatchObject({ expectedMessageId: 25, type: "sendPlayerString", data: "2 1" });
    await expect(prompt.getByLabel("Green", { exact: true })).toHaveValue("1");
    await prompt.getByRole("button", { name: "Cancel", exact: true }).click();
    await expect.poll(() => submittedActions).toHaveLength(25);
    await expect(submittedActions[24]).toMatchObject({ expectedMessageId: 26, type: "sendPlayerBoolean", data: false });
    await expect(prompt).toContainText("This prompt requires an engine response format not available in the workspace yet.");
    await expect(prompt.getByRole("button", { name: /Choose pile/ })).toHaveCount(0);
  } finally {
    const deleted = await page.request.delete(`/api/decks/${deckId}`, { headers: { "x-mana-vault": "1" } });
    expect(deleted.status()).toBe(200);
  }
});

test("shows engine player graveyards and exile with approved choices", async ({ page }) => {
  await signUp(page, "playenginezones");
  const created = await page.request.post("/api/decks", {
    headers: { "x-mana-vault": "1" },
    data: { name: "Engine zone test deck", format: "modern" },
  });
  expect(created.status()).toBe(201);
  const deckId = String((await created.json()).id);
  const gameId = "zone-engine-game";
  const graveId = "11111111-1111-4111-8111-111111111111";
  const exileId = "22222222-2222-4222-8222-222222222222";
  const hiddenId = "33333333-3333-4333-8333-333333333333";
  const actions: { expectedMessageId?: number; type?: string; data?: string }[] = [];
  try {
    await page.route("**/api/play/**", async (route) => {
      const request = route.request();
      const url = new URL(request.url());
      if (url.pathname === "/api/play/status") {
        await route.fulfill({ json: { enabled: true } });
      } else if (url.pathname === "/api/play/options") {
        await route.fulfill({ json: { gameTypes: [{ name: "Two Player Duel" }], deckTypes: [{ name: "Constructed - Modern" }] } });
      } else if (url.pathname === "/api/play/games/active") {
        await route.fulfill({ json: { games: [], cursor: 0 } });
      } else if (url.pathname === "/api/play/games" && request.method() === "POST") {
        await route.fulfill({ json: { tableId: "zone-table", gameId } });
      } else if (url.pathname === "/api/play/events") {
        const after = Number(url.searchParams.get("after"));
        const events = after === 0 ? [
          { id: 1, event: { method: "GAME_UPDATE", objectId: gameId, messageId: 1, data: { gameView: {
            players: [
              { playerId: "me", name: "You", battlefield: {}, manaPool: { white: 1, blue: 2, colorless: 0 },
                counters: [{ name: "Poison", count: 2 }, { name: "Energy", count: 3 }],
                graveyard: { [graveId]: { id: graveId, name: "Grave Card", displayName: "", faceDown: true } }, exile: {} },
              { playerId: "opponent", name: "Opponent", battlefield: {}, manaPool: { red: -1 }, counters: [{ name: "Poison", count: "invalid" }], exile: {
                [exileId]: { id: exileId, name: "Exiled Card" },
                [hiddenId]: { id: hiddenId, name: "", displayName: "", faceDown: true },
              } },
            ],
            myHand: {}, canPlayObjects: { objects: { [graveId]: {} } },
          } } } },
          { id: 2, event: { method: "GAME_SELECT", objectId: gameId, messageId: 2, data: { message: "Choose an object" } } },
        ] : after === 2 && actions.length ? [
          { id: 3, event: { method: "GAME_TARGET", objectId: gameId, messageId: 3, data: {
            message: "Choose a target", targets: [exileId, hiddenId], gameView: { players: [
              { playerId: "me", name: "You", manaPool: { red: 0 }, counters: [] },
              { playerId: "opponent", name: "Opponent", exile: {
                [exileId]: { id: exileId, name: "Exiled Card" },
                [hiddenId]: { id: hiddenId, name: "", displayName: "", faceDown: true },
              } },
            ] },
          } } },
        ] : [];
        await route.fulfill({ json: { events } });
      } else if (url.pathname.endsWith("/actions") && request.method() === "POST") {
        actions.push(JSON.parse(request.postData() ?? "{}") as typeof actions[number]);
        await route.fulfill({ json: {} });
      } else {
        await route.continue();
      }
    });
    await page.reload();
    await page.locator("#modetabs .mtab", { hasText: "Play" }).click();
    await page.getByLabel("Saved deck").selectOption(deckId);
    await page.getByLabel("Game type").selectOption("Two Player Duel");
    await page.getByLabel("Deck format").selectOption("Constructed - Modern");
    await page.getByRole("button", { name: "Start against AI" }).click();
    const players = page.locator(".play-player-row .play-player");
    await expect(players.first()).toContainText("Mana pool: white 1, blue 2, colorless 0");
    await expect(players.first()).toContainText("Player counters: Poison 2, Energy 3");
    await expect(players.nth(1)).toContainText("Mana pool: Unavailable");
    await expect(players.nth(1)).toContainText("Player counters: Unavailable");
    await expect(players.first()).toContainText("Graveyard (1)");
    await players.first().getByText("Graveyard (1)").click();
    await expect(players.first()).toContainText("Grave Card");
    await players.nth(1).getByText("Exile (2)").click();
    await expect(players.nth(1)).toContainText("Exiled Card");
    await expect(players.nth(1)).toContainText("Face-down card");
    await expect(players.nth(1).getByText("Graveyard (0)")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Choose Exiled Card from exile" })).toHaveCount(0);
    await page.getByRole("button", { name: "Choose Grave Card from graveyard" }).click();
    await expect.poll(() => actions).toHaveLength(1);
    expect(actions[0]).toMatchObject({ expectedMessageId: 2, type: "sendPlayerUUID", data: graveId });
    await expect(players.first()).toContainText("Mana pool: red 0");
    await expect(players.first()).toContainText("Player counters: None");
    await expect(players.nth(1)).not.toContainText("Mana pool:");
    await expect(players.nth(1)).not.toContainText("Player counters:");
    await expect(page.locator(".play-prompt").getByRole("button", { name: "Exiled Card", exact: true })).toBeVisible();
    await page.locator(".play-prompt").getByRole("button", { name: "Face-down card", exact: true }).click();
    await expect.poll(() => actions).toHaveLength(2);
    expect(actions[1]).toMatchObject({ expectedMessageId: 3, type: "sendPlayerUUID", data: hiddenId });
    await expect(page.getByRole("button", { name: "Choose Grave Card from graveyard" })).toHaveCount(0);
  } finally {
    const deleted = await page.request.delete(`/api/decks/${deckId}`, { headers: { "x-mana-vault": "1" } });
    expect(deleted.status()).toBe(200);
  }
});

test("reports engine update failures and preserves action errors until retried", async ({ page }) => {
  await signUp(page, "playengineoutage");
  const created = await page.request.post("/api/decks", {
    headers: { "x-mana-vault": "1" },
    data: { name: "Engine outage test deck", format: "modern" },
  });
  expect(created.status()).toBe(201);
  const deckId = String((await created.json()).id);
  let offline = false;
  let rejectAction = true;
  let polls = 0;
  let promptId = 1;
  const submitted: number[] = [];
  try {
    await page.route("**/api/play/**", async (route) => {
      const request = route.request();
      const url = new URL(request.url());
      if (url.pathname === "/api/play/status") {
        await route.fulfill({ json: { enabled: true } });
      } else if (url.pathname === "/api/play/options") {
        await route.fulfill({ json: { gameTypes: ["Two Player Duel"], deckTypes: ["Constructed - Modern"] } });
      } else if (url.pathname === "/api/play/games/active") {
        await route.fulfill({ json: { games: [], cursor: 0 } });
      } else if (url.pathname === "/api/play/games" && request.method() === "POST") {
        await route.fulfill({ json: { tableId: "outage-table", gameId: "outage-game" } });
      } else if (url.pathname === "/api/play/events") {
        polls += 1;
        if (offline) {
          await route.fulfill({ status: 503, json: { error: "The play engine is unavailable." } });
        } else {
          const reset = url.searchParams.get("resync") === "1";
          const events = reset || Number(url.searchParams.get("after")) < promptId
            ? [{ id: promptId, event: { method: "GAME_SELECT", objectId: "outage-game", messageId: promptId, data: { message: `Priority ${promptId}` } } }]
            : [];
          await route.fulfill({ json: { events, reset, cursor: promptId, stream: `stream-${promptId}`, games: ["outage-game"] } });
        }
      } else if (url.pathname.endsWith("/actions")) {
        submitted.push((JSON.parse(request.postData() ?? "{}") as { expectedMessageId: number }).expectedMessageId);
        await route.fulfill(rejectAction
          ? { status: 409, json: { error: "The action was rejected." } }
          : { json: {} });
      } else {
        await route.continue();
      }
    });

    await page.reload();
    await page.locator("#modetabs .mtab", { hasText: "Play" }).click();
    await page.getByLabel("Saved deck").selectOption(deckId);
    await page.getByLabel("Game type").selectOption("Two Player Duel");
    await page.getByLabel("Deck format").selectOption("Constructed - Modern");
    await page.getByRole("button", { name: "Start against AI" }).click();
    const toolbar = page.locator("#view-play .play-toolbar").filter({ hasText: "outage-game" });
    await expect(toolbar).toContainText("Connected");
    await page.getByRole("button", { name: "Pass priority", exact: true }).click();
    await expect(page.getByRole("alert")).toContainText("The action was rejected.");
    const priorPolls = polls;
    await expect.poll(() => polls).toBeGreaterThan(priorPolls);
    await expect(page.getByRole("alert")).toContainText("The action was rejected.");

    offline = true;
    await expect(toolbar).toContainText("Connection unavailable");
    await expect(page.getByRole("alert").filter({ hasText: "The play engine is unavailable." })).toContainText("Retrying game updates.");
    await expect(page.getByRole("alert").filter({ hasText: "The action was rejected." })).toBeVisible();
    await expect(page.getByRole("button", { name: "Pass priority", exact: true })).toBeDisabled();
    expect(submitted).toEqual([1]);
    offline = false;
    promptId = 2;
    await page.getByRole("button", { name: "Retry connection", exact: true }).click();
    await expect(toolbar).toContainText("Connected");
    await expect(page.getByRole("alert").filter({ hasText: "The play engine is unavailable." })).toHaveCount(0);
    await expect(page.getByRole("alert").filter({ hasText: "The action was rejected." })).toBeVisible();
    rejectAction = false;
    await page.getByRole("button", { name: "Pass priority", exact: true }).click();
    await expect(page.getByRole("alert")).toHaveCount(0);
    expect(submitted).toEqual([1, 2]);
  } finally {
    const deleted = await page.request.delete(`/api/decks/${deckId}`, { headers: { "x-mana-vault": "1" } });
    expect(deleted.status()).toBe(200);
  }
});

test("resumes a fresh authorized engine prompt without a selected deck", async ({ page }) => {
  await signUp(page, "playengineresume");
  let activeRequests = 0;
  const submitted: number[] = [];
  await page.route("**/api/play/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.pathname === "/api/play/status") {
      await route.fulfill({ json: { enabled: true } });
    } else if (url.pathname === "/api/play/options") {
      await route.fulfill({ json: { gameTypes: [], deckTypes: [] } });
    } else if (url.pathname === "/api/play/games/active") {
      activeRequests += 1;
      const messageId = activeRequests === 1 ? 1 : 2;
      await route.fulfill({ json: {
        games: [{ gameId: "resume-game", events: [{ id: messageId, event: {
          method: "GAME_ASK", objectId: "resume-game", messageId, data: { message: `Prompt ${messageId}` },
        } }] }],
        cursor: messageId,
      } });
    } else if (url.pathname === "/api/play/events") {
      await route.fulfill({ json: { events: [] } });
    } else if (url.pathname.endsWith("/actions")) {
      submitted.push((JSON.parse(request.postData() ?? "{}") as { expectedMessageId: number }).expectedMessageId);
      await route.fulfill({ json: { accepted: true } });
    } else {
      await route.continue();
    }
  });
  await page.reload();
  await page.locator("#modetabs .mtab", { hasText: "Play" }).click();
  await page.getByLabel("Saved deck").selectOption("");
  await page.getByRole("button", { name: "Resume engine game resume-game" }).click();
  await expect(page.locator(".play-prompt")).toContainText("Prompt 2");
  await page.getByRole("button", { name: "Yes", exact: true }).click();
  await expect.poll(() => submitted).toEqual([2]);
});

test("holds game controls during an action and does not submit a repeated click", async ({ page }) => {
  await signUp(page, "playenginepending");
  let finishAction: (() => void) | undefined;
  let finishOldPoll: (() => void) | undefined;
  let holdNextPoll = false;
  let promptId = 1;
  let actions = 0;
  const prompt = () => ({ id: promptId, event: { method: "GAME_ASK", objectId: "pending-game", messageId: promptId, data: { message: `Decision ${promptId}` } } });
  await page.route("**/api/play/**", async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === "/api/play/status") await route.fulfill({ json: { enabled: true } });
    else if (url.pathname === "/api/play/options") await route.fulfill({ json: { gameTypes: [], deckTypes: [] } });
    else if (url.pathname === "/api/play/games/active") await route.fulfill({ json: { games: [{ gameId: "pending-game", events: [prompt()] }], cursor: promptId, stream: "pending-stream" } });
    else if (url.pathname === "/api/play/events") {
      if (holdNextPoll) {
        holdNextPoll = false;
        await new Promise<void>((resolve) => { finishOldPoll = resolve; });
        await route.fulfill({ status: 503, json: { error: "An old poll failed.", recovery: "taken_over" } });
      } else await route.fulfill({ json: {
        events: Number(url.searchParams.get("after")) < promptId || url.searchParams.has("resync") ? [prompt()] : [],
        stream: "pending-stream",
      } });
    }
    else if (url.pathname.endsWith("/actions")) {
      actions += 1;
      await new Promise<void>((resolve) => { finishAction = resolve; });
      await route.fulfill({ json: { accepted: true } });
    } else await route.continue();
  });
  await page.reload();
  await page.locator("#modetabs .mtab", { hasText: "Play" }).click();
  await page.getByRole("button", { name: "Resume engine game pending-game" }).click();
  const yes = page.getByRole("button", { name: "Yes", exact: true });
  await expect(yes).toBeEnabled();
  holdNextPoll = true;
  await expect.poll(() => typeof finishOldPoll).toBe("function");
  await yes.evaluate((button: HTMLButtonElement) => { button.click(); button.click(); });
  await expect.poll(() => actions).toBe(1);
  await expect(yes).toBeDisabled();
  await expect(page.getByRole("button", { name: "Concede", exact: true })).toBeDisabled();
  const oldPollFailed = page.waitForResponse((response) => new URL(response.url()).pathname === "/api/play/events" && response.status() === 503);
  finishOldPoll?.();
  await oldPollFailed;
  promptId = 2;
  finishAction?.();
  await expect(page.locator(".play-prompt")).toContainText("Decision 2");
  await expect(yes).toBeEnabled();
  expect(actions).toBe(1);
});

for (const interruption of ["server_restart", "taken_over"] as const) {
  test(`stops native recovery after ${interruption} and removes the old private view`, async ({ page }) => {
    await signUp(page, `playstop${interruption}`);
    let interrupted = false;
    let dismissed = false;
    let polls = 0;
    const events = [
      { id: 79, event: { method: "GAME_INIT", objectId: "stopped-game", messageId: 79,
        data: { players: [], myHand: { private: { name: "Private recovery card" } }, turn: 1 } } },
      { id: 80, event: { method: "GAME_ASK", objectId: "stopped-game", messageId: 80, data: { message: "Old decision" } } },
    ];
    const notices = () => interrupted && !dismissed && interruption === "server_restart"
      ? [{ gameId: "stopped-game", reason: "server_restart", interruptedAt: "2026-11-29 10:00:00" }] : [];
    await page.route("**/api/play/**", async (route) => {
      const url = new URL(route.request().url());
      if (url.pathname === "/api/play/status") await route.fulfill({ json: { enabled: true } });
      else if (url.pathname === "/api/play/options") await route.fulfill({ json: { gameTypes: [], deckTypes: [] } });
      else if (url.pathname === "/api/play/games/active") await route.fulfill({ json: {
        games: interrupted ? [] : [{ gameId: "stopped-game", events }], cursor: interrupted ? 0 : 80,
        stream: interrupted ? "new-server" : "old-server", interruptedGames: notices(),
      } });
      else if (url.pathname === "/api/play/events") {
        polls += 1;
        await route.fulfill(interrupted && interruption === "taken_over"
          ? { status: 503, json: { error: "The engine session was signed in elsewhere. Automatic recovery has stopped.", recovery: "taken_over" } }
          : { json: { events: interrupted ? [] : events, cursor: interrupted ? 0 : 80, reset: true,
            games: interrupted ? [] : ["stopped-game"], stream: interrupted ? "new-server" : "old-server", interruptedGames: notices() } });
      } else if (url.pathname.endsWith("/interruption")) {
        dismissed = true;
        await route.fulfill({ json: { dismissed: true } });
      } else await route.continue();
    });
    await page.reload();
    await page.locator("#modetabs .mtab", { hasText: "Play" }).click();
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole("button", { name: "Resume engine game stopped-game" }).click();
    await expect(page.getByText("Private recovery card", { exact: true })).toBeVisible();
    interrupted = true;
    await expect(page.getByText("Recovery stopped", { exact: true })).toBeVisible();
    await expect(page.getByRole("alert")).toContainText(interruption === "server_restart" ? "cannot be restored" : "signed in elsewhere");
    await expect(page.getByText("Private recovery card", { exact: true })).toHaveCount(0);
    await expect(page.locator(".play-prompt")).toHaveCount(0);
    const stoppedPolls = polls;
    await page.waitForTimeout(1500);
    expect(polls).toBe(stoppedPolls);
    expect(await page.locator("#view-play").evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
    await page.getByRole("button", { name: "Return to Play setup", exact: true }).click();
    if (interruption === "server_restart") {
      await expect(page.getByText("Interrupted engine game stopped-game", { exact: true })).toBeVisible();
      await page.getByRole("button", { name: "Dismiss interruption notice", exact: true }).click();
      await expect(page.getByText("Interrupted engine game stopped-game", { exact: true })).toHaveCount(0);
    }
  });
}

test("plays a saved-deck engine game through the native Play UI", async ({ page }) => {
  test.skip(!process.env.MANAVAULT_PLAYMAT_URL, "requires the private Playmat integration service");
  test.setTimeout(180_000);
  await signUp(page, "playengineui");
  const created = await page.request.post("/api/decks", {
    headers: { "x-mana-vault": "1" },
    data: { name: "Engine UI acceptance deck", format: "modern" },
  });

  expect(created.status()).toBe(201);
  const deckId = String((await created.json()).id);

  try {
    const added = await page.request.post(`/api/decks/${deckId}/cards`, {
      headers: { "x-mana-vault": "1" },
      data: { cardId: "mountain-m21", zone: "main", quantity: 60 },
    });
    expect(added.status()).toBe(201);

    await page.reload();
    await page.locator("#modetabs .mtab", { hasText: "Play" }).click();
    await page.getByLabel("Saved deck").selectOption(deckId);
    const gameType = page.getByLabel("Game type");
    const deckType = page.getByLabel("Deck format");
    await expect(gameType.locator("option")).toContainText(["Two Player Duel"]);
    await expect(deckType.locator("option")).toContainText(["Constructed - Modern"]);
    await gameType.selectOption("Two Player Duel");
    await deckType.selectOption("Constructed - Modern");
    await page.getByRole("button", { name: "Start against AI" }).click();

    const prompt = page.locator(".play-prompt");
    await expect(prompt).toBeVisible({ timeout: 60_000 });
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const messageId = await prompt.getAttribute("data-message-id");
      const keepHand = prompt.getByRole("button", { name: "Keep", exact: true });
      if (await keepHand.isVisible()) {
        await keepHand.click();
      } else if (await prompt.getAttribute("data-web-prompt") === "startingPlayer") {
        await prompt.getByRole("button").filter({ hasNotText: "Concede" }).first().click();
      } else {
        break;
      }
      await expect(prompt).not.toHaveAttribute("data-message-id", messageId ?? "", { timeout: 60_000 });
    }

    const playMountain = page.getByRole("button", { name: "Play Mountain" }).first();
    for (let attempt = 0; attempt < 12 && !(await playMountain.isVisible()); attempt += 1) {
      const pass = prompt.getByRole("button", { name: "Pass priority until next main phase" });
      if (!(await pass.isVisible())) break;
      const messageId = await prompt.getAttribute("data-message-id");
      if (!messageId) throw new Error("The priority prompt did not have a message ID.");
      await pass.click();
      await expect(prompt).not.toHaveAttribute("data-message-id", messageId, { timeout: 30_000 });
      await expect(prompt).toBeVisible({ timeout: 30_000 });
    }
    try {
      await expect(playMountain).toBeVisible({ timeout: 60_000 });
    } catch (reason) {
      const hasPrompt = await prompt.count() > 0;
      console.error("Engine UI state:", JSON.stringify({
        prompt: hasPrompt ? await prompt.textContent() : null,
        marker: hasPrompt ? await prompt.getAttribute("data-web-prompt") : null,
        handCount: await page.locator(".play-zone").filter({ has: page.locator("h3", { hasText: "Your hand" }) }).locator(".engine-card").count(),
        error: await page.locator("#view-play [role=alert]").allTextContents(),
      }));
      throw reason;
    }
    await expect(page.getByLabel("Game progress")).toContainText("Turn");
    await playMountain.click();
    await expect(page.locator(".play-player-row .engine-card").filter({ hasText: "Mountain" }).first())
      .toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole("button", { name: "Concede" })).toBeVisible();
    const eventRequests = (url: URL) => url.pathname === "/api/play/events";
    await page.route(eventRequests, (route) => route.abort());
    await expect(page.getByText("Connection unavailable", { exact: true })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText("Retrying game updates.", { exact: false })).toBeVisible();
    await page.unroute(eventRequests);
    await expect(page.getByText("Connected", { exact: true })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText("Retrying game updates.", { exact: false })).toHaveCount(0);
    const gameId = await page.locator("#view-play .play-toolbar b").first().textContent();
    if (!gameId) throw new Error("The engine game did not have an ID.");
    if (process.env.MANAVAULT_PLAYMAT_RECONNECT_TEST === "1") {
      const oldSession = await (await page.request.get("/api/play/games/active")).json();
      const oldMessage = Number(await prompt.getAttribute("data-message-id"));
      expect((await page.request.post("/api/test/play-transport", {
        headers: { "x-mana-vault": "1" }, data: { mode: "offline" },
      })).status()).toBe(200);
      try {
        await expect(page.getByText("Connection unavailable", { exact: true })).toBeVisible({ timeout: 30_000 });
        await expect(page.getByRole("button", { name: "Concede", exact: true })).toBeDisabled();
      } finally {
        expect((await page.request.post("/api/test/play-transport", {
          headers: { "x-mana-vault": "1" }, data: { mode: "online" },
        })).status()).toBe(200);
      }
      await page.getByRole("button", { name: "Retry connection", exact: true }).click();
      await expect(page.getByText("Connected", { exact: true })).toBeVisible({ timeout: 30_000 });
      await expect(page.getByRole("button", { name: "Concede", exact: true })).toBeEnabled({ timeout: 30_000 });
      const restored = await (await page.request.get("/api/play/games/active")).json();
      expect(restored.stream).not.toBe(oldSession.stream);
      expect((await page.request.post(`/api/play/games/${gameId}/actions`, {
        headers: { "x-mana-vault": "1" },
        data: { expectedMessageId: oldMessage, expectedStream: oldSession.stream, type: "sendPlayerBoolean", data: false },
      })).status()).toBe(409);
    }
    await page.reload();
    await page.locator("#modetabs .mtab", { hasText: "Play" }).click();
    await page.getByRole("button", { name: `Resume engine game ${gameId}` }).click();
    await expect(page.locator(".play-player-row .engine-card").filter({ hasText: "Mountain" }).first())
      .toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole("button", { name: "Concede" })).toBeVisible({ timeout: 30_000 });
    const previousPromptId = await prompt.getAttribute("data-message-id");
    if (!previousPromptId) throw new Error("The card-play prompt did not have a message ID.");
    const passPriority = page.getByRole("button", { name: "Pass priority until next main phase" });
    const passResponse = page.waitForResponse((response) =>
      /\/api\/play\/games\/[^/]+\/actions$/.test(new URL(response.url()).pathname)
      && response.request().method() === "POST",
    );
    await passPriority.click();
    expect((await passResponse).status()).toBe(200);
    await expect(prompt).not.toHaveAttribute("data-message-id", previousPromptId, { timeout: 60_000 });
    await expect(page.getByRole("button", { name: "Concede" })).toBeVisible({ timeout: 60_000 });
    await page.getByRole("button", { name: "Concede" }).click();
    await expect(page.locator("#view-play .play-toolbar").first()).toContainText("Game ended", { timeout: 60_000 });
  } finally {
    const deleted = await page.request.delete(`/api/decks/${deckId}`, { headers: { "x-mana-vault": "1" } });
    expect(deleted.status()).toBe(200);
  }
});

test("casts and resolves a targeted spell in the real engine through the native Play UI", async ({ page }) => {
  test.skip(!process.env.MANAVAULT_PLAYMAT_URL, "requires the private Playmat integration service");
  test.setTimeout(180_000);
  const username = await signUp(page, "playspell");
  const created = await page.request.post("/api/decks", {
    headers: { "x-mana-vault": "1" },
    data: { name: "Engine spell acceptance deck", format: "modern" },
  });
  expect(created.status()).toBe(201);
  const deckId = String((await created.json()).id);

  try {
    const added = await page.request.post(`/api/decks/${deckId}/cards`, {
      headers: { "x-mana-vault": "1" },
      data: { cardId: "gut-shot-nph", zone: "main", quantity: 40 },
    });
    expect(added.status()).toBe(201);
    await page.reload();
    await page.locator("#modetabs .mtab", { hasText: "Play" }).click();
    await page.getByLabel("Saved deck").selectOption(deckId);
    await page.getByLabel("Game type").selectOption("Two Player Duel");
    await page.getByLabel("Deck format").selectOption("Constructed - Freeform");
    await page.getByRole("button", { name: "Start against AI" }).click();

    const prompt = page.locator(".play-prompt");
    const player = page.locator(".play-player").filter({ has: page.getByText(username, { exact: true }) });
    await expect(prompt).toBeVisible({ timeout: 60_000 });
    let cast = false;
    let paidLife = false;
    let selectedTarget = false;
    let initialLife: number | null = null;
    for (let responses = 0; responses < 30; responses += 1) {
      const graveyard = player.locator("details").filter({ has: page.getByText(/^Graveyard \(/) });
      if (cast && paidLife && selectedTarget && await graveyard.count() && (await graveyard.textContent())?.includes("Gut Shot")) break;
      const messageId = await prompt.getAttribute("data-message-id");
      if (!messageId) throw new Error("The engine did not provide an active spell prompt.");
      const keep = prompt.getByRole("button", { name: "Keep", exact: true });
      const play = page.getByRole("button", { name: "Play Gut Shot" }).first();
      const pass = prompt.getByRole("button", { name: "Pass priority", exact: true });
      if (await keep.isVisible()) {
        await keep.click();
      } else if (await prompt.getAttribute("data-web-prompt") === "startingPlayer") {
        await prompt.getByRole("button", { name: username, exact: true }).click();
      } else if (!cast && await play.isVisible()) {
        const text = await player.locator("span").first().textContent();
        const life = text?.match(/^Life (\d+)/);
        if (!life) throw new Error(`The engine did not provide the player's life total: ${text}`);
        initialLife = Number(life[1]);
        cast = true;
        await play.click();
      } else if (cast && !paidLife && /Pay 2 life instead of/i.test(await prompt.textContent() ?? "")) {
        paidLife = true;
        await prompt.getByRole("button", { name: "Yes", exact: true }).click();
      } else if (cast && !selectedTarget && await prompt.getByRole("button", { name: username, exact: true }).isVisible()) {
        selectedTarget = true;
        await prompt.getByRole("button", { name: username, exact: true }).click();
      } else if (await pass.isVisible()) {
        await pass.click();
      } else {
        throw new Error(`Unsupported engine spell prompt: ${await prompt.textContent()}`);
      }
      await expect(prompt).not.toHaveAttribute("data-message-id", messageId, { timeout: 30_000 });
      await expect(prompt).toBeVisible({ timeout: 30_000 });
    }

    expect(cast).toBe(true);
    expect(paidLife).toBe(true);
    expect(selectedTarget).toBe(true);
    expect(initialLife).not.toBeNull();
    await expect(player.locator("details").filter({ has: page.getByText(/^Graveyard \(/) })).toContainText("Gut Shot");
    const result = await player.locator("span").first().textContent();
    const finalLife = result?.match(/^Life (\d+)/);
    if (!finalLife || initialLife === null) throw new Error(`The engine did not provide the resolved life total: ${result}`);
    expect(Number(finalLife[1])).toBe(initialLife - 3);
    await page.getByRole("button", { name: "Concede" }).click();
    await expect(page.locator("#view-play .play-toolbar").first()).toContainText("Game ended", { timeout: 60_000 });
  } finally {
    const deleted = await page.request.delete(`/api/decks/${deckId}`, { headers: { "x-mana-vault": "1" } });
    expect(deleted.status()).toBe(200);
  }
});

test("pays mana for a targeted spell in the real engine through the native Play UI", async ({ page }) => {
  test.skip(!process.env.MANAVAULT_PLAYMAT_URL, "requires the private Playmat integration service");
  test.setTimeout(180_000);
  const username = await signUp(page, "playmana");
  const created = await page.request.post("/api/decks", {
    headers: { "x-mana-vault": "1" },
    data: { name: "Engine mana acceptance deck", format: "modern" },
  });
  expect(created.status()).toBe(201);
  const deckId = String((await created.json()).id);

  try {
    const added = await page.request.post(`/api/decks/${deckId}/cards`, {
      headers: { "x-mana-vault": "1" },
      data: { cardId: "spikefield-znr", zone: "main", quantity: 40 },
    });
    expect(added.status()).toBe(201);
    await page.reload();
    await page.locator("#modetabs .mtab", { hasText: "Play" }).click();
    await page.getByLabel("Saved deck").selectOption(deckId);
    await page.getByLabel("Game type").selectOption("Two Player Duel");
    await page.getByLabel("Deck format").selectOption("Constructed - Freeform");
    await page.getByRole("button", { name: "Start against AI" }).click();

    const prompt = page.locator(".play-prompt");
    const player = page.locator(".play-player").filter({ has: page.getByText(username, { exact: true }) });
    const land = player.locator(".play-card-row .engine-card").filter({ hasText: "Spikefield Cave" });
    const graveyard = player.locator("details").filter({ has: page.getByText(/^Graveyard \(/) });
    await expect(prompt).toBeVisible({ timeout: 60_000 });
    let choosingLand = false;
    let landTurn: number | null = null;
    let casting = false;
    let selectedTarget = false;
    let paidMana = false;
    let initialLife: number | null = null;
    for (let responses = 0; responses < 40; responses += 1) {
      if (casting && selectedTarget && paidMana && await graveyard.count()
        && (await graveyard.textContent())?.includes("Spikefield Hazard")) break;
      const progressBar = page.getByLabel("Game progress");
      const progress = await progressBar.count() ? await progressBar.textContent() : null;
      const turn = progress?.match(/Turn (\d+)/);
      if (landTurn === null && await land.count() && turn) landTurn = Number(turn[1]);
      const messageId = await prompt.getAttribute("data-message-id");
      if (!messageId) throw new Error("The engine did not provide an active mana prompt.");
      const keep = prompt.getByRole("button", { name: "Keep", exact: true });
      const play = page.getByRole("button", { name: /^Play Spikefield Hazard/ }).first();
      const playLand = prompt.getByRole("button", { name: /Play Spikefield Cave/ });
      const castSpell = prompt.getByRole("button", { name: /Cast Spikefield Hazard/ });
      const tap = page.getByRole("button", { name: "Tap Spikefield Cave for mana" });
      const pass = prompt.getByRole("button", { name: "Pass priority until next main phase" });
      if (await keep.isVisible()) {
        await keep.click();
      } else if (await prompt.getAttribute("data-web-prompt") === "startingPlayer") {
        await prompt.getByRole("button", { name: username, exact: true }).click();
      } else if (choosingLand && await playLand.isVisible()) {
        choosingLand = false;
        await playLand.click();
      } else if (casting && await castSpell.isVisible()) {
        await castSpell.click();
      } else if (casting && !selectedTarget && await prompt.getByRole("button", { name: username, exact: true }).isVisible()) {
        selectedTarget = true;
        await prompt.getByRole("button", { name: username, exact: true }).click();
      } else if (casting && !paidMana && await tap.isVisible()) {
        paidMana = true;
        await tap.click();
      } else if (!casting && !choosingLand && await play.isVisible()
        && (landTurn === null || (turn && Number(turn[1]) >= landTurn + 2))) {
        if (landTurn === null) {
          choosingLand = true;
        } else {
          const text = await player.locator("span").first().textContent();
          const life = text?.match(/^Life (\d+)/);
          if (!life) throw new Error(`The engine did not provide the player's life total: ${text}`);
          initialLife = Number(life[1]);
          casting = true;
        }
        await play.click();
      } else if (await pass.isVisible()) {
        await pass.click();
      } else {
        throw new Error(`Unsupported engine mana prompt: ${await prompt.textContent()}`);
      }
      await expect(prompt).not.toHaveAttribute("data-message-id", messageId, { timeout: 30_000 });
      await expect(prompt).toBeVisible({ timeout: 30_000 });
    }

    expect(landTurn).not.toBeNull();
    expect(casting).toBe(true);
    expect(selectedTarget).toBe(true);
    expect(paidMana).toBe(true);
    await expect(graveyard).toContainText("Spikefield Hazard");
    const result = await player.locator("span").first().textContent();
    const finalLife = result?.match(/^Life (\d+)/);
    if (!finalLife || initialLife === null) throw new Error(`The engine did not provide the resolved life total: ${result}`);
    expect(Number(finalLife[1])).toBe(initialLife - 1);
    await page.getByRole("button", { name: "Concede" }).click();
    await expect(page.locator("#view-play .play-toolbar").first()).toContainText("Game ended", { timeout: 60_000 });
  } finally {
    const deleted = await page.request.delete(`/api/decks/${deckId}`, { headers: { "x-mana-vault": "1" } });
    expect(deleted.status()).toBe(200);
  }
});

test("resolves creature combat in the real engine through the native Play UI", async ({ page }) => {
  test.skip(!process.env.MANAVAULT_PLAYMAT_URL, "requires the private Playmat integration service");
  test.setTimeout(300_000);
  const username = await signUp(page, "playcombat");
  const created = await page.request.post("/api/decks", {
    headers: { "x-mana-vault": "1" },
    data: { name: "Engine combat acceptance deck", format: "modern" },
  });
  expect(created.status()).toBe(201);
  const deckId = String((await created.json()).id);

  try {
    const added = await page.request.post(`/api/decks/${deckId}/cards`, {
      headers: { "x-mana-vault": "1" },
      data: { cardId: "memnite-som", zone: "main", quantity: 40 },
    });
    expect(added.status()).toBe(201);
    await page.reload();
    await page.locator("#modetabs .mtab", { hasText: "Play" }).click();
    await page.getByLabel("Saved deck").selectOption(deckId);
    await page.getByLabel("Game type").selectOption("Two Player Duel");
    await page.getByLabel("Deck format").selectOption("Constructed - Freeform");
    await page.getByRole("button", { name: "Start against AI" }).click();

    const prompt = page.locator(".play-prompt");
    const player = page.locator(".play-player").filter({ has: page.getByText(username, { exact: true }) });
    const opponent = page.locator(".play-player").filter({ hasNot: page.getByText(username, { exact: true }) });
    const playerGraveyard = player.locator("details").filter({ has: page.getByText(/^Graveyard \(/) });
    const opponentGraveyard = opponent.locator("details").filter({ has: page.getByText(/^Graveyard \(/) });
    await expect(prompt).toBeVisible({ timeout: 60_000 });
    let cast = false;
    let selectedAttacker = false;
    let finishedAttackers = false;
    let initialOpponentLife: number | null = null;
    let resolved = false;
    for (let responses = 0; responses < 100; responses += 1) {
      if (finishedAttackers && initialOpponentLife !== null) {
        const lifeText = await opponent.locator("span").first().textContent();
        const life = lifeText?.match(/^Life (\d+)/);
        if (!life) throw new Error(`The engine did not provide the opponent's life total: ${lifeText}`);
        const damage = Number(life[1]) === initialOpponentLife - 1;
        const traded = await playerGraveyard.count() && await opponentGraveyard.count()
          && (await playerGraveyard.textContent())?.includes("Memnite")
          && (await opponentGraveyard.textContent())?.includes("Memnite");
        if (damage || traded) {
          resolved = true;
          break;
        }
      }

      const messageId = await prompt.getAttribute("data-message-id");
      if (!messageId) throw new Error("The engine did not provide an active combat prompt.");
      const keep = prompt.getByRole("button", { name: "Keep", exact: true });
      const play = page.getByRole("button", { name: "Play Memnite" }).first();
      const castSpell = prompt.getByRole("button", { name: /Cast Memnite/ });
      const attacker = player.getByRole("button", { name: "Select Memnite as attacker" }).first();
      const finishAttackers = prompt.getByRole("button", { name: "Finish attackers" });
      const finishBlockers = prompt.getByRole("button", { name: "Finish blockers" });
      const pass = prompt.getByRole("button", { name: "Pass priority", exact: true });
      if (await keep.isVisible()) {
        await keep.click();
      } else if (await prompt.getAttribute("data-web-prompt") === "startingPlayer") {
        await prompt.getByRole("button", { name: username, exact: true }).click();
      } else if (!cast && await play.isVisible()) {
        cast = true;
        await play.click();
      } else if (cast && await castSpell.isVisible()) {
        await castSpell.click();
      } else if (cast && !selectedAttacker && await attacker.isVisible()) {
        const text = await opponent.locator("span").first().textContent();
        const life = text?.match(/^Life (\d+)/);
        if (!life) throw new Error(`The engine did not provide the opponent's life total: ${text}`);
        initialOpponentLife = Number(life[1]);
        selectedAttacker = true;
        await attacker.click();
      } else if (await finishAttackers.isVisible()) {
        finishedAttackers = selectedAttacker;
        await finishAttackers.click();
      } else if (await finishBlockers.isVisible()) {
        await finishBlockers.click();
      } else if (await pass.isVisible()) {
        await pass.click();
      } else {
        throw new Error(`Unsupported engine combat prompt: ${await prompt.textContent()}`);
      }
      await expect(prompt).not.toHaveAttribute("data-message-id", messageId, { timeout: 30_000 });
      await expect(prompt).toBeVisible({ timeout: 30_000 });
    }

    expect(cast).toBe(true);
    expect(selectedAttacker).toBe(true);
    expect(finishedAttackers).toBe(true);
    expect(resolved).toBe(true);
    await page.getByRole("button", { name: "Concede" }).click();
    await expect(page.locator("#view-play .play-toolbar").first()).toContainText("Game ended", { timeout: 60_000 });
  } finally {
    const deleted = await page.request.delete(`/api/decks/${deckId}`, { headers: { "x-mana-vault": "1" } });
    expect(deleted.status()).toBe(200);
  }
});

test("finishes a real engine game without conceding through the native Play UI", async ({ page }) => {
  test.skip(!process.env.MANAVAULT_PLAYMAT_URL, "requires the private Playmat integration service");
  test.setTimeout(300_000);
  await signUp(page, "playenginefinish");
  const created = await page.request.post("/api/decks", {
    headers: { "x-mana-vault": "1" },
    data: { name: "Engine completion acceptance deck", format: "modern" },
  });
  expect(created.status()).toBe(201);
  const deckId = String((await created.json()).id);

  try {
    const added = await page.request.post(`/api/decks/${deckId}/cards`, {
      headers: { "x-mana-vault": "1" },
      data: { cardId: "mountain-m21", zone: "main", quantity: 60 },
    });
    expect(added.status()).toBe(201);
    await page.reload();
    await page.locator("#modetabs .mtab", { hasText: "Play" }).click();
    await page.getByLabel("Saved deck").selectOption(deckId);
    await page.getByLabel("Game type").selectOption("Two Player Duel");
    await page.getByLabel("Deck format").selectOption("Constructed - Modern");
    await page.getByRole("button", { name: "Start against AI" }).click();

    const prompt = page.locator(".play-prompt");
    const ended = page.locator("#view-play .play-toolbar").first().getByText("Game ended", { exact: true });
    await expect(prompt).toBeVisible({ timeout: 60_000 });
    let responses = 0;
    const maxResponses = 300;
    const responseCounts = { keep: 0, startingPlayer: 0, mountain: 0, pass: 0 };
    for (; responses < maxResponses; responses += 1) {
      if (await ended.isVisible()) break;
      const messageId = await prompt.getAttribute("data-message-id");
      if (!messageId) throw new Error("The engine did not provide an active prompt.");
      const keep = prompt.getByRole("button", { name: "Keep", exact: true });
      const mountain = page.getByRole("button", { name: "Play Mountain" }).first();
      const pass = prompt.getByRole("button", { name: "Pass priority until next main phase" });
      if (await keep.isVisible()) {
        responseCounts.keep += 1;
        await keep.click();
      } else if (await prompt.getAttribute("data-web-prompt") === "startingPlayer") {
        responseCounts.startingPlayer += 1;
        await prompt.getByRole("button").filter({ hasNotText: "Concede" }).first().click();
      } else if (await mountain.isVisible()) {
        responseCounts.mountain += 1;
        await mountain.click();
      } else if (await pass.isVisible()) {
        responseCounts.pass += 1;
        await pass.click();
      } else {
        throw new Error(`Unsupported engine prompt during completion test: ${await prompt.textContent()}`);
      }
      await expect.poll(async () => {
        if (await ended.isVisible()) return true;
        const nextId = await prompt.count() ? await prompt.getAttribute("data-message-id") : null;
        return nextId !== null && nextId !== messageId;
      }, { timeout: 30_000 }).toBe(true);
    }
    if (responses === maxResponses) {
      throw new Error(`Engine game did not finish after ${responses} responses: ${JSON.stringify({
        responseCounts,
        players: await page.locator(".play-player").allTextContents(),
        prompt: await prompt.textContent(),
      })}`);
    }
    await expect(ended).toBeVisible();
  } finally {
    const deleted = await page.request.delete(`/api/decks/${deckId}`, { headers: { "x-mana-vault": "1" } });
    expect(deleted.status()).toBe(200);
  }
});
