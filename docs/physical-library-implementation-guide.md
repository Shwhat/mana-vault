# Physical Library implementation guide

## Desired result

Add a Library tab for browsing cards across all accessible collections, supporting
three selectable organization modes:

1. **Decimal:** browse and physically file cards by functional role.
2. **CCNC:** browse by color, creature/noncreature and mana value.
3. **Hybrid:** browse by decimal role and use CCNC for suggested physical filing.

The mode is a setting, not a destructive reorganization of collections. The user
also requested editable automatic role suggestions, automatic or manual selection
of a decimal home divider, an optional toggle for actual location tracking, and a
toggle for sharing Library data. Library settings must also allow the decimal
taxonomy's display order and filing codes to be customized independently.

## Decimal taxonomy

The decimal system groups cards by deck-building function. Store codes as strings
so leading zeroes remain intact. Each card can have multiple role tags; the
primary role identifies its suggested physical divider when using decimal
filing. The initial taxonomy is:

| Range | Category | Roles |
| --- | --- | --- |
| `000-099` | Generalities and staples | `010` Mana Rocks; `020` Universal Tutors; `030` Format Staples; `040` Multi-modal Utility |
| `100-199` | Resource generation (ramp) | `110` Land Ramp; `120` Mana Dorks; `130` Rituals and Fast Mana; `140` Treasure/Token Mana |
| `200-299` | Card advantage and selection | `210` Raw Draw; `220` Impulse Draw; `230` Cantrips/Scry/Surveil; `240` Wheels |
| `300-399` | Interaction and removal | `310` Spot Creature Removal; `320` Artifact/Enchantment Removal; `330` Board Wipes; `340` Counterspells |
| `400-499` | Protection and recursion | `410` Hexproof/Indestructible; `420` Blink/Phase Out; `430` Reanimation; `440` Regrowth/Graveyard to Hand |
| `500-599` | Threats and win conditions | `510` Combat Finishers; `520` Combo Pieces; `530` Burn/Drain; `540` Alt-Win Cards |
| `600-699` | Synergy and engine pieces | `610` Sacrifice Outlets/Payoffs; `620` Token Generators; `630` +1/+1 Counters; `640` Blink/ETB Enablers |
| `700-799` | Stax, taxes and disruption | `710` Rule-Setting/Lock Pieces; `720` Tax Effects; `730` Graveyard Hate; `740` Discard |
| `800-899` | Build-arounds and commanders | `810` Legendary Creatures; `820` Backgrounds/Partners; `830` Planeswalkers; `840` Tribal Lords |
| `900-999` | Lands and mana base | `910` Basic Lands; `920` Fetch/Dual Lands; `930` Utility Lands; `940` MDFCs |

For example, Rakdos Charm can have both `320` and `730`. Searching either role
should find it, while the primary tag says which decimal divider is its home.
Reclamation Sage illustrates `320` and `640`. These are examples of useful
human classifications, not guarantees that a text parser can identify them.

Use labeled physical dividers for hundreds and useful subcategories, such as
`330` Board Wipes. Inside a divider, alphabetical order makes retrieval easier;
alternatively, sub-sort by WUBRG color and mana value. More detailed string
codes such as `310.1` and `310.2` were suggested as possible color
subdivisions, not a required initial taxonomy. Keep unwanted draft bulk
separate, for example in set-sorted boxes.

## Decimal taxonomy settings

Provide a Library settings section to customize the initial taxonomy:

- Reorder categories and their roles for display without changing their decimal
  codes. Apply the saved order wherever the taxonomy is browsed or selected.
- Change decimal codes to customize physical filing order. For example, changing
  a role's code changes its suggested decimal divider, while the role and its
  assigned cards remain the same. Support category and role code changes,
  including swapping codes, with a preview and confirmation of affected codes.
- Keep display order and code order distinct: reordering the screen must not
  renumber dividers, and changing a code must not silently reorder the display.
  Offer a way to restore the initial ordering and codes, with a preview and
  confirmation before changing codes.
- Validate the complete change before saving. Reject duplicate or malformed
  codes and inconsistent category/role relationships; preserve leading zeroes.
  Apply related changes atomically so swaps cannot temporarily collide or leave
  partially updated data.
- Use stable taxonomy identities rather than mutable codes for saved role tags,
  manual primary selections and automatic suggestion mappings. Update displayed
  codes and recommendations after renumbering without losing classifications.
  Show when a physical divider may need relabeling or cards need moving; do not
  silently change recorded actual locations or claim cards were physically moved.
- Persist customization across reloads, devices and backup/restore. Respect
  collection-owner sharing controls and define how conflicting personal and
  shared taxonomy customizations are resolved before implementing shared edits.

## CCNC filing

CCNC means **Color, Creature, Non-Creature, Casting Cost**. It is designed for
quick hand-sorting and browsing rather than strict alphabetical or expansion-set
ordering. Its suggested address format is `[TIER]-[COLOR]-[TYPE]-[MV]`:

| Part | Values |
| --- | --- |
| Tier | `R`: rare, mythic or user-marked staple in a binder; `B`: bulk common or uncommon in a drawer or box |
| Color | `W` white, `U` blue, `B` black, `R` red, `G` green, `M` multicolor, `C` colorless, `L` land |
| Type | `C` creature, `N` noncreature |
| Mana value | Bulk nonlands: `0-1`, `2`, `3`, `4`, `5`, `6+`; omitted for rare-tier cards and lands |

Land takes precedence over color; a land creature still uses type `C`. For
nonlands, use the card's colors, not its color identity: multiple colors use
`M`, one color uses its letter, and a known empty color list uses `C`.
Mana values at least six use `6+`. The original sample algorithm separated
zero and one, but both written workflows grouped them together; use `0-1`.
Unknown metadata must not be silently treated as colorless or zero. Noninteger
mana values and multiface type lines do not receive automatic CCNC suggestions;
record their actual location manually instead.

Examples of **suggestions**, not verified actual locations:

- `R-U-N`: blue rare noncreature binder, e.g. Cyclonic Rift.
- `B-G-C-3`: green bulk creatures at mana value three, e.g. Reclamation Sage.
- `B-B-N-2`: black bulk noncreatures at mana value two, e.g. Go for the Throat.
- `R-M-N`: multicolor rare noncreature binder, e.g. Assassin's Trophy.

The physical setup can use binders or color-divided boxes for rare cards,
mythics and selected uncommon staples. Separate by color and then creature vs.
noncreature, without requiring alphabetical or mana-value order. Bulk can go
into drawers or boxes with CCNC dividers. A separate trade binder, deck boxes
and cube boxes are useful optional storage places, not automatic CCNC buckets.

## Hybrid and deck-building workflow

Hybrid mode uses decimal roles for functional search and CCNC for suggested
filing. A brewer can choose a commander or theme, inspect rare binders for
build-arounds, then find bulk cards by role, color identity and curve, and
browse nearby cards for ideas. Color identity is a deck-building filter and
must remain distinct from the card colors used for CCNC.

For example, find a green card tagged `320`, then consult its suggested
`B-G-C-3` drawer. A recommendation is not an actual location: a card could
instead be in a deck box, and linking it to a deck does not prove it was moved.
Actual locations may be recorded separately when the user enables tracking.

## Classification and data-model guidance

- Separate canonical card information and role taxonomy from physical copies,
  user edits and locations. Canonical metadata includes Oracle identity, name,
  mana cost and value, colors, type line and Oracle text.
- Model roles as a many-to-many relationship, with a way to distinguish
  automatic suggestions from saved user classifications and to represent an
  intentionally empty manual set. Support one effective decimal home and
  optional recorded locations with quantities. Do not copy the original
  illustrative schema literally: this repository already has card and
  collection tables, and copy-level identity, access and backups matter.
- Candidate Oracle text rules include artifact destruction for `320`, card draw
  for `210`, and nonland mana production as a possible ramp signal. Such
  patterns are incomplete and context-sensitive: show them as suggestions,
  permit corrections, and avoid treating absent matches as proof of no role.
  Community functional tags could be mapped later, subject to source licensing,
  availability and an explicit integration decision.
- Record a card's rarity-based CCNC tier as a suggestion; an explicitly marked
  staple may also use rare-tier filing. Do not assume where the physical copy
  is stored.

## Catalog behavior

- Show individual inventory rows with their source collection, printing, finish,
  condition, language and quantity. Include accessible shared collections.
  Exclude wishlists from physical inventory; distinguish proxies.
- Provide text, collection, role, color, color identity, type and mana-value filters as
  appropriate to the active mode. Role filtering should match any assigned tag,
  not just the primary role. Display unclassified cards instead of hiding them.
- Show the decimal role labels and recommended filing code, with clear labels
  for automatic suggestions, manual overrides and actual recorded locations.
- Use the 40 named decimal roles and ten top-level categories above as a
  starting taxonomy. Rules-text matching is heuristic: do not imply that
  suggestions are complete or verified. Allow a user to add or remove any role,
  including all suggested roles, and restore automatic suggestions.
- In automatic primary mode, derive a deterministic home from the effective
  roles and show when none exists. In manual mode, allow an assigned role to be
  selected as the home divider. If the role is removed, explicitly prompt or
  clear the invalid home; never leave an invisible stale selection.
- CCNC: use card colors, not color identity, for the physical color bucket;
  categorize lands separately; use rarity for the initial rare/bulk suggestion.
  Treat marked staples as rare-tier only after a user explicitly marks them.
  Do not invent a bucket when required metadata is unknown. Test multicolor,
  colorless, land creatures, multiface cards, unknown metadata and noninteger
  mana values.

## Actual locations and sharing

- When tracking is off, show only recommendations and retain any previously
  saved locations. When on, allow one inventory row's quantity to be allocated
  among named physical places, such as a CCNC drawer, binder, decimal divider,
  or deck box. Show unallocated copies separately.
- Store explicit locations and quantities; do not claim a recommendation is a
  recorded fact. Total allocations must not exceed the inventory row quantity.
  Handle concurrent edits and decreases, sales, moves, printing changes,
  deletes, imports and restores without silently inventing or losing locations.
  Prompt for reconciliation or report conflicts when a mutation cannot preserve
  the allocation unambiguously.
- Sharing is optional and controlled by the collection owner. Default private
  to avoid accidental disclosure, and make the sharing scope and recipients
  visible before enabling it. Check collection access server-side for every
  read and write and stop exposing shared data immediately when access is
  revoked. Define and document how private and shared edits interact.
- Decide and document how shared data behaves on collection transfer, copy,
  deletion and restore. Backups must preserve the owner's own data without
  exposing private data belonging to other accounts.

## Repository integration

- `apps/web/src/menus.ts`, `actions.tsx`, `types.ts` and
  `components/Shell.tsx` define the existing desktop and phone navigation.
  Include the new tab on both layouts and keep existing shortcuts unchanged.
- `apps/server/src/library.ts` provides `/api/library/cards`, currently covering
  collections accessible to the user and excluding wishlists by default.
  Its `entryColumns()` does not currently return Oracle text, although decimal
  suggestions need it; add only the data needed by the Library.
- Inventory is keyed by collection, printing, finish, condition, language and
  proxy status in `collection_cards`. Preserve that distinction for allocation
  and reconcile with all existing inventory mutation paths, not only the
  Collection screen.
- `apps/server/src/backup.ts` remaps collection IDs on restore. Include new
  persistent data in backup and restore, remap references and remain compatible
  with older backups.
- `apps/web/src/android/offline.ts` caches collection rows and queues supported
  writes. Either implement safe offline Library edits and conflict handling or
  explicitly require a connection for those edits. Never return apparent
  success for an unqueued write. Test both server and phone behavior.
- `apps/web/src/prefs.ts` persists per-user preferences. Settings should survive
  reloads and must not overwrite independently saved classification or
  location data.
- For assigned integration or release, update relevant About pages, Capabilities, README and release notes; follow [Vault release requirements](DEVELOPMENT.md) for synchronized manifests, lockfile, tests and delivery. Scoped workers report deferred integration work rather than automatically releasing.

## Acceptance tests

1. Switch among all three modes without changing inventory; settings survive
   reloads. Desktop and phone navigation can both open the tab.
2. Browse copies from multiple accessible collections, including duplicates in
   different collections, while excluding wishlists and showing proxy status.
3. Cover CCNC `0-1`, `2`, `6+`, rare, staple, multicolor, colorless, lands,
   unusual type lines and missing values.
4. Verify automatic role suggestions, multiple roles, manual add/remove, an
   intentionally empty role set, reset to suggestions, and both primary modes.
5. Allocate copies across locations, preserve them when tracking is toggled off
   and on, reject over-allocation, and handle inventory changes and concurrency
   without misreporting location.
6. Verify private and shared access, unauthorized users, revocation, transfers,
   backup/restore, old backups, Android offline behavior and sync conflicts.
7. Reorder categories and roles without changing codes, renumber and swap codes
   without losing tags or primary selections, reject invalid changes
   atomically, and verify restoration, persistence, backups and sharing.
   Recorded locations remain distinct from revised suggestions.
8. Run relevant focused server, web and browser tests for the assigned change. At full integration/release run the repository's required `npm run test:all` gate, version checks and `git diff --check`. Preserve required CI.

## Implementation status

The 0.57.4 design alignment uses shared card pictures and Grid/Binder/List views,
with role bubbles positioned in Card layout and standard editing dialogs. Follow
[the tab design guide](tab-implementation-guide.md) for future presentation changes.

Implemented for 0.57.0 with a separate Physical Library catalog, collection-scoped
classification and taxonomy persistence, optional copy allocations, owner-controlled
sharing, backup/restore and desktop/phone navigation.

- Automatic classification is deliberately conservative and unverified. Manual
  roles and homes remain the authority; unsupported metadata has no automatic
  CCNC address.
- Allocated inventory rows reject quantity reductions, deletion, changes to copy
  identity and ambiguous merges until allocations are cleared or reconciled.
  Increasing quantities keeps the existing allocations and leaves new copies
  unallocated. Deleting a collection removes its Library records.
- Direct collection transfers preserve Library data for the new owner. Collection
  copies do not copy physical allocations or private filing data. Shared members
  edit the same collection-scoped data only while the owner enables sharing.
- Android requires a connection and completed inventory sync for Library requests;
  these requests are not cached or queued. Organization mode and the tracking
  toggle use existing preferences; owned-collection backups preserve taxonomy,
  classifications and locations, not account preferences.
- Concurrent saved edits report revision conflicts. Live changes or access
  refreshes close unsaved editors with a notice, preventing stale private data
  from remaining visible.

Focused server, web and browser coverage accompanies the implementation. Release
historical validation and delivery results are recorded in [HANDOFF.md](HANDOFF.md); verify current evidence on the assigned PR and CI.
