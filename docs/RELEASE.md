# Vault release operations

This is the application-specific implementation of the central release contract. A merge to main validates source; it does not publish the server, APK or stable/preview aliases. Existing CI workflow/check names (including the former publish job, now a read-only marker) are retained for branch protection; Android CI uploads a debug run artifact only. Wiki synchronization is independent and path-scoped. Required engine/security checks remain intact.

## Prepare a version (coordinator only, separately authorized)

Keep ordinary changes in the Unreleased section of the About release notes. The existing version is unchanged by this migration. To prepare the next release, from a clean checkout run:

```sh
node scripts/release-plan.mjs prepare minor 2026-12-15 "Reviewed release title"
# Dry plan only. After reviewing, repeat with --write in an authorized release-preparation branch.
node scripts/release-plan.mjs check
```

The preparation command synchronizes all six manifests, exact internal workspace dependency versions and package-lock workspace entries, preserves external versions and historical notes, and promotes reviewed Unreleased bullets to the new version. Review the diff and run npm ci and required tests before opening a preparation PR; no tags or releases are created. Android minor/patch components must be 0–99 due to versionCode. Preview does not require a bump; stable uses a reviewed committed version and release note section. Never reuse an existing stable tag/version or manually overwrite artifacts.

## Explicit release workflow

After this migration is merged, select Actions > Explicit application release > Run workflow on main. Enter the full current main SHA, committed version and preview or stable. Optionally supply an ancestor notes_base_sha to generate first-parent merged-change notes; otherwise the previous stable tag is used if available. A first release with no baseline uses reviewed version notes only; dry_run defaults true. Dry runs build/test the exact source, including real engine integration, an OCI archive for amd64/arm64 (both platform configs and exact source/version labels verified) and a shared-key debug APK, but do not sign with production secrets, write a registry tag, create a Git tag or publish a GitHub Release. Run artifacts expire after seven days for large builds. A stable dry run does not verify production signing.

For real publication the owner must separately authorize the exact source/channel/version and set the repository Actions variable RELEASE_PUBLICATION_ENABLED to true. Enter confirmation exactly as publish CHANNEL VERSION SHA. Configure stable-release and preview-release environments with allowed main branch and, where available, required owner reviewers; environment protection is not provisioned by this PR. Restrict dispatch/variable/environment permissions; do not treat typed confirmation as proof of identity or grant workers dispatch rights. Production signing secrets use the existing ANDROID_* names. Revert the variable to false after the authorized release if desired. A tag push alone does not publish.

Publication requires successful verification and both exact-run artifacts. Preview publishes an immutable preview-<full SHA> image and prerelease with debug APK, then updates :preview; stable publishes vX.Y.Z, signed APK at the existing server update URL, debug APK and checksums, then updates :latest. Existing debug pre-release is left untouched (legacy); new previews have unique links. The existing Compose default remains :latest; optionally select a preview/pinned image in a separate test installation by editing its deployment configuration. Preview may use the same numeric version as stable, so do not use preview on production data or assume the app update API delivers a preview APK.

## Cutover and recovery

Before merging this PR, confirm old main/tag/manual publication runs are completed or canceled; do not rerun old jobs, dispatch old workflows or push release tags during cutover. Keep existing :latest image and debug pre-release; do not repoint them in the migration. A merge under the replacement workflow is CI only (Wiki may independently update when relevant). The opt-in variable must remain unset/false until a later authorized release. Do not disable actual required CI to merge. Verify required check contexts with the owner.

The cross-service publication is not transactional: the immutable image is pushed before the draft release and alias last. If interrupted, do not rerun blindly or delete/overwrite tags; review registry digest, Git tag, draft/release assets/checksums and alias. Complete or abandon the exact release under explicit recovery authorization. Alias update can fail after release creation; recover only after verifying source and intended digest. Concurrency serializes explicit release jobs, and current main is rechecked before image push and alias update; concurrent source changes may require recovery, not silent publication of newer code. Keep database backup and migration/rollback procedures separate; no server deployment or data change is performed by this workflow.

## Verification

PR CI exercises release-plan fixture tests and version alignment plus existing checks. After merge, exercise manual preview and stable dry runs on main, inspect all artifact checksums and verify that no registry/tag/release changed. Validate actual signing, environment controls, multiarch digest transfer and publication only during a separately authorized real release. Record run URL, SHA, version, checks, digest and APK checksums. No claim of real release verification from a dry run.
