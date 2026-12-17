# Plan: Reduce hexokit-site to Website-Only (Plan Step W1)

**Change**: 261217-59n6-hexokit-site-website-only
**Intake**: `intake.md`

## Requirements

### Build & Deploy: Version Manifest Removal

#### R1: Remove `/versions.json` endpoint and policy plumbing
The repository MUST remove `versions-policy.json`, `sites/astro-starlight-terminal1/src/pages/versions.json.ts`, `sites/astro-starlight-terminal1/src/lib/versions-manifest.ts`, and `sites/astro-starlight-terminal1/scripts/versions-manifest.test.mjs`, so `pnpm build` does not emit `dist/versions.json` and `https://hexokit.com/versions.json` returns 404 (triggering deployed `shll` clients' built-in fallback to `https://shll.ai/versions.json`).

- **GIVEN** the live site is built with `pnpm build`
- **WHEN** `sites/astro-starlight-terminal1/dist/` is inspected
- **THEN** `dist/versions.json` does not exist
- **AND** `versions-policy.json`, `src/pages/versions.json.ts`, `src/lib/versions-manifest.ts`, and `scripts/versions-manifest.test.mjs` are absent from the repository

#### R2: Update post-build redirect-map checker for shll.ai-owned `keep` files
`sites/astro-starlight-terminal1/scripts/check-shll-ai-redirects.mjs` SHALL NOT require `dist/versions.json` to exist in `hexokit-site`'s `dist/`, SHALL assert that `dist/versions.json` is absent and that no `map.keep` path appears as a key in `map.redirects`, and SHALL remove the obsolete deploy-time-fetched `public/install` warn-only special case while leaving `KEEP_ON_SHLL_AI` intact in `src/lib/shll-ai-redirects.ts`.

- **GIVEN** a clean `pnpm build` with `/versions.json` removed and `public/install` committed as a static shim
- **WHEN** `node scripts/check-shll-ai-redirects.mjs` runs
- **THEN** it exits 0 with zero violations and zero warnings about missing `public/install`
- **AND** if `dist/versions.json` were ever reintroduced, the check fails loudly

### Build & Deploy: Frozen `/install` and `/link` Forwarding Shims

#### R3: Replace `/install` and `/link` plumbing with frozen 4-line POSIX forwarding shims
`sites/astro-starlight-terminal1/public/install` and `sites/astro-starlight-terminal1/public/link` MUST be committed static 4-line POSIX `sh` forwarding shims pointing to `https://shll.ai/install` and `https://shll.ai/link` respectively (ending in `main "$@"` with `set -eu`). `.gitignore` MUST NOT ignore `sites/*/public/install`. `.github/workflows/deploy.yml` MUST NOT contain the `Fetch install script` or `Check the fetched install script` steps, and `scripts/check-install.mjs`, `scripts/check-install.test.mjs`, and `scripts/fixtures/install-upstream.sh` MUST be deleted.

- **GIVEN** the repository after W1
- **WHEN** `public/install` and `public/link` are inspected and `pnpm build` runs
- **THEN** both shims are tracked in git, match the exact 4-line forwarders (`s=$(curl -fsSL https://shll.ai/{install,link}); printf '%s\n' "$s" | sh -s -- "$@"`) ending with `main "$@"`, and are copied verbatim into `dist/install` and `dist/link`
- **AND** `.github/workflows/deploy.yml` builds and uploads directly without fetching or checking any upstream script

#### R4: Offline unit tests cover both frozen forwarding shims
`sites/astro-starlight-terminal1/scripts/link-endpoint.test.mjs` SHALL test both `public/install` and `public/link` offline using `node --test`: verifying `#!/bin/sh`, `set -eu`, `main "$@"` anchor, POSIX `sh -n` parse, stubbed `curl` target URL and verbatim argument passthrough (including flags and arguments with spaces), and fail-closed exit when `curl` returns non-zero without executing any payload.

- **GIVEN** stubbed `curl` on a temporary `PATH`
- **WHEN** `node --test scripts/link-endpoint.test.mjs` runs
- **THEN** all tests pass offline for both `public/install` and `public/link`, including failure-mode assertions

### Site Content: Direct `shll.ai` Install & Manifest References

#### R5: Update site-authored install and footer surfaces
Site-authored install and footer surfaces MUST reference `https://shll.ai/install` and `https://shll.ai/versions.json` with accurate direct-download prose (no broken `/versions.json` 404 link and no stale Homebrew-required / `brew trust` narrative), while adhering to the `vn39` rule (all named `shll`/`xk` commands and flags exist in `help/*.json`) and leaving mechanically-synced `content/**` and `help/**` untouched:
- `sites/astro-starlight-terminal1/src/lib/landing-data.ts` + `scripts/landing-data.test.mjs`: `INSTALL_LINES` = `['curl -fsSL https://shll.ai/install | sh']`; `FOOTER_LINKS` `versions.json` href = `'https://shll.ai/versions.json'`
- `sites/astro-starlight-terminal1/src/components/InstallOneLiner.astro`: `BOOTSTRAP_ONE_LINER` = `'curl -fsSL https://shll.ai/install | sh'`; remove `"via Homebrew"` from note prose
- `sites/astro-starlight-terminal1/src/content/docs/toolkit/install.md`: update one-liner/link to `https://shll.ai/install` and replace obsolete Homebrew/tap-trust sections with direct-download `shll` guidance (`shll install`, `shll update`, `shll version`, `shll setup shell`, `shll setup agent --yes`, `--no-shell-setup`, `--no-agent-setup`)
- `sites/astro-starlight-terminal1/src/pages/llms.txt.ts`: update Toolkit `Install` bullet description to `'install the whole toolkit with one command'`
- `sites/astro-starlight-terminal1/docs/memory/site/landing-page.md`: update `#install` and `footer.landing-footer` table rows to match

- **GIVEN** the updated site-authored files
- **WHEN** `node --test scripts/landing-data.test.mjs` and `pnpm build` run
- **THEN** all landing-data contract tests pass, no site-authored file links to `/versions.json` or instructs `brew trust --formula`, and `content/**` and `help/**` have zero diff

### Automation: Homebrew-Free Help Refresh

#### R6: Switch `.github/workflows/refresh-help.yml` off Homebrew to `https://shll.ai/install`
`.github/workflows/refresh-help.yml` MUST remove the `Set up Homebrew` step and per-tool `brew install sahil87/tap/$formula` calls, instead installing the toolkit once via `curl -fsSL https://shll.ai/install | sh -s -- --no-shell-setup --no-agent-setup` with step-scoped `GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}` and adding `$HOME/.local/share/shll/bin` to `$GITHUB_PATH` (and prepending it to `PATH` in the capture step). The capture loop MUST iterate `slug:binary` pairs (`idea:idea`, `hop:hop`, `gig:gig`, `fab-kit:fab`, `wt:wt`, `hexokit:hexokit`, `tu:tu`, `shll:shll`), preserving per-tool capture isolation (missing binary / non-zero exit / empty output / invalid JSON keeps last-good `help/<slug>.json`), `captured_at` stamping in contract position, `validate-help.mjs` gating, direct commit to `main` (staging only `help/`), conditional `deploy.yml` dispatch, and the 7-day staleness gate.

- **GIVEN** `.github/workflows/refresh-help.yml`
- **WHEN** the workflow YAML is inspected
- **THEN** it contains zero `brew` commands, installs via `curl -fsSL https://shll.ai/install | sh -s -- --no-shell-setup --no-agent-setup` with step-scoped `GITHUB_TOKEN`, puts `$HOME/.local/share/shll/bin` on `PATH`, and loops over all 8 `slug:binary` pairs with per-tool isolation, Zod validation, conditional deploy dispatch, and staleness gate intact

### Non-Goals

- Hand-editing pulled upstream docs (`content/**`) or captured help envelopes (`help/**`) — refreshed mechanically by scheduled pullers per Constitution § Tool-Page Depth.
- Modifying `src/lib/tool-roster.mjs`, `src/lib/tool-slugs.ts`, or `scripts/tool-roster.test.mjs` — `formula` metadata is untouched in W1.
- Editing human-curated pre-implementation specs (`docs/specs/*.md`) — only `docs/memory/` is hydrated by fab.
- Removing the frozen forwarding shims themselves — deferred to Plan step C1 (~1 month post-cutover).

### Design Decisions

#### Freeze `/install` and `/link` as static 4-line forwarding shims
**Decision**: Commit static 4-line POSIX forwarding shims at `public/install` and `public/link` pointing to `https://shll.ai/{install,link}`, remove the `deploy.yml` fetch/check steps, and delete `scripts/check-install.{mjs,test.mjs}` + `scripts/fixtures/install-upstream.sh`.
**Why**: Preserves backward compatibility indefinitely for every legacy binary, README, and bookmark referencing `hexokit.com/{install,link}` while immediately reducing `hexokit-site` to zero distribution CI plumbing.
**Rejected**: Deleting `/install` and `/link` immediately (breaks legacy callers before wave-2 client URL updates cycle out); keeping deploy-time upstream fetching (retains cross-repo CI coupling in a website-only repo).
*Introduced by*: 261217-59n6-hexokit-site-website-only

#### Remove `/versions.json` directly for zero-wait client fallback
**Decision**: Delete `src/pages/versions.json.ts`, `src/lib/versions-manifest.ts`, `versions-policy.json`, and `scripts/versions-manifest.test.mjs` so `hexokit.com/versions.json` returns 404, and update `check-shll-ai-redirects.mjs` to assert `dist/versions.json` is absent.
**Why**: Every deployed `shll` binary already falls back to `https://shll.ai/versions.json` on 404 from `hexokit.com/versions.json`, so removing the stuck `3.44.0` manifest immediately unblocks `v4.0.x` update notifications without waiting for client upgrades.
**Rejected**: Mirroring `shll.ai/versions.json` back into `hexokit-site` (reintroduces cross-repo plumbing and defeats website-only separation).
*Introduced by*: 261217-59n6-hexokit-site-website-only

#### Decouple `refresh-help.yml` from Homebrew via `https://shll.ai/install`
**Decision**: Replace Linuxbrew setup and per-tool `brew install sahil87/tap/$formula` with a single `curl -fsSL https://shll.ai/install | sh -s -- --no-shell-setup --no-agent-setup` step (with step-scoped `GITHUB_TOKEN`) and loop over `slug:binary` pairs for `<binary> help-dump`.
**Why**: `sahil87/homebrew-tap` is permanently frozen at `hexokit 3.44.0`; direct GitHub Release installation via `shll.ai/install` keeps CLI reference docs (`help/*.json`) current on `v4.0+` with zero Homebrew dependency.
**Rejected**: Continuing to use Homebrew (freezes docs at `v3.44.0`); downloading each tool's release tarball manually in workflow YAML (duplicates `shll`'s SHA256-verified installer logic).
*Introduced by*: 261217-59n6-hexokit-site-website-only

### Deprecated Requirements

#### Build-time `/versions.json` manifest endpoint on `hexokit.com`
**Reason**: Ecosystem version-manifest ownership consolidated into `sahil87/shll` (`https://shll.ai/versions.json`, refreshed every 2h directly from GitHub Releases API).
**Migration**: Deployed `shll` clients automatically fall back to `https://shll.ai/versions.json` on 404; landing footer links directly to `https://shll.ai/versions.json`.

#### Deploy-time upstream fetch & validation of `public/install` (`check-install.mjs`) and static `/link` binary bootstrapper
**Reason**: Canonical `install.sh` and `link.sh` now live and publish directly from `sahil87/shll` (`https://shll.ai/{install,link}`).
**Migration**: Frozen 4-line POSIX forwarding shims committed at `public/install` and `public/link` forward legacy callers to `https://shll.ai/{install,link}`.

#### Homebrew-based help capture in `refresh-help.yml`
**Reason**: `sahil87/homebrew-tap` is frozen at `shll 0.3.12` / `hexokit 3.44.0` as a legacy migration bridge.
**Migration**: `refresh-help.yml` installs directly via `curl -fsSL https://shll.ai/install | sh -s -- --no-shell-setup --no-agent-setup`.

## Tasks

### Phase 1: Plumbing Removal & Shim Replacement

- [x] T001 Delete `versions-policy.json`, `sites/astro-starlight-terminal1/src/pages/versions.json.ts`, `sites/astro-starlight-terminal1/src/lib/versions-manifest.ts`, and `sites/astro-starlight-terminal1/scripts/versions-manifest.test.mjs`; update `sites/astro-starlight-terminal1/scripts/check-shll-ai-redirects.mjs` clause `(d)` to assert `dist/versions.json` is absent and `map.keep` entries are excluded from `map.redirects` <!-- R1, R2 -->
- [x] T002 Remove `Fetch install script` and `Check the fetched install script` from `.github/workflows/deploy.yml`, delete `sites/astro-starlight-terminal1/scripts/check-install.mjs`, `scripts/check-install.test.mjs`, and `scripts/fixtures/install-upstream.sh`, remove `sites/*/public/install` from `.gitignore`, and commit the frozen 4-line POSIX forwarding shims at `sites/astro-starlight-terminal1/public/install` and `sites/astro-starlight-terminal1/public/link` <!-- R3 -->

### Phase 2: Tests, Site Copy & Workflow Switch

- [x] T003 [P] Replace `sites/astro-starlight-terminal1/scripts/link-endpoint.test.mjs` with offline unit tests covering both `public/install` and `public/link` forwarding shims (syntax, `#!/bin/sh`, `set -eu`, `main "$@"` anchor, stubbed `curl` URL + argument passthrough, and fail-closed on non-zero `curl` exit) <!-- R4 -->
- [x] T004 [P] Update site-authored install and footer surfaces: `sites/astro-starlight-terminal1/src/lib/landing-data.ts`, `sites/astro-starlight-terminal1/scripts/landing-data.test.mjs`, `sites/astro-starlight-terminal1/src/components/InstallOneLiner.astro`, `sites/astro-starlight-terminal1/src/content/docs/toolkit/install.md`, `sites/astro-starlight-terminal1/src/pages/llms.txt.ts`, and `sites/astro-starlight-terminal1/docs/memory/site/landing-page.md` <!-- R5 -->
- [x] T005 [P] Update `.github/workflows/refresh-help.yml` to remove `Set up Homebrew` and `brew install`, add step-scoped `GITHUB_TOKEN` install via `curl -fsSL https://shll.ai/install | sh -s -- --no-shell-setup --no-agent-setup` with `$HOME/.local/share/shll/bin` on `PATH`, and capture `<binary> help-dump` over `slug:binary` pairs <!-- R6 -->

## Acceptance

### Functional Completeness

- [x] A-001 R1: `versions-policy.json`, `src/pages/versions.json.ts`, `src/lib/versions-manifest.ts`, and `scripts/versions-manifest.test.mjs` are deleted and `dist/versions.json` is not emitted by `pnpm build`
- [x] A-002 R2: `node scripts/check-shll-ai-redirects.mjs` exits 0 after `pnpm build`, asserts `dist/versions.json` is absent and `map.keep` entries are excluded from `map.redirects`, and emits no `public/install` missing warning
- [x] A-003 R3: `public/install` and `public/link` are committed static 4-line POSIX shims forwarding to `https://shll.ai/{install,link}`, `.gitignore` no longer ignores `sites/*/public/install`, `deploy.yml` has no fetch/check steps, and `dist/install` + `dist/link` match the shims verbatim
- [x] A-004 R4: `node --test scripts/link-endpoint.test.mjs` passes offline for both `public/install` and `public/link`
- [x] A-005 R5: `landing-data.ts`, `landing-data.test.mjs`, `InstallOneLiner.astro`, `toolkit/install.md`, `llms.txt.ts`, and `docs/memory/site/landing-page.md` reference `https://shll.ai/install` and `https://shll.ai/versions.json` with accurate direct-download prose and zero `vn39` violations
- [x] A-006 R6: `.github/workflows/refresh-help.yml` installs via `curl -fsSL https://shll.ai/install | sh -s -- --no-shell-setup --no-agent-setup` with step-scoped `GITHUB_TOKEN`, puts `$HOME/.local/share/shll/bin` on `PATH`, loops over all 8 `slug:binary` pairs, and retains validation, direct commit, deploy dispatch, and staleness gate

### Behavioral Correctness

- [x] A-007 R3: Both `public/install` and `public/link` forward all positional arguments (including flags and arguments containing spaces) verbatim to the fetched script via `sh -s -- "$@"`
- [x] A-008 R5: `content/**` and `help/**` remain untouched (no hand-edits to mechanically-synced upstream trees)

### Removal Verification

- [x] A-009 R1: No active source, test, or workflow file references `versions-policy.json` or `versions-manifest`
- [x] A-010 R3: `scripts/check-install.mjs`, `scripts/check-install.test.mjs`, and `scripts/fixtures/install-upstream.sh` are deleted and no active file references `check-install`
- [x] A-011 R6: `.github/workflows/refresh-help.yml` contains zero `brew` commands or `sahil87/tap` references

### Scenario Coverage

- [x] A-012 R1, R2, R4, R5: Full verification suite (`node scripts/validate-help.mjs`, `node --test scripts/*.test.mjs`, `pnpm build`, `node scripts/check-shll-ai-redirects.mjs`) exits 0

### Edge Cases & Error Handling

- [x] A-013 R4: Failing `curl` (non-2xx / exit 22) in either `public/install` or `public/link` exits non-zero without executing any shell payload
- [x] A-014 R6: Missing binary or failing `<binary> help-dump` in `refresh-help.yml` preserves that tool's last-good `help/<slug>.json` without aborting capture for the remaining tools

### Code Quality

- [x] A-015 Pattern consistency: Edited scripts, tests, Astro files, and workflows follow surrounding project naming, formatting, and comment conventions
- [x] A-016 No unnecessary duplication: Forwarding-shim tests share helper logic cleanly across `public/install` and `public/link` without duplicating boilerplate
- [x] A-017 Readability and maintainability: All modified functions stay focused (<=50 lines) with clear error messages and no magic constants

## Notes

- Check items as you review: `- [x]`
- All acceptance items must pass before `/fab-continue` (hydrate)
- If an item is not applicable, mark checked and prefix with **N/A**: `- [x] A-NNN **N/A**: {reason}`

## Deletion Candidates

- `sites/astro-starlight-terminal1/src/lib/tool-roster.mjs:46-60` (`ToolRecord.formula`), `sites/astro-starlight-terminal1/src/lib/tool-slugs.ts:40-41`, and `sites/astro-starlight-terminal1/scripts/tool-roster.test.mjs:38,44,48` — `refresh-help.yml` was the sole consumer of Homebrew formula names and now loops over `slug:binary` pairs via `https://shll.ai/install`; `formula` has zero runtime or build callers (deliberately kept out of scope for W1).
- `sites/astro-starlight-terminal1/public/install` and `sites/astro-starlight-terminal1/public/link` — frozen legacy compatibility forwarders retained for the transition window and scheduled for removal in Plan step C1 (~1 month post-cutover).

## Deferred Findings

- scope — `sites/astro-starlight-terminal1/src/content/docs/toolkit/index.mdx:8` — site-authored `/toolkit/` overview prose still describes the toolkit as "independent, brew-installable tools" after switching off Homebrew (outside R5's file list).

## Assumptions

| # | Grade | Decision | Rationale | Scores |
|---|-------|----------|-----------|--------|
| 1 | Certain | All W1 architectural choices (removing `/versions.json`, 4-line static shims, switching `refresh-help.yml` to `shll.ai/install`) follow the locked plan verbatim | Directly specified in `intake.md` and the cross-repo plan doc | S:95 R:90 A:95 D:95 |
| 2 | Confident | Keep `scripts/link-endpoint.test.mjs` filename when replacing its contents to cover both `public/install` and `public/link` shims | Preserves git history continuity and CI `scripts/*.test.mjs` glob discovery without adding a separate file | S:65 R:95 A:85 D:70 |
| 3 | Confident | Update site-local memory `sites/astro-starlight-terminal1/docs/memory/site/landing-page.md` alongside `landing-data.ts` in apply rather than waiting for hydrate | Site-local memory under `sites/` is outside `docs/memory/` (which hydrate owns), so updating it with the landing copy prevents drift | S:70 R:95 A:85 D:75 |

3 assumptions (1 certain, 2 confident, 0 tentative).
