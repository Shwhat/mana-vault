# Tab implementation and shared design guide

## Design contract

A new tab is part of ManaWorks Vault, not a separate mini-app. Keep its domain behavior
and data separate, but reuse existing navigation, card presentation, controls,
dialogs, theme tokens and responsive layout. Do not create a new card design,
custom choice widget or independent size scale merely because the tab is new.

Use Collections and Physical Library as owned-inventory references, Card search
for search results, and Decks for deck-specific operations. Preserve the semantics
of each source: a search result is not an owned copy, a deck link is not a physical
move, and a suggested classification is not a recorded location.

## Shared components and patterns

| Concern | Reuse |
| --- | --- |
| View container and heading | `.view`, existing heading/toolbars and theme tokens in `apps/web/src/style.css` |
| Card pictures and movable bubbles | `components/CardFrame.tsx`; supply `picture` and named `pieces` instead of a custom card shell |
| Picture appearance | Existing `.pocket`, lazy images with card-name alt text, and `.pocketname` when no picture exists |
| Count, finish, status and price | `components/CardMarks.tsx`; do not invent a second finish or owned-count format |
| Search result Grid/Binder/List | `components/CardResults.tsx` with a real `CardSearch`, not an invented success-shaped search adapter |
| Inventory Grid/Binder/List | Shared `CardFrame`, `.cardgrid`, `.binder`, `.list`, `.row`, `.rowmain`, `.rowtitle`, `.rowsub` and `.rowmeta` patterns |
| Grid dimensions | `cardGridColumns(size, phone)` in `components/Options.tsx`; use the same Small/Medium/Large scale as existing tabs |
| Layout and size controls | `OptionsButton` and `LayoutRows` in `components/Options.tsx` |
| Choice lists | `Picker` and `choices` in `components/Picker.tsx`; preserve keyboard and phone-sheet behavior |
| List grouping and row menus | `GroupedList`, `ManaCost` and `EntryMenuButton`; existing context-menu helpers |
| Editing and confirmation | `customDialog`, `confirmDialog` and existing fieldset/error patterns |
| Card details | Existing Card page and Card panel actions; use the real printing ID |

Physical Library now uses this shared picture/row design instead of large
text-only catalog cards. Its Grid and Binder show the actual card image with
normal count/finish/price pips. List uses the standard thumbnail/name/mana row.
Domain annotations such as collection, filing suggestion and actual locations
remain compact metadata, not a replacement for the card picture.

## Card layout integration

1. Register a genuinely separate picture section in `LayoutSection` and
   `LAYOUT_SECTIONS` in `apps/web/src/card-layout.ts`, or reuse an existing section
   when it truly has the same preference scope.
2. Render every picture through `CardFrame` with that section. Do not position
   count, price, action buttons or new bubbles using a tab-specific overlay.
3. Add a new movable bubble to `PipItem` and `PIP_ITEMS`, provide its content in
   `pieces`, and define its default slot. Missing content renders nothing in
   other tabs; never fabricate metadata there.
4. Increment the card-layout schema version when adding default-visible items.
   Migrate older saved layouts without moving existing items or restoring
   intentionally hidden items in the new schema. Define a sensible inheritance
   rule for a newly added section.
5. Respect **Same layout everywhere** and per-section settings. Move/hide/reset
   behavior must persist after reload and work with touch as well as dragging.

For example, Library supplies its role buttons as `pieces.roles` and uses
`section="library"`. **View > Card layout... > Library roles** moves or hides
that group of bubbles. These controls edit placement, not the role taxonomy or
card assignments; **Edit catalog entry** edits those in the standard dialog.
Card layout applies to picture views; List keeps role bubbles in row metadata.

## Navigation, state and data

- Register the view in `types.ts`, its action in `actions.tsx`, desktop tabs/menu
  in `menus.ts`, both shells in `components/Shell.tsx`, and the status label in
  `components/StatusBar.tsx`. Inspect keyboard/selection handling before adding
  shortcuts or a new selection kind; do not reuse a collection selection for
  unrelated data.
- Add preferences through `defaultPrefs` and `mergePrefs` in `prefs.ts`. Validate
  saved choices, preserve unrelated preferences, and distinguish account-wide
  settings from desktop/phone-specific choices. Add appropriate shared settings
  to `live.ts` when changes should appear on another open device.
- Use actual stable row keys. Owned inventory distinguishes collection, printing,
  finish, condition, language and proxy status; do not collapse rows merely to
  reuse a search renderer.
- Provide loading, empty, error and retry states. Check access on the server,
  refresh after writes, handle revision conflicts and clear stale private data
  on revocation. Explain when an access refresh closes an unsaved editor.
- Scope asynchronous dialog completion to its original editor. A late save must
  not close another dialog the person opened after dismissing that editor.
  Report write failures through a notification if their editor was dismissed.
- Follow existing kept-scroll/pagination patterns where appropriate. Bound large
  renders; reset or clamp pages after filtering so valid results remain reachable.
- Explicitly choose Android caching/queueing behavior. A connection-only operation
  must not show apparent success offline or leak private data from a stale cache.

## Acceptance and release checklist

- [ ] Desktop and phone can open the tab through existing navigation.
- [ ] Card images, missing-image fallback, finish/proxy/count and metadata use the
      shared presentation; cards have the same size scale as other tabs.
- [ ] Grid, Binder and List controls, where offered, work and persist. Binder
      pagination and filtering do not strand results.
- [ ] New bubbles move, hide and reset through Card layout; older saved layouts
      migrate correctly and other sections retain their settings.
- [ ] Editing, card details, keyboard/touch use, dark theme and narrow-screen
      overflow are verified with focused browser coverage.
- [ ] Existing data semantics, sharing, offline behavior and mutation guards
      remain intact; no unrelated state is overwritten.
- [ ] Update Capabilities, affected About pages, README, release notes and handoff,
      synchronize versions/lockfile, and run `npm run test:all`.
- [ ] Follow the release workflow for authorized commit/PR/merge and exact-commit
      server plus Android delivery. A passed local build is not deployed delivery.
