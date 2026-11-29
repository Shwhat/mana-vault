# Screenshot checklist maintenance

The [live checklist](SCREENSHOT-CHECKLIST.md) is the outstanding public-facing screenshot backlog. It is generated from [the manifest](screenshot-requirements.json), the root README, image assets and the versioned [release notes](../apps/web/src/about/27-release-notes.md).

## For every feature or release change

1. Review whether the change introduces a visible screen, new workflow, major UI redesign or a screenshot that no longer represents the feature.
2. Add a manifest item for each useful missing view. Use a unique stable kebab-case ID, group, priority, title, capture description and exact expected file under `docs/assets/screenshots/`. For a refreshed image, register a new filename/ID; keep the old screenshot until its replacement is ready. Do not delete existing requirements merely to clear the list.
3. For each new release after the initial baseline (0.57.4), add a `releaseReviews` entry keyed by version. Set `reason` to a short explanation and `screenshots` to the IDs of relevant existing or newly registered items. For internal/test-only changes or fixes that need no image, use an empty array and explain why. Do not advance the baseline to skip reviews.
4. Regenerate and test:

```bash
node scripts/screenshot-checklist.mjs
node --test scripts/screenshot-checklist.test.mjs
node scripts/screenshot-checklist.mjs --check
```

New release headings not yet reviewed automatically appear in the generated list as review tasks. The generator does not guess which UI a change needs; the release author determines screenshot requirements and records them. If a feature is implemented before its release note, register its screenshot at implementation time.

## Adding a screenshot

1. Capture the requested screen using sample data; remove private details and credentials.
2. Save the actual image using its registered filename. If using a different extension or name, update the manifest entry.
3. Embed it in the root README as Markdown `![Description](docs/assets/screenshots/example.png)` or HTML `<img src="docs/assets/screenshots/example.png" alt="Description">`. A hyperlink or an uploaded file alone is insufficient.
4. Run the generator and commit the manifest (if changed), README, image and generated checklist together. Do not hand-check or delete the generated checkbox.

An embedded image must also exist as a nonempty repository file. Completed items are retained in the manifest but hidden in the checklist, so they automatically return if their README embed or file is removed. The generator checks coverage, not visual quality; inspect the rendered README before publishing.

## Automation

The Screenshot checklist workflow tests the generator on relevant pull requests and pushes, and refreshes the generated checklist on main when the manifest, README, screenshot files or release notes change. The workflow uses a non-force push, regenerates from the current main branch and retries if main moves. Its generated commit uses GitHub's workflow token and normally does not trigger another Actions run. If branch protection or workflow permissions prevent a write, regenerate locally and include the Markdown in the next PR.

No application version bump or application code change is required for screenshot maintenance.
