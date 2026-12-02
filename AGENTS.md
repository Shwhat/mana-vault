# ManaWorks Vault repository instructions

## Screenshot coverage for feature development

When adding or changing user-visible functionality, consult [the screenshot maintenance guide](docs/SCREENSHOT-MAINTENANCE.md). Register new or refreshed views in `docs/screenshot-requirements.json` as part of the feature change. Review each new release in `releaseReviews` (including test-only/internal releases, which should have an empty screenshot array and an explanation). Do not advance the baseline to avoid reviews. Run `node scripts/screenshot-checklist.mjs` and `node --test scripts/screenshot-checklist.test.mjs`. Include generated `docs/SCREENSHOT-CHECKLIST.md` in the change.

A screenshot is covered only when the registered image exists and the root README embeds it. Do not mark an item covered by uploading a file alone, deleting the requirement, or inventing a screenshot. If a UI is redesigned, register a new expected image if its existing screenshot is stale. Follow the [tab implementation guide](docs/tab-implementation-guide.md) for application UI design.
