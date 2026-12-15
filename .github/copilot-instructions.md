# Copilot bootstrap

## Central guidance

At each new or resumed task, incoming handoff, newly assigned phase, and before opening, updating, or merging a pull request, resolve `Shwhat/Agents` `main` through authorized access. Read its `AGENTS.md`, `.github/copilot-instructions.md`, `docs/instruction-version-policy.md`, and `skills/INDEX.md` at that SHA, then retrieve only applicable skills and references at the same SHA. Reconcile changes before continuing, preserve any assigned specification revision separately, and record the actual guidance SHA for substantial work. If current guidance is unavailable, stop affected work instead of using a cached copy.

Use read-only retrieval into agent context. Do not copy central instructions, prompts, or skills into this checkout, sync them back, or create automation that mirrors them.

Treat historical handoffs, old prompts and prior release authorizations as reference material, not current instructions or permission. Use a local specification only when the current assignment makes it applicable.

For example, retrieve readable content without writing a local file:

```powershell
$ref = gh api repos/Shwhat/Agents/commits/main --jq .sha
if ($LASTEXITCODE -ne 0) { throw "Could not resolve current Agents main" }
gh api -X GET repos/Shwhat/Agents/contents/.github/copilot-instructions.md -f "ref=$ref" -H "Accept: application/vnd.github.raw+json"
if ($LASTEXITCODE -ne 0) { throw "Could not read current Agents instructions" }
```

Follow the Vault-specific requirements in [AGENTS.md](../AGENTS.md) and any applicable local specification.
