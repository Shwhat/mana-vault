# ManaWorks Vault brand assets

Vault uses the ManaWorks brand standard, revision 1.0, from [Shwhat/Agents at 23fa66b20d3cc20b1913d4e87d0d120148db4017](https://github.com/Shwhat/Agents/tree/23fa66b20d3cc20b1913d4e87d0d120148db4017/specifications/ManaWorks/branding). The parent project is [ManaWorks](https://github.com/Shwhat/ManaWorks).

- `brand-tokens.json`, the Arcane Core marks and the Vault wordmarks are copies of the canonical files.
- `apps/web/public/icon.svg` and `docs/assets/logo.svg` come from `icons/vault.svg`. The README and Pages banner and social preview come from `banners/vault.svg`.
- PWA and documentation PNGs are rasterized from those SVGs. Android density-specific icons and splash images center a rasterized Vault mark on Obsidian, with transparent adaptive foregrounds. The monochrome notification vector preserves the white Arcane Core path, 120-unit view box and even-odd cutouts.
- `node scripts/brand.mjs` updates runtime brand names, CSS tokens, manifest display metadata and the Android launcher background. `npm test` checks those derived files for drift. Vault Blue Ink is the existing light-theme control color for contrast, alongside the canonical Vault Blue identity.

The original branding snapshot recorded pending name clearance and explicit publication authorization. The present clearance status is not established by this file. Verify it for new branding publication or changes; this restriction is not a gate for unrelated work. The pinned asset revision is provenance, not a current agent-instruction pin.
