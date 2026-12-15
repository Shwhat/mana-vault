# Vault development reference

This document records application-specific technical requirements. It is not a standing assignment or a separate reusable agent policy. Follow existing required CI and the current authorized task; focused worker verification is distinct from integration/release. No application version change or publication is implied by documentation edits. Preserve existing data, security, and deployed interfaces.

## Development and release requirements

Reusable procedures (load only when applicable to the assignment) live in Agents: [build workflow](https://github.com/Shwhat/Agents/blob/main/skills/program-build-workflow/SKILL.md), [shared UI](https://github.com/Shwhat/Agents/blob/main/skills/shared-ui-development/SKILL.md), [About guide](https://github.com/Shwhat/Agents/blob/main/skills/program-about-guide/SKILL.md), [release management](https://github.com/Shwhat/Agents/blob/main/skills/release-management/SKILL.md) and [Docker setup](https://github.com/Shwhat/Agents/blob/main/skills/docker-server-setup/SKILL.md). Vault-specific details follow:

- At authorized release, ship the server and Android app together and attach the debug APK. The `Android app` workflow builds it for matching pull request paths and pushes to main (artifact `mana-vault-X.Y.Z-debug`; pushes to main also replace the `debug` pre-release on the releases page with it), signed with the shared debug key `apps/android/android/app/debug-shared.p12` so debug builds install over each other. Use the exact-commit CI artifact to verify Android release delivery; a historical workspace could not reach Maven Central, which is not a current environment assumption.
- Vault versions are synchronized in the root, server, web, Android, play-core and playmat-protocol package manifests and `package-lock.json` (regenerate with `npm install --package-lock-only`). A static test checks they match.
- For full integration or release validation, Vault's command is `npm run test:all`. Where Playwright cannot download its browser, use an installed Chrome with `PW_CHANNEL=chrome npm run test:all`.
- Application UI work also follows the [Vault-specific tab contract](tab-implementation-guide.md). Shortcut documentation and handling are in the README, About settings and shortcuts page, `apps/web/src/actions.tsx` and `apps/web/src/main.tsx`.

## Code map

| Path | Contents |
|---|---|
| `apps/server/src/app.ts` | Fastify app: request guard and security headers, account routes (new accounts get a Main collection), prefs, card search and card detail (prices, flavor name, owned per collection with etched and trade, wanted in wishlists), collection imports, decks (scoped by owner and members, rename, delete), backups, catalog status, SPA fallback for `/about/...` |
| `apps/server/src/library.ts` | Access checks, collections CRUD (kind), `collectionValue`, `ENTRY_COLUMNS`, copy keys in POST/PUT (`trade`)/move, bulk add `POST /cards/add` (returns before and after for undo), set completion and missing, members, shares |
| `apps/server/src/insights.ts` | `summarize` (stat tiles and buckets), `deckOwnership`, routes `/api/collections/:id/stats`, `/api/decks/:id/stats`, `/api/decks/:id/ownership`, `/api/trade` |
| `apps/server/src/copies.ts` | Copy key parsing (`readCopyKey`, `readCondition`, `readLanguage`, `readFinish`), conditions and languages, `priceSql` per currency |
| `apps/server/src/scan.ts` | Scan matching: `NameMatcher` (in-memory trigram index of names, front faces and flavor names, rebuilt when the catalog changes), `readInfoLine`, `matchScan`; routes `POST /api/scan/match` and `GET /api/cards/:cardId/printings` |
| `apps/server/src/sets.ts` | Scryfall set list storage (`saveSets`, with symbol address and details), set search (`listSets`), `setDetails`, `setsWithSymbols` |
| `apps/server/src/scryfall-extras.ts` | Set symbols, symbology, migrations (`applyMigrations`, `mergePrinting`, `mergeHooks`), catalogs and `suggest`, card back, `importScryfallExtras` |
| `apps/server/src/receipts.ts` | Receipt reading: `pdfText`, `pictureText`, `parseReceipt` (date, place, products, set codes, product names, tax, shipping), `productNameOf` |
| `apps/server/src/sealed.ts` | MTGJSON named sealed products and decklists: tables, `importSealedData`, `sealedChoices`, `matchSealed`, `deckList`, `listedCopies`, `sealedDeckCards` |
| `apps/server/src/mtgjson.ts` | MTGJSON data (0.21.0): tables and card columns, stores and price SQL (`sourcePrice`, `priceColumns`, `buylistSql`, `sourceChain`, `priceSourceOf`), downloads and `dataEntries`, `importAllPrintings`, `importPrices`, `importSkus`, `importCatalogs`, `importMtgjson`, parts status |
| `apps/server/src/mtgjson-routes.ts`, `boosters.ts`, `price-context.ts` | Administration's MTGJSON routes and `startMtgjsonRunner`, card market data, precons, barcodes, booster values and virtual packs; expected value, `openPacks`, `pullsAllowed`; the request's main price source |
| `apps/server/src/app-updates.ts` | `/api/app/latest` and `/api/app/apk` (public), the APK fetched once from the GitHub release |
| `apps/server/src/extras.ts` | Routes for set symbols, symbology, suggestions and lists, card backs, the art library and Administration's card database parts and language estimate; `importCustomArt`, `addToArtLibrary` |
| `apps/server/src/svg.ts` | `cleanSvg` and `SVG_HEADERS` |
| `apps/server/src/purchases.ts`, `copy-events.ts` | Purchase history tables, figures, chart, routes, backups; events for copies added or lowered and trades done or undone |
| `apps/web/src/views/PurchasesView.tsx`, `components/PurchaseDialogs.tsx`, `purchase-state.ts` | The Purchases view, its windows and the active opening |
| `apps/web/src/components/CustomSets.tsx`, `SymbolPicker.tsx`, `ArtLibrary.tsx`, `Suggest.tsx` | Custom sets tab (`SetMaker`), set menu, `symbolFor`, `openSetsTab`, `askMaker`; Symbols window, `SymbolGlyph`, `SymbolText`; art library window; text fields with suggestions |
| `apps/server/src/auth.ts` | Users (admin, disabled, must change), sessions (token hashes), prefs table, PBKDF2, rate limiter, cookie helpers |
| `apps/server/src/settings.ts` | Server settings with defaults, input checks, environment locks (`settingsFromEnvironment`) |
| `apps/server/src/admin.ts` | Administration routes (`/api/admin/...`): overview, settings, accounts, invites, devices, activity, server check and log, folder browser, server backups and restore; `logActivity`, `startBackupSchedule`, `applyPendingRestore` |
| `apps/server/src/pictures.ts` | Card pictures on the server: `/pictures/*`, the onSend address rewrite, background downloads, estimates, move; `localPicture` |
| `apps/server/src/logs.ts` | `captureLogs` keeps the newest 500 log lines for Administration |
| `apps/web/src/views/AdminView.tsx` | Administration and Setup pages, `chooseServerFolder`, `forcePasswordChange` |
| `apps/web/src/views/PriceHistory.tsx` | Price history chart and table on the card page |
| `apps/server/src/index.ts` | Startup, environment variables, `-healthcheck` flag |
| `apps/server/src/database.ts` | Schema and migrations: cards (finishes, promo, variation; prices and flavor_name in 0.3.0), sets, collections (kind), collection_cards (0.3.0 key with condition, language, trade; `upgradeCopies` rebuilds the 0.2.0 table), members, shares, decks.owner_id; `cardPricesStatement` |
| `apps/server/src/custom.ts` | Custom sets and custom cards: routes, card data reading (`readCardInput`, `manaValueOf`, `colorsIn`), `customCardUse`, pictures and art, `CUSTOM_PUBLIC` |
| `apps/server/src/proxies.ts` | Print list, full-size card pictures through the server (`scryfallSize`), mana symbols, tokens of a list |
| `apps/web/src/card-render.ts` | Card maker drawing: `FaceDesign`, frames and palettes, `frameOf`, text layout with symbols, `renderCard`, `loadPicture` |
| `apps/web/src/components/CardMaker.tsx` | The card maker: list, fields, art, card data, the rarity's set symbol, save, duplicate, delete, PNG export |
| `apps/web/src/proxy-print.ts`, `proxy-state.tsx` | Page layout (`layoutPages`, `facesOf`, `readSheet`), PDF, MakePlayingCards zip, MPC Autofill list; the print list state |
| `apps/web/src/views/ProxiesView.tsx` | Proxies view: Print tab (adding, lines, sheet settings, preview, exports) and the Card maker tab; `addFromDeckDialog` |
| `apps/web/src/components/PrintingDialog.tsx`, `ItemMenus.tsx` | The printing chooser (How many to change); collection and deck right-click menus and rename dialogs |
| `apps/web/src/components/CardMarks.tsx`, `AddButtons.tsx` | Shared card marks (finish and Upgrade wanted badges, CountPip and FinishPip for pictures, Owned and Other version owned, Remove how many); Add buttons and menu items with finishes that name the destination |
| `apps/web/src/components/PickOpen.tsx`, `zones.ts`, `search-sort.ts` | One click picks and a second opens (`pickOrOpen`); the zone button actions; search sorting kept in the browser (`sortFound`, `matchRank`, `plainWords`) |
| `apps/server/src/backup.ts` | Account backups marked with the app version since 0.17.1 (`APP_VERSION`, `compareVersions`); numbered layouts before that: 7 purchases, 6 art library, 5 custom sets and cards; version 4 (proxy, copy details, deck collection, deck links); before that version 3 (collections with kind, copies with finish, condition, language, trade, decks, deck cards, card records); versions 1 and 2 restore with defaults |
| `apps/server/src/collection-import.ts`, `deck-import.ts`, `card-search.ts`, `catalog-updater.ts`, `import-*.ts` | Import (condition, language, etched, tradelist counts, `nameMatch` for flavor and front face names), search (`usd`, `eur`, flavor names) and catalog logic; the bulk import stores prices and flavor names |
| `apps/server/src/decks.ts` | Deck routes: list, create (id from the caller), rename, format, description, cover card and deck collection, cards with links, tags, legality data and missing counts, link copies (`linkCopies`, switches printing), candidates; `ZONES`, `FORMATS`, `logDeck` |
| `apps/server/src/deck-builder.ts` | Deck builder routes: `GET /api/cards/resolve`, deck card tags, `replace` (edit as text, `replaceDeck`), history, tokens |
| `apps/server/src/links.ts` | Deck link helpers: `linkedCount`, `trimLinks`, `addLink`, `moveLinks`, `capDeckCardLinks`, `deckLinks`, `collectionLinks`, `touchDeckCollections` |
| `apps/web/src/formats.ts` | Export formats (`EXPORT_FORMATS`, `exportText`) |
| `apps/web/src/components/FileWindows.tsx`, `ContextMenu.tsx` | Import and Export windows; right-click and long-press row menus |
| `apps/web/src/views/HomeView.tsx`, `CardPage.tsx` | Phone Home screen; card page (versions, rulings, card actions button) |
| `apps/server/src/events.ts`, `apps/web/src/live.ts` | Live updates: `Events` (streams per account, `audience`, `publish`), `areasOf`, `/api/events`; the browser side (`useLiveUpdates`, `startOpeningScan`, `PURCHASES_CHANGED`) |
| `apps/web/src/card-layout.ts`, `components/CardFrame.tsx` | Card layout model and the frame every card picture uses, with the Card layout window and `chooseKind` |
| `apps/server/src/notes.ts` | Notes (0.22.0): tables and triggers, `READABLE`, top pages and description sync, versions, links, search, files, backups (`notesBackup`, `restoreNotes`), routes |
| `apps/server/src/notes-web.ts`, `apps/web/src/notes-html.ts` | Web pages and pictures fetched for notes (0.23.0): `guardedFetcher`, `refusedUrl`, `privateAddress`, routes; simplifying HTML, the article, source line |
| `apps/web/src/notes-md.ts`, `notes-state.ts`, `notes-io.ts`, `note-files.ts` | Notes editor parts and markdown, the tree store and calls, markdown import reading, offline pictures and `NOTE_CLASH` |
| `apps/web/src/components/NoteEditor.tsx`, `components/NotesPane.tsx`, `views/WikiView.tsx`, `android/notes-offline.ts` | The editor and toolbar; the tree, page view, dialogs, import and export; the Wiki tab; notes in the app offline |
| `apps/web/src/kept.ts`, `components/CollectionPicker.tsx`, `components/Precons.tsx` | Tab state kept for the session (0.21.0); New collection... in collection lists; Add precon as deck... and Add precon to collection... |
| `apps/web/src/components/Picks.tsx` | Picking several rows (check boxes, Ctrl and Shift click, Select all) and the pick bar |
| `apps/web/src/main.tsx` | Boot (`WebRoot`, or `AppRoot` with the app sign-in screen), keyboard shortcuts, desktop or phone shell, scanner, `useAppFeatures` (Back button, sync events, offers from notifications, update check) |
| `apps/web/src/android/` | `platform.ts` (native plugin interface, settings, server address rules, Back button), `net.ts` (requests with the device token), `offline.ts` (copy, queue, local changes, sync), `catalog.ts` (card list, offline search and scan matching), `idb.ts`, `AppScreens.tsx` (sign-in screen, sync chip, Devices, Changes not applied, update check) |
| `apps/server/src/mobile.ts` | Devices table and routes, `deviceUser`, CORS for https://localhost, `/api/sync`, `/api/sync/state`, `Revision`, `/api/catalog/compact` |
| `apps/server/src/scan-core.ts` | Scan matching rules shared with the app: `normalize`, `buildNameIndex`, `bestName`, `readInfoLine` |
| `apps/android/` | Capacitor project: `capacitor.config.json`, `android/` (Gradle, `ManaVaultPlugin.java`, `Settings.java`, `InboxWorker.java`, `MainActivity.java`, icons). Version from the root package.json. `.github/workflows/android.yml` builds it |
| `apps/web/src/store.tsx` | App state (`useStoreState`): undo stack, collections, facets and sort (`visibleCollection`), binder page, statistics, ownership, trade list, trade calculator (`TradeLine`), imports and exports (Moxfield CSV with condition, language, finish, tradelist) |
| `apps/web/src/scan-state.tsx` | Scanned list (`useScanState`, kept in localStorage), finishes (`finishCode`), `matchText`, Add to as one undo step, `scanTargets` |
| `apps/web/src/recognize.ts` | Tesseract worker from `/ocr`, the card outline geometry (`guideBox`, `guideInVideo`), crop and contrast (`prepare`), read modes (`readCard`); `window.__manaVaultScanText` replaces recognition in tests |
| `apps/web/src/library-state.tsx` | Collections CRUD, row picking, bulk remove and move, `editCopy`, `markTrade`, wishlist helpers, deck missing export, offers |
| `apps/web/src/types.ts` | Shared types; `priceOf`, `money`, `copyKey`, `copyLabel`, facet helpers (`cardTypes`, `colorKey`, `curveKey`, same rules as the server) |
| `apps/web/src/components/LibraryDialogs.tsx` | Collection settings (Wishlist checkbox) with the set picker, Copy details (`copyDialog`), Move, Send, Inbox, Accept, Sharing and Rename deck dialogs |
| `apps/web/src/views/CollectionView.tsx` | Collection header (switcher, Options, + Add, count line) and the Cards (chips, list, `Binder`, `Grid`, `Pocket`), Completion, Missing and Statistics tabs; the `Meter` |
| `apps/web/src/views/StatsView.tsx` | `StatsPanel`: stat tiles, `BarList`, mana curve columns |
| `apps/web/src/views/TradeView.tsx` | Trade view: trade picker, balance bar, two columns with lines (`LineRow`) and searches (`GiveSearch`, `GetSearch`), wishlist matches |
| `apps/web/src/trade-state.tsx` | `useTradeState`: trades, open trade, lines, complete with undo, send, accept, decline, copy, export, share link |
| `apps/web/src/components/TradeDialogs.tsx` | New, Rename, Complete, Send, Accept and Share trade binder dialogs |
| `apps/server/src/trades.ts` | Trade tables and routes, completing and reopening, proposals, matches, share link and the public `/share/:token` page |
| `apps/web/src/card-search.ts`, `filters.ts` | Paged card search hook; filter scopes, `matchesFilters`, `searchParams` |
| `apps/web/src/components/CardResults.tsx`, `Options.tsx`, `Picker.tsx` | Search result views and `useViewSearch`; the Options button, `Segments`, `LayoutRows`; the app's choice list |
| `apps/web/src/views/Views.tsx` | Card search (prices, tags, + Wishlist), `OwnershipTab`, `NoDeck`, `Quantity`, `zoneGroups` |
| `apps/web/src/views/DeckView.tsx` | The deck view: header with switcher and format badge, Cards tab (Quick add, legality bar, List, Text, Stacks, Grid, tokens, hover preview), Ownership, Statistics with Mana symbols and sources, Playtest, Description, History |
| `apps/web/src/deck-rules.ts` | Grouping and sorting deck cards, `checkDeck` legality, `manaBalance`, `deckText`, `parseQuickAdd`, `shuffle` |
| `apps/web/src/components/Switcher.tsx`, `DeckDialogs.tsx` | The collection and deck switcher; Tags, Deck format and Edit as text dialogs |
| `apps/web/src/narrow.ts` | `useNarrow`, `usePhone` |
| `apps/web/src/actions.tsx` | The `ACTIONS` map: every command with label, short label, icon, key; shortcut list; workspace list |
| `apps/web/src/menus.ts` | `MENUS` (File, Edit, View, Help menus as action names), `MODE_TABS`, `ACCOUNT_MENU`, `APP_MENU`, `DESKTOP_ONLY` |
| `apps/web/src/dock.ts` | Panel registry, layout model, presets, move and remove operations |
| `apps/web/src/prefs.ts` | Preference defaults (currency, collectionSort, collectionLayout), merge, save to server, theme |
| `apps/web/src/icons.tsx` | `RI` inline SVG icon table (trade, stats, binder, edit, wish, copy, owned, usd, eur added) |
| `apps/web/src/components/` | MenuBar (TitleBar with the menus, ModeTabs, DropDown), Dock, StatusBar (PRICES toggle), Dialog, Shell (desktop and phone, Scan tab), About, CardScanner (camera with focus and torch, scanning loop and lock-on, last card strip, scanned list, edit and Add to dialogs) |
| `apps/web/src/panels/Panels.tsx` | Filters, Collections (values, Wishlist badge), Decks, Card (prices, etched, wanted), Deck list, Import review panels |
| `apps/web/src/about/` | About guide pages `01-overview.md` to `24-release-notes.md` (09 Prices and statistics and 10 Wishlists and trading added in 0.3.0, 11 Proxies and the card maker in 0.9.0, Android app in 0.5.0, 17 Administration in 0.12.0) |
| `apps/web/src/static.test.ts` | Static checks: guide order and links, release note version, every label in the guide, versions equal, no em dashes |
| `apps/web/public/login.html` | Self-contained sign-in page |
| `apps/web/vite.config.ts` | Vite config, including the plugin that serves and bundles the OCR files under `/ocr` |
| `tests/e2e/` | Playwright suites (`release090.spec.ts` for 0.9.0 and the 0.10.0 foil switch, `app.spec.ts`, `collections.spec.ts`, `insights.spec.ts`, `scanner.spec.ts`, `android.spec.ts` with a stand-in for the native plugin and the built files served as Capacitor does; the browser runs with a fake camera), fixtures, sample-data server (`serve.mjs`, with sample prices and a flavor name) |
| `docker-compose.yml`, `.env.example`, `Dockerfile` | Dockhand-ready deployment (unchanged in 0.3.0) |


See [instruction hygiene](INSTRUCTION-HYGIENE.md) for the advisory audit and worker/coordinator responsibilities.

Historical feature decisions and validation evidence remain in [historical handoff](HANDOFF.md). Verify facts against current code, tests and GitHub before using them.
