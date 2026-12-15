# Vault screenshot integration

The reusable capture and release-review procedure is maintained in the private [Agents screenshot-management skill](https://github.com/Shwhat/Agents/blob/main/skills/screenshot-management/SKILL.md), not duplicated here. Retrieve it through authorized access and record the resolved Agents commit for substantial tasks. If access fails, report the affected screenshot-work blocker; this does not create a release mandate for unrelated tasks.

## Local configuration

- [Manifest](screenshot-requirements.json): established baseline `0.57.4`; record subsequent releases in `releaseReviews`.
- [Generated backlog](SCREENSHOT-CHECKLIST.md), [root README](../README.md), image directory `docs/assets/screenshots/`.
- [Release notes](../apps/web/src/about/27-release-notes.md).
- Keep local manifests, images, generators, tests and workflow in this repository.

```bash
node scripts/screenshot-checklist.mjs
node --test scripts/screenshot-checklist.test.mjs
node scripts/screenshot-checklist.mjs --check
```

The Screenshot checklist workflow validates and refreshes the generated backlog. Follow this project's applicable release/version policy. This file is a project adapter, not a second copy of the central procedure.
