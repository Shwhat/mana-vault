# API request efficiency audit

Version: 0.61.2. Date: 2026-12-05. Baseline: main commit `d0324ae`.

## Reported symptom and root causes

The supplied container-log observation was at least six identical `GET /api/admin/accounts` calls in one second. The production browser regression reproduced seven calls after opening Accounts and performing six rapid, unrelated theme state changes.

`AccountsTab.load` depended on the entire `useApp()` store object. Every parent store update creates a new object, recreating `load` and rerunning `useEffect(load, [load])`. Account responses alone update local component state, not the parent store; this is a state-driven refetch loop, not a server logging problem. Startup data, preference changes and progress updates could all trigger it. The correction depends only on the stable error handler and the visible Accounts page lifecycle.

Notes history had the same whole-store dependency. The open page's save callback depended on the store, so unrelated store updates changed its identity, ran the load effect's cleanup/save, and reopened the page. Failed or unanswered-conflict saves also restored pending text and immediately called `flush()` again, creating an unbounded write loop. Dependencies are now stable, and only successful saves continue a pending batch.

The price-source action wrote preferences directly and then called the debounced saver, including when unchanged. Play's event effect depended on its cursor/stream/game state and restarted with an immediate poll after events arrived, bypassing its 600 ms timer. Deck selection explicitly opened the deck in addition to the selection effect. Add-card fetched printings before opening a chooser that fetched them again. Each cause is corrected at its producer.

## Measured before and after

These are deterministic local test measurements, not production traffic estimates.

| Scenario | Before | After | Evidence |
| --- | ---: | ---: | --- |
| Open Accounts, six rapid theme updates, then observe for two seconds | 7 GETs | 1 GET | Browser request listener |
| Save unchanged Main price source, observe for one second | 2 PUTs | 0 PUTs | Browser request listener |
| Hide admin browser and advance virtual time by 120 seconds | 11 status/picture/Inbox GETs | 0 new polls | Playwright clock installed before navigation |
| Six simultaneous identical account reads | One transport per caller by baseline source | 1 transport | Unit transport spy |
| Add a card with multiple printings | 2 GETs by baseline call trace | 1 GET | Browser request listener |
| Six unrelated state updates with Notes open | Load effect restarts by baseline dependency trace | 0 page GETs | Browser request listener |
| Failed Notes save, observe for two seconds | Unbounded recursive retry by baseline control flow | 1 PUT | Controlled 503 browser regression |

The first three baseline regression tests failed on the original build with counts 7, 2 and 11, then passed with 1, 0 and 0. Account creation still performs a fresh read; short unmodified page revisits reuse the account cache. Resuming the hidden-page test produces foreground refreshes. Already-started requests may finish after hiding, and intentional pending writes can still flush; the zero threshold is for newly scheduled background polling.

Reproduce in Windows PowerShell:

```powershell
npm run test -w @mana-vault/web -- src/api-efficiency.test.ts src/android/android.test.ts
npm run build
$env:PW_CHANNEL = "chrome"
npx playwright test api-efficiency.spec.ts
```

## Application-wide inventory and corrections

| Area | Request producers inspected | Result |
| --- | --- | --- |
| Bootstrap, Home and shared store | `/api/me`, preferences, config, collections/decks, catalog, picture progress, shares/trades; mount effects and preference normalization | Concurrent ordinary JSON reads coalesce; unchanged preferences do not update state or save. Necessary startup data remains available. Admin setup overview remains admin-only, not an accounts prefetch. |
| Administration | Accounts, overview, invites, catalog, languages estimate, MTGJSON, pictures, folders, storage, devices, server and activity | Accounts only while its page is visible; 15-second response reuse, minute refresh and immediate post-mutation reload. Catalog uses the store's single poll owner. Pictures replaces the global picture poll while mounted and supplies status-bar progress. Other pages remain mount/action-driven. |
| Search, filters, suggestions and card details | Debounced card searches, server match, pagination observers, owned-count refresh, printings, prices/history, rulings, catalogs and symbols | Preserve debounce, cancellation and generation guards. Coalesce identical non-cancellable reads. Serialize search reload batches with one queued refresh. Pass fetched printings to the chooser instead of fetching twice. Existing symbology/symbol/font reuse remains. |
| Collections, Physical Library, decks and statistics | Selection/tab effects, stats/ownership/tokens, mutation refreshes, Library event/visibility listeners | Preserve explicit mutation and live refreshes. Private Library always uses fresh authorized transport, never shared response caching or offline fallback. Play deck selection has one open trigger. |
| Trade and Inbox | Initial trade lists, trade searches, shares timer, wishlist matches, user/binder pickers, live events | Shared reads coalesce; Inbox polls only in the foreground with cleanup. User lists and binders remain demand-driven. Concurrent Trade-view/store reads can share one transport. |
| Purchases, receipts and scanner | Summary/chart/entry effects, purchase events, active opening, receipt uploads, scanner matching and settings | Event reads can coalesce. Uploads invalidate shared data. Scanner actions remain intentional requests; 30-second display-only timers do not call APIs and retain cleanup. |
| Proxies, card maker, sets and art | Print-list load/save, maker lists/details, symbol/set searches, art uploads and file reads | Preserve existing 400 ms print debounce and editor guards. Concurrent JSON list reads coalesce; file uploads invalidate caches. Binary artwork/downloads retain their existing browser/server handling, not JSON caching. |
| Notes and Wiki | Shared tree loader, scoped-note creation, open page, save, versions, search, live and online listeners | Stable effect dependencies prevent reopen/refetch on unrelated state. Failed/conflicted saves retain text without an automatic loop. Existing tree-loader single flight and listener cleanup are retained. |
| Play | Manual tables/library, engine discovery/recovery/events, cursor changes, action refreshes | Foreground-only polling. Engine uses current cursor/stream refs rather than restarting on each event. Resumption requests resynchronization. Remove unused status preflight and duplicate selected-deck open. Manual and engine error/recovery/privacy behavior stays intact. |
| Android WebView and native workers | Foreground sync/retry/online listeners, device settings, native offer/shared listeners; WorkManager Inbox and queued sync | Foreground sync has a stop function, hidden-page pause and visible refresh. Late native registrations are removed after cleanup. Unchanged device preferences do not write storage. Unique native background workers, connection constraints and opt-in notifications remain enabled as intended. |
| Server and outgoing dependencies | Catalog updater, MTGJSON runner, backups, SSE heartbeat, Play session/socket timers, Scryfall search queue/cache, picture download queue and export/receipt timeouts | Existing catalog/MTGJSON single-run guards, Scryfall pacing/cache/in-flight waiter handling, bounded retries and server cleanup remain. These are scheduled jobs or transport maintenance, not browser request loops; they must not pause with browser visibility. Server access guards and request logging are unchanged. |

## Steady-state polling budget

Intervals are delays after completion, not guarantees of exact wall-clock frequency. Mounts, explicit actions, foreground return and live invalidation can legitimately add reads.

| Automatic foreground work | Before | After |
| --- | --- | --- |
| Global catalog, idle / importing | 60 s / 2 s | Same; one owner |
| Administration catalog | Additional 4 s timer | Shared owner at 4 s idle / 2 s importing |
| Global picture progress | 15 s | 15 s except while Pictures owns progress |
| Pictures page | 3 s plus global 15 s | 3 s only, status bar updated from same data |
| Accounts page | Every store render | 60 s, only while mounted and visible |
| Inbox | 60 s including hidden pages | 60 s in foreground |
| MTGJSON while running | 4 s including hidden pages | 4 s in foreground |
| Android foreground sync | 60 s including hidden WebView | 60 s in foreground, independent native background delivery retained |
| Manual table | 1.2 s including hidden pages | 1.2 s in foreground |
| Engine events | 600 ms, but event state could restart immediately | At least 600 ms after success; failures back off to 10 s; foreground only |

## Cache, freshness and authorization boundaries

- Only page-local JSON data is shared. Completed caches are opt-in: accounts 15 seconds; config and symbology 30 seconds. Other completed reads are removed. Completed reference entries are bounded to 100 and expired entries are pruned.
- Keys include URL, normalized request options/headers and Android server/device session. Each caller receives its own cloned JSON value. No credentials or cache data are persisted by this new layer.
- Cancellable searches, `cache: "no-store"` and private Physical Library bypass shared caching. Errors are never retained. Browser cookies, Android bearer transport, request safety/client/undo headers and server authorization are preserved.
- Mutations and uploads clear reads before and after completion, even on failure. SSE changes, Android sync, sign-out and foreground return clear reads. An older in-flight response cannot repopulate an invalidated cache.
- Accounts never load during ordinary app work or on another admin page. External account/count changes appear on the visible minute refresh, on return to foreground, or on an uncached reopen. Local account changes reload immediately.
- Hidden pages close SSE and reconnect on return; reconnect refreshes potentially changed resources. Native Android workers and server jobs are not stopped. UI may retain its last state while hidden.
- Preference writes are serialized, debounced, and compared against the last loaded/saved snapshot. Selecting an unchanged value or reverting a quick batch to its saved value does not write. Explicit price changes await the one save before refreshing prices. Failed writes remain pending and are reported, not automatically retried indefinitely.

## Verification and delivery

Focused tests cover request counts, cache expiration and concurrent capacity, failed reads, mutation invalidation, stale in-flight completion, response isolation, Android session isolation, authorization failures, independent cancellable/private transports, slow polling, hide/resume/cleanup, unchanged/rapid/serialized/failed preferences and awaited queued saves, printing reuse, Notes stability and failed-save frequency. A cursor-advancing engine regression enforces the polling delay and verifies hidden-page suspension and foreground resynchronization.

Full Chrome-channel `npm run test:all` passed with 447 server, 94 web, six shared-package, three guide and 153 browser tests. Four optional server and five real-engine browser tests skipped locally. All six request-efficiency browser regressions passed. Screenshot-generator tests/check and diff/version checks passed.

Real private-engine tests run in the repository's isolated-engine CI when that dependency is available; optional local skips are not proof of real-engine acceptance. Exact commit results and server/Android artifacts are recorded on the release PR. Production container traffic was not directly accessible in this session; no production deployment or observed live-server reduction is claimed.

Screenshot/shared UI guidance was read through authorized GitHub access at Agents revision `6f35e15d49b3dc366c3ed89a469915efd22ca2d5`. Existing screen layout and assets are unchanged; the screenshot manifest records an internal-only release review.
