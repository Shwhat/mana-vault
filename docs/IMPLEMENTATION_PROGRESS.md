# ManaWorks Vault rebranding — historical evidence

> Historical snapshot of the branding work for version 0.61.0. Statuses, tool availability, approvals, next actions and pinned guidance describe that work at the time, not current Vault state or instructions. Do not resume or block unrelated work from this record. Current branding clearance must be verified separately; no clearance is inferred. The pinned revision documents provenance only.

The internal implementation is based on `5d883e8` from `origin/main` and implemented in `32db795805726561028eb1417fc0021e42b40abb` with a follow-up PWA upgrade fix on `brand/manaworks-vault`. The original feature worktree and its untracked files were kept in place.

Canonical source: [Shwhat/Agents at 23fa66b20d3cc20b1913d4e87d0d120148db4017](https://github.com/Shwhat/Agents/tree/23fa66b20d3cc20b1913d4e87d0d120148db4017/specifications/ManaWorks), brand revision 1.0. Skills loaded at this revision: manaworks-branding, autonomous-development, software-audit, github-readme-maintenance, screenshot-management, release-management, technical-documentation, application-style-guide.

| ID | Acceptance | Status | Implementation and evidence |
| --- | --- | --- | --- |
| MW-01 | Pinned instructions, tokens and Arcane Core artwork | VERIFIED | All nine vendored token/SVG paths matched the pinned files by SHA-256. [Provenance and regeneration](../assets/brand/README.md). |
| MW-02 | Brand across web, PWA, Android, authentication, navigation, dashboards, loading, themes, settings, administration, About, messages and exports | VERIFIED | Shared brand config and unchanged SVG geometry. Playwright verifies unauthenticated titles and CSS, keyboard focus, manifest identity and icons, signed-in shell, About link, mobile layout and normal-text contrast in both auth themes. Actual light/dark screenshots in the README. Debug APK compiled and passed signature verification. APK metadata shows `ManaWorks Vault`, `com.shwhat.manavault`, version 0.61.0 and version code 6100. |
| MW-03 | Forge symbol picker | NOT APPLICABLE | Forge-only scope. |
| MW-04 | Forge geometry and print validation | NOT APPLICABLE | Forge-only scope. |
| MW-05 | Existing installations, data, APIs, technical identifiers and Playmat | VERIFIED | Same-volume Docker upgrade and rollback preserved account session, collection, deck, preferences and built-in guide ID. An existing Chromium service worker upgraded the manifest and icons and retained install ID `/`. Actual Playmat browser, reconnect and private-hand regressions passed. |
| MW-06 | README, Wiki, Pages, release notes and screenshots | BLOCKED | README, Pages source, integrated guide, generated Wiki and Unreleased notes prepared. Rebuilt Wiki in a local clone and previewed Pages at 1440 px and 390 px with keyboard focus and working image links. Replaced nine stale desktop captures and added two authentication views. Three native Android captures are registered for replacement and withdrawn from current embeds. No attached Android device or emulator acceleration is available in the verification environment. |
| MW-07 | Gate public publication and technical renames | VERIFIED | Upstream is public. Keep the implementation internal pending documented naming clearance and separate publication authorization. A merge to main can publish the container, Wiki, Pages and debug APK. |
| MW-08 | Tests, final audit, commit, push, PR and authorized merge | BLOCKED | Local commits, final branding audit, standard tests and live engine checks complete. Public branch and PR are subject to MW-07. GitHub CLI also lacks an authenticated session. |

## Verification evidence

- `npm run build`, `npm run typecheck`, `npm test` and `git diff --check`. All 540 applicable tests in the standard non-browser suite passed and four environment-gated server tests were skipped.
- `node --test scripts/screenshot-checklist.test.mjs` passed all four tests. `node scripts/screenshot-checklist.mjs --check` reports 11 current screenshots and 43 outstanding, including 40 existing backlog items and three native Android recaptures.
- The local container build passed and served a healthy endpoint, branded sign-in and public palette. A separate smoke test used the same disposable SQLite volume for the original build, rebrand and rollback.
- Android `cap sync` and `assembleDebug` passed. All 26 Android launcher and splash PNG dimensions match the originals. Android XML parsed and PWA icons match their manifest sizes. Android Debug APK SHA-256 is `C4418AC2660E6331EDA624E16F2BDA2AF6AF27E8C6F37470A52DC8D2864BF966`.
- The first browser run was invalidated when rebuilding the shared output directory replaced an asset hash the running local server had indexed. The full stable-build rerun passed 146 tests, with five engine-dependent cases skipped. All five passed separately against the pinned Playmat engine. The final three focused branding cases passed after the service-worker change.

- The official Playmat image declared the exact configured revision `7bd086f7a390846cad7b397b762d8b5c84da332e` and was tested by immutable image digest `sha256:31db15ac88c47bca2837301592b882702238555d81136ad932b18fac1990439a` on a private Docker network with no published engine ports. Its focused server suite passed 20 tests and skipped the separate untrusted-peer probe. The five live browser tests passed.
- Chromium with an installed v3 worker and its existing session switched to v4 on the same server origin and Docker volume. The browser loaded the new manifest and icon offline. The regression polls for worker control and the populated cache before reading assets.

## Compatibility audit

The repository and package names, Docker references, Compose service/network/volume names, database and persistent file paths, backup format/MIME/filenames, `MANAVAULT_*` settings, API routes, auth cookies and headers, native application and Capacitor plugin identifiers, APK asset naming, storage keys, card-picture markers, Playmat identity shape and integration headers, and PWA install ID are preserved. The PWA service-worker cache generation advanced from v3 to v4 so installed clients can refresh the icons.

The literal legacy display name is retained in the canonical token and generated old-guide alias, picture marker contents, an outbound user-agent, regression fixtures, and references to the actual *Mana Vault* trading card. The built-in Wiki guide projects default legacy text under the new brand without modifying its stored row or links. Existing user-entered content and previously rendered or exported art retain their original text.

## Status at the recorded snapshot

Four of six applicable requirements are verified. MW-06 and MW-08 are blocked on the remaining device captures and publication gate, respectively. At that snapshot, the outstanding captures were native search, scanner camera and scan results on an Android device; public delivery was subject to the recorded branding clearance and authorization. Verify the current state independently.
