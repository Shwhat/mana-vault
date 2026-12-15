<p align="center">
  <img src="docs/assets/banner.svg" alt="ManaWorks Vault - Collect. Create. Organize. Build." width="100%">
</p>

<h1 align="center">ManaWorks Vault</h1>
<p align="center"><strong>A self-hosted Magic: The Gathering management platform.</strong></p>

<p align="center"><a href="https://shwhat.github.io/mana-vault/"><strong>Official project website</strong></a></p>

<p align="center">
  <a href="https://github.com/Shwhat/mana-vault/actions/workflows/pages/pages-build-deployment"><img alt="GitHub Pages deployment status" src="https://github.com/Shwhat/mana-vault/actions/workflows/pages/pages-build-deployment/badge.svg?branch=main"></a>
  <a href="https://github.com/Shwhat/mana-vault/releases"><img alt="GitHub releases" src="https://img.shields.io/badge/Android-APK-3DDC84?logo=android&amp;logoColor=white"></a>
  <a href="https://github.com/Shwhat/mana-vault/pkgs/container/mana-vault"><img alt="Docker container" src="https://img.shields.io/badge/Docker-amd64%20%7C%20arm64-2496ED?logo=docker&amp;logoColor=white"></a>
  <a href="https://github.com/Shwhat/mana-vault/wiki"><img alt="ManaWorks Vault Wiki and User Guide" src="https://img.shields.io/badge/Documentation-Wiki-2867C7?logo=gitbook&amp;logoColor=white"></a>
  <a href="https://github.com/Shwhat/mana-vault/stargazers"><img alt="GitHub stars" src="https://img.shields.io/github/stars/Shwhat/mana-vault?style=flat&amp;logo=github"></a>
</p>

<p align="center">
  <a href="#quick-start">Quick start</a> ·
  <a href="#features">Features</a> ·
  <a href="#physical-library">Physical Library</a> ·
  <a href="#play-workspace">Play</a> ·
  <a href="#screenshots">Screenshots</a> ·
  <a href="#android-app">Android</a> ·
  <a href="https://github.com/Shwhat/mana-vault/wiki"><strong>Wiki / User Guide</strong></a> ·
  <a href="https://github.com/Shwhat/mana-vault/wiki/release-notes">Release notes</a> ·
  <a href="https://github.com/Shwhat/mana-vault/issues">Report an issue</a>
</p>

## What is ManaWorks Vault?

Vault is the collection workspace in [ManaWorks](https://github.com/Shwhat/ManaWorks). It runs as a standalone application.

ManaWorks Vault brings your Magic collection, physical card organization, deck building, playtesting, private Commander tables, trades, purchases, card creation and proxy printing into one application that runs on your own server. Manage your cards from a desktop browser, a mobile browser or the Android app without relying on a third-party collection-hosting account.

The server maintains a local card catalog, collection and deck data in SQLite, with card information from Scryfall and MTGJSON. Your library lives on infrastructure you control.

<img src="docs/assets/feature-overview.svg" alt="Collect, organize your Physical Library, search, build decks, play, scan, trade, track prices, create cards, print proxies, take notes and self-host" width="100%">

## Recent updates

**Highlights through v0.62.0 (December 14, 2026)**

- **Sealed inventory and search (0.62.0):** track unopened products, link purchase lines, confirm pulls and fixed contents, and set personal printing visibility. Search the built-in guide and create Wiki pages on local-network HTTP.
- **Request efficiency (0.61.2):** on-demand administrative accounts, shared concurrent reads, change-only preference saves and foreground-only polling. [Audit and before/after measurements](docs/API-REQUEST-EFFICIENCY-AUDIT.md).
- **Engine recovery (0.61.0):** disabled controls during outages and pending actions, fresh authorized state after reconnect, session takeover handling and private restart interruption notices. Manual multiplayer state and privacy have disk-backed restart test coverage.
- **Manual tabletop controls (0.58.0-0.60.0):** private library ordering, copyable invitations, public card pictures and zone browsing, player-board focus, public card filtering, Untap all and token removal.
- **Physical Library (0.57.0-0.57.4):** Decimal, CCNC and Hybrid filing; actual locations, editable taxonomy, standard Grid/Binder/List layouts and configurable role bubbles.
- **Optional Engine AI (0.53.0-0.57.3):** resume retained sessions, see engine-provided zones and totals, and use supported engine choices. Isolated tests cover targeted spells, mana payment and a creature attack with combat resolution; broader interactions and production deployment remain unverified.
- **Play workspace (0.30.0 and later):** offline manual solo, private two- or four-player Commander tables, invited spectators, tabletop controls and manual history with player-reported outcomes and timings.
- **Trades and Home (0.25.0):** browse other accounts' trade binders, select source and destination collections, and see recent decks, collections and trade activity.

See the [complete release notes](https://github.com/Shwhat/mana-vault/wiki/release-notes) or their [source in the repository](apps/web/src/about/27-release-notes.md). Android APKs are listed on [GitHub Releases](https://github.com/Shwhat/mana-vault/releases); a debug or preview pre-release is not a stable release. Application publication is explicitly authorized, not triggered by ordinary merges.

## Features

| Feature | What you can do |
| --- | --- |
| **Collection management** | Organize binders, sealed products and wishlists; track exact printings, finishes, conditions, languages, proxies and set completion. |
| **Physical Library** | Browse owned collections in shared Grid/Binder/List card views with Decimal, CCNC or Hybrid filing suggestions, movable role bubbles, custom taxonomy order/codes and optional actual locations with owner-controlled sharing. Android Library requests require a connection. |
| **Advanced card search** | Use supported Scryfall-style syntax locally or Scryfall online search, plus personal printing visibility, art and Oracle tags, pricing, card text and ownership filters. Browse grid, binder or list layouts. |
| **Deck builder** | Build decks, link owned copies, identify missing cards, check format rules, view statistics and playtest opening hands. |
| **Play workspace** | Test saved decks offline solo, host private manual Commander games for two or four players, invite spectators, review manual game history, or use optional Playmat Engine AI. |
| **Card scanning** | Use your desktop or phone camera to recognize cards, select printings and add them to a collection or deck. |
| **Trading** | Browse other accounts' trade binders, select source and destination collections, compare offers, make counteroffers and complete trades. |
| **Purchase and price tracking** | Record singles, sealed products, sales, receipts and pack openings; preview known fixed sealed contents, compare store and buylist prices, and track historical values. |
| **Proxy printing** | Prepare customizable print sheets, print double-sided cards and export PDF or MakePlayingCards assets. |
| **Custom card creator** | Create cards and sets using built-in frames, uploaded artwork, custom symbols and PNG export. |
| **Notes and wiki** | Write linked notes for decks and collections, organize a personal wiki and import or export Markdown pages. |
| **Mobile and offline** | Use the Android app for offline card search, scanning, collection and deck edits, and notes. Supported changes sync when connected; Physical Library and sealed inventory require a server connection. |
| **Server administration** | Manage accounts, invitations, storage, device sessions, scheduled data updates and whole-server backups. |

### Built for collectors who self-host

- Single Docker container for the core application, published for `amd64` and `arm64`; Engine AI uses an optional separate service.
- Local SQLite database and configurable card-image storage.
- Multiple accounts, shareable collections and decks, and per-account preferences.
- Concurrent JSON reads are shared within a page; preferences save only when changed. Polling and live streams pause in hidden browser tabs/WebViews and refresh on return, without stopping server jobs or Android's native background delivery.
- Desktop workspace with dockable panels, keyboard shortcuts and light/dark themes.
- Expandable desktop Card panel sections include versions, format legality, rulings, store prices, price history and products containing the card. Browse a version without changing the selected collection or deck card.
- Browser history and bookmarks for main views, individual collections, decks, Wiki pages, purchase entries, trades, card pages and About guide pages. Bookmarks do not include filters, sub-tabs, dialogs or live game state.
- Home dashboard with recent collections and decks, trade activity, scans and Inbox offers.
- Import and export support for ManaWorks Vault, Moxfield, ManaBox, Archidekt, Deckbox, TCGplayer and plain text, with supported formats depending on the data type.

## Physical Library

Organize physical inventory without replacing your collections or changing saved decks.

| Filing method | Purpose |
| --- | --- |
| **Decimal** | Functional role and category dividers, with automatic or manual home role selection. |
| **CCNC** | Color, creature/noncreature and mana-value filing suggestions, with rare-tier, staple and land handling. |
| **Hybrid** | Decimal roles alongside CCNC filing suggestions; the default method. |

- Search accessible owned inventory by card, rules text, set or recorded location. Wishlists are excluded and proxies are marked.
- Browse standard card pictures in Grid, nine-pocket Binder pages or List rows. Move or hide role bubbles in picture views through **View > Card layout...**.
- Edit role suggestions and customize category and role display order independently of physical filing codes. Code changes are previewed and validated, with stable role identities retained.
- Optionally record quantities at actual physical locations separately from suggested filing addresses. Changing classifications never silently moves recorded locations.
- Collection owners control sharing of private classifications, taxonomy and locations with collaborators. Owned Library data is included in backups.

Physical Library reads and edits on Android require a connection and completed inventory sync; private Library data is not cached offline. See the [Physical Library guide](https://github.com/Shwhat/mana-vault/wiki/collections#physical-library).

## Play workspace

Open Play from the navigation or a saved deck's Playtest tab. Playing a game does not change the saved deck or collection.

| Mode | Capabilities |
| --- | --- |
| **Manual solo** | Offline play in the current browser session with official or original custom cards, opening hands, mulligans, library search, shuffling, zone movement, tokens and counters. |
| **Manual multiplayer** | Private two- or four-player Commander tables, invitation codes, private hands and library searches, face-down cards, shared dice and coin flips, turn tracking and read-only invited spectators. |
| **Engine AI** | Optional Playmat integration with engine-approved card, ability and combat choices, mana payment, priority, supported target and other prompts, and engine-provided turn information, zones and player totals. |

Manual tables support drag-and-drop zone movement, placing selected library cards on top or bottom, battlefield attachments and token copies, life, poison, energy, commander damage and card counters. Multiplayer library searches are private and sorted rather than showing draw order. Multiplayer opening-hand mulligans include a free first mulligan. Manual game history includes player-reported outcomes, early closures, authorized deck snapshots and recorded timings when available.

In active multiplayer tables, players and spectators can see command-zone and battlefield pictures, expand public graveyards and exile, or focus one seat using **Player boards**. These browsing controls are read-only; hands, libraries and face-down identities remain private.

**Filter public cards** searches names in those public boards, with match counts and a clear button. Face-down cards match only their generic label. Manual solo and multiplayer also offer **Untap all** without advancing the turn and **Remove token** on your tokens and copies in any manual zone. Removal clears attachments to the token, has no undo, and never removes ordinary deck cards or changes saved inventory.

Engine controls stay disabled during outages, resynchronization and pending actions. **Retry connection** requests fresh state; **Return to Play setup** does not concede. Reconnects reject the native client's old-connection responses, and session takeover stops automatic recovery. After an application server restart, tracked engine games produce private interruption notices rather than false restored games or inferred outcomes. Restore tokens and private game state remain memory-only.

**Development status:** Manual tables are tabletop helpers, not rules-enforcement engines; players resolve Magic rules themselves. Engine AI requires a separately configured Playmat service and supports only prompts currently exposed by the native workspace. Isolated tests include an all-land game, targeted spell and mana-payment scenarios, a creature attack and combat resolution, and reconnect/retry scenarios, with native transport-outage coverage added in 0.61.0. Broader combat, prompt coverage, engine-process restart recovery and production deployment remain unverified. Engine sessions can resume after a reload only while the server process retains them; manual solo games are lost on reload. Active manual multiplayer state and privacy now have disk-backed application/database restart coverage.

See the [Play table guide](https://github.com/Shwhat/mana-vault/wiki/play-table) for controls and limitations.

## Screenshots

See the [live screenshot checklist](docs/SCREENSHOT-CHECKLIST.md) for views still needed on this front page.

Screenshots from the branded build with sample data. Select an image to open it at full resolution.

### Sign-in and registration

[![Desktop sign-in in light mode](docs/assets/screenshots/vault-sign-in.png)](docs/assets/screenshots/vault-sign-in.png)

<p><a href="docs/assets/screenshots/vault-mobile-registration.png"><img src="docs/assets/screenshots/vault-mobile-registration.png" alt="Mobile account registration in dark mode" width="240"></a></p>

### Advanced card search and filters

Search using local card syntax or the dockable Filters panel. Refine results by card type, set, color, legality, artist, artwork tags, role, power, toughness, finish, release year, ownership, price and mana value.

Personal search visibility controls printing languages, spoilers and universe categories across searches and printing choices, with a temporary session bypass. Existing collection and deck lists remain visible.

[![Advanced desktop card filters](docs/assets/screenshots/vault-advanced-filters.png)](docs/assets/screenshots/vault-advanced-filters.png)

### Collection management

Switch between a card grid, a nine-card binder and a list. Group, sort and filter cards, adjust their size and display prices or finish details.

[![Collection grid with controls and card details](docs/assets/screenshots/vault-collection-grid.png)](docs/assets/screenshots/vault-collection-grid.png)

[![Nine-pocket collection binder with sample cards](docs/assets/screenshots/vault-collection-binder.png)](docs/assets/screenshots/vault-collection-binder.png)

<details>
<summary>Card layout customization</summary>

Choose where prices, counts, printings and other card details appear.

[![Card layout editor with movable card details](docs/assets/screenshots/vault-card-layout.png)](docs/assets/screenshots/vault-card-layout.png)

</details>

### Deck builder

Build and organize decks with card stacks, format validation, advanced filters, ownership status and a dockable card information panel.

[![ManaWorks Vault deck builder with filters and sample cards](docs/assets/screenshots/vault-deck-builder.png)](docs/assets/screenshots/vault-deck-builder.png)

<details>
<summary>Preconstructed deck imports</summary>

Find a preconstructed deck and add its decklist.

[![Preconstructed deck picker with search and deck options](docs/assets/screenshots/vault-preconstructed-decks.png)](docs/assets/screenshots/vault-preconstructed-decks.png)

</details>

### Android app and live card scanning

Scan physical cards, review detected printings, adjust finish, condition and language, and add the batch to a collection or deck. The Android app supports offline card search and scanning, with synchronization when you reconnect.

### Custom card maker

Design cards with custom artwork, frames, mana costs, rules text and flavor text. Preview your work and add it to a print list or export it as a PNG.

[![ManaWorks Vault custom card editor showing a sample creature](docs/assets/screenshots/vault-card-maker.png)](docs/assets/screenshots/vault-card-maker.png)

### Custom sets

Organize your designs into sets with custom codes, collector numbers, rarity-specific symbols and live card previews.

[![Custom set editor showing the Quiet Woods sample set](docs/assets/screenshots/vault-custom-sets.png)](docs/assets/screenshots/vault-custom-sets.png)

### Integrated wiki and notes

Keep deck guides, collection notes and personal reference pages in a searchable wiki. Create and organize pages, including over local-network HTTP, import existing documents, capture web pages and use templates. Search the built-in About ManaWorks Vault guide from Help, including offline on Android.

[![Integrated ManaWorks Vault wiki showing searchable notes and the built-in user guide](docs/assets/screenshots/vault-integrated-wiki.png)](docs/assets/screenshots/vault-integrated-wiki.png)

## Quick start

### Docker Compose

**Requirements:** Docker Engine with the Compose plugin, storage for your database and selected card image sizes, and internet access for the initial card catalog download. The default host port is `3417`.

On your Docker host:

```bash
sudo mkdir -p /opt/mana-vault/data /opt/mana-vault/pictures
cd /opt/mana-vault
sudo curl -fsSLo docker-compose.yml https://raw.githubusercontent.com/Shwhat/mana-vault/main/docker-compose.yml
sudo curl -fsSLo .env.example https://raw.githubusercontent.com/Shwhat/mana-vault/main/.env.example
sudo cp .env.example .env
sudo nano .env
sudo chmod 600 .env
sudo chown -R 65532:65532 /opt/mana-vault/data /opt/mana-vault/pictures
sudo docker compose config -q
sudo docker compose pull
sudo docker compose up -d
```

Open `http://SERVER_IP:3417` in your browser. Create the first account (it becomes the administrator), then follow the setup wizard to download the card database and configure picture storage.

Check the running service:

```bash
sudo docker compose ps
sudo docker compose logs --tail=100
curl -I http://127.0.0.1:3417
```

A `302` redirect to `/login` indicates the service is responding. If image pulls require authentication, configure credentials for GitHub Container Registry.

### Dockhand

Create the data and picture folders with ownership `65532:65532` as shown above. Add a **Git stack** with these settings:

| Setting | Value |
| --- | --- |
| Repository | `https://github.com/Shwhat/mana-vault` |
| Branch | `main` |
| Compose path | `docker-compose.yml` |
| Container image | `ghcr.io/shwhat/mana-vault:latest` |
| Host port | `3417` (configurable) |

Set environment values from [`.env.example`](.env.example), deploy, and open the application. For internet access, use an HTTPS reverse proxy or tunnel; the Android app requires HTTPS. Configure sign-up and invitations in **Administration**.

### Configuration

| Environment variable | Default / purpose |
| --- | --- |
| `MANAVAULT_PORT` | `3417` - published host port |
| `MANAVAULT_DATA_DIR` | `/opt/mana-vault/data` |
| `MANAVAULT_PICTURES_HOST` | `/opt/mana-vault/pictures` |
| `MANAVAULT_SIGNUP` | Empty - managed in Administration (`open`, `invite`, `closed`) |
| `MANAVAULT_SECURE_COOKIE` | Empty (`auto`) - HTTPS-aware session cookies |
| `MANAVAULT_CARD_UPDATE_INTERVAL_HOURS` | Empty - managed in Administration |
| `TZ` | `America/Los_Angeles` |
| `MANAVAULT_PLAYMAT_URL` | Empty by default; optional private Playmat engine endpoint |
| `MANAVAULT_PLAYMAT_TIMEOUT_MS` | `15000` - engine request timeout |
| `MANAVAULT_PLAY_ENGINE_SUBNET` | `172.30.254.0/29` - private engine network |
| `MANAVAULT_PLAY_APP_IP` / `MANAVAULT_PLAY_ENGINE_IP` | `172.30.254.2` / `172.30.254.3` - private container addresses |

See the current [Wiki](https://github.com/Shwhat/mana-vault/wiki), [environment example](.env.example) and [Compose configuration](docker-compose.yml) for deployment settings. The [original technical reference](https://github.com/Shwhat/mana-vault/blob/4be2a97f0609f66beec7a928f69c5109c0ce16/README.md) contains earlier migration instructions.

### Optional Playmat Engine AI (experimental)

The default install does not enable the engine. To try Engine AI, use the bundled private Compose `play` profile. If updating an older install, obtain the current Compose file and merge new settings from `.env.example` into your existing `.env`, preserving data paths and credentials.

Set `MANAVAULT_PLAYMAT_URL=ws://play-engine:17172` in `.env` and run from your Compose directory:

```bash
sudo docker compose --profile play up -d --build
```

This builds the separately pinned Playmat service. Its network is internal; do not publish the engine port or configure an untrusted endpoint. Check for Docker or VPN subnet conflicts. Leave the URL empty and the profile disabled for core application or manual play only. Production engine deployment is not yet verified; see the [Play table guide](https://github.com/Shwhat/mana-vault/wiki/play-table#limits).

## Android app

Use ManaWorks Vault on Android 8.0 or newer with your own HTTPS-enabled server. Download the available APK from [GitHub Releases](https://github.com/Shwhat/mana-vault/releases). If only a debug pre-release is listed, it is a development build rather than a stable release.

The Android app supports offline collections, decks, card search, scanning and notes, with synchronization after reconnecting. It also supports receiving trade and sharing offers and importing shared files. Physical Library requires a connection and completed inventory sync; trades and other server-only operations also require connectivity. Android-specific Play table behavior has not been independently validated in production.

## Updates and backups

Back up your server data before updating. For a command-line installation:

```bash
cd /opt/mana-vault
sudo docker compose pull
sudo docker compose up -d
sudo docker compose logs --tail=100
```

For Dockhand, pull and redeploy the stack or configure automatic image updates. Preserve the data folder; do not delete it or run `docker compose down -v` as part of an update.

Use **Administration → Storage and backups** to schedule and restore server backups. Keep a separate copy of your backups and configuration off the Docker host. The standard scheduled server backup excludes downloadable card pictures. You can also export an account-level JSON backup from the app.

## Documentation

| Resource | Description |
| --- | --- |
| [ManaWorks Vault Wiki / User Guide](https://github.com/Shwhat/mana-vault/wiki) | Getting started, features, workflows and everyday use |
| [Release notes](https://github.com/Shwhat/mana-vault/wiki/release-notes) | Complete version-by-version changes and limitations |
| [Play table guide](https://github.com/Shwhat/mana-vault/wiki/play-table) | Manual modes, Engine AI controls and limitations |
| [Physical Library guide](https://github.com/Shwhat/mana-vault/wiki/collections#physical-library) | Filing classifications, locations and sharing |
| [Original technical reference](https://github.com/Shwhat/mana-vault/blob/4be2a97f0609f66beec7a928f69c5109c0ce16/README.md) | Archived v0.24.8 features, deployment, migration and Android builds |
| [Releases](https://github.com/Shwhat/mana-vault/releases) | Available Android APKs |
| [Issues](https://github.com/Shwhat/mana-vault/issues) | Bug reports and feature requests |
| [Screenshot checklist](docs/SCREENSHOT-CHECKLIST.md) | Live backlog of missing screenshots and new release reviews |
| [Development reference](docs/DEVELOPMENT.md) | Technical requirements, code map and release conventions |
| [Release operations](docs/RELEASE.md) | Explicit preview/stable releases, version preparation and dry runs |
| [Historical handoff](docs/HANDOFF.md) | Historical release evidence and decisions; not current instructions |
| [Tab implementation guide](docs/tab-implementation-guide.md) | Shared card design, controls, layout migrations and acceptance checklist for new tabs |

The full guide is also available inside the application under **Help → About ManaWorks Vault**.

## Development

Requires Node.js 22.5 or newer.

```bash
npm install
npm run dev:server    # API at 127.0.0.1:3000
npm run dev:web       # Web interface at localhost:5173
npm run update:cards  # Import the Scryfall catalog
```

Run focused checks for the assigned change. The following are standard development checks; required CI and full integration/release validation remain in [Development reference](docs/DEVELOPMENT.md):

```bash
npm run typecheck
npm test
npx playwright install chromium
npm run test:e2e
```

| Component | Technology |
| --- | --- |
| Web interface | React, TypeScript |
| Server | Fastify, Node.js |
| Database | SQLite |
| Android | Capacitor, Java |
| Deployment | Docker, GitHub Actions |
| Optional game engine | Playmat (separately configured service) |
| Card data | Scryfall, MTGJSON |

## Support and feedback

If ManaWorks Vault is useful to you, consider starring the repository. Report bugs or suggest improvements through [GitHub Issues](https://github.com/Shwhat/mana-vault/issues). Include the application version, steps to reproduce and relevant logs when reporting a problem; remove credentials and private data before posting.

## Acknowledgments

ManaWorks Vault uses card information from [Scryfall](https://scryfall.com/) and [MTGJSON](https://mtgjson.com/). Optional Engine AI integration uses [Playmat](https://github.com/arcanite24/playmat). Magic: The Gathering and associated names and artwork belong to their respective rights holders. ManaWorks Vault is an independent project and is not produced by or endorsed by Wizards of the Coast or Scryfall.
