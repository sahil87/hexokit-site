# Intake: Reduce hexokit-site to Website-Only (Plan Step W1)

**Change**: 261217-59n6-hexokit-site-website-only
**Created**: 2026-12-17

## Origin

> Execute step W1 (Reduce hexokit-site to website-only: remove versions.json route + versions-policy.json + Fetch install script + check-install.mjs, replace public/{install,link} with frozen 4-line forwarding shims to shll.ai, switch refresh-help.yml from brew to curl -fsSL https://shll.ai/install | sh) of the plan at /home/sahil/code/sahil87/hexokit/fab/plans/sahil/26-12-17-shll-ai-plumbing-and-tap-retirement.md. Read the whole plan first (Decisions and Rules bind you), then implement only the W1 Brief.

Initiated as a one-shot operator dispatch executing step **W1** of the cross-repo consolidation plan (`/home/sahil/code/sahil87/hexokit/fab/plans/sahil/26-12-17-shll-ai-plumbing-and-tap-retirement.md`). All architectural choices are pre-locked in the plan's *Decisions Already Taken (Do Not Reopen at Intake)* and *W1* specification, assuming cutover gate **G1** (`https://shll.ai/{versions.json,install,link}` live from `sahil87/shll` Pages) is verified.

## Why

1. **Dual-responsibility coupling.** `sahil87/hexokit-site` (`hexokit.com`) currently carries two unrelated jobs: the Astro marketing/documentation website *and* the `shll` toolkit's distribution plumbing (`/install` deploy-time fetch + validator, the 120-line `/link` static-binary bootstrapper, `/versions.json`, `versions-policy.json`, and Homebrew-backed `refresh-help.yml`). Step P1 + Gate G1 consolidate all ecosystem plumbing into `sahil87/shll` (`https://shll.ai` via GitHub Pages).
2. **`hexokit.com/versions.json` is stuck on Homebrew `3.44.0`.** `refresh-help.yml` still runs `brew install sahil87/tap/<formula>` to capture `help/*.json`, which feeds `/versions.json`. Because `sahil87/homebrew-tap` is permanently frozen at `hexokit 3.44.0` (so legacy Homebrew users step safely through `MajorUpdateConfirmDialog` before `v4+`), `hexokit.com/versions.json` never advertises `v4.0.x` — starving deployed `v3.44.0` hosts' ambient 6h `UpdateChip`, and freezing `hexokit.com`'s CLI docs pages (`help/*.json`) at `v3.44.0`.
3. **Zero-wait cutover via built-in client fallback and frozen shims.** Every already-deployed `shll` binary (`src/internal/versions/versions.go`) already falls back to `https://shll.ai/versions.json` on a 404 from `https://hexokit.com/versions.json`. Removing `/versions.json` from `hexokit-site` immediately routes all existing binaries onto the fresh 2-hour-refreshed `shll.ai/versions.json`. Meanwhile, replacing `public/{install,link}` with frozen 4-line POSIX forwarding shims keeps legacy `hexokit.com/{install,link}` callers working indefinitely with zero CI workflows, and switching `refresh-help.yml` to `curl -fsSL https://shll.ai/install | sh -s -- --no-shell-setup --no-agent-setup` keeps `help/*.json` CLI reference docs current on `v4.0+` without Homebrew.

## What Changes

### 1. Remove `versions.json` Plumbing

Delete the manifest endpoint, policy file, library, and unit test so `https://hexokit.com/versions.json` returns 404 after deploy:

- Delete `versions-policy.json` (repo root)
- Delete `sites/astro-starlight-terminal1/src/pages/versions.json.ts`
- Delete `sites/astro-starlight-terminal1/src/lib/versions-manifest.ts`
- Delete `sites/astro-starlight-terminal1/scripts/versions-manifest.test.mjs`

Update downstream site references so no dead 404 links or broken CI checks remain:

- **`sites/astro-starlight-terminal1/scripts/check-shll-ai-redirects.mjs`**: Clause `(d)` currently requires every `map.keep` path (`['/install', '/versions.json']`) to exist inside `hexokit-site`'s `dist/`, which would fail `ci.yml`'s `Check shll.ai redirect map` step once `versions.json.ts` is removed. Update clause `(d)` to reflect that `sahil87/shll` now owns `shll.ai`'s `keep` files locally:
  - Do NOT require `dist/versions.json` to exist in `hexokit-site`'s `dist/`; instead assert that `dist/versions.json` does NOT exist (confirming `hexokit.com/versions.json` will 404) and that no `map.keep` entry appears as a key in `map.redirects`.
  - Remove the now-obsolete warn-only special case for deploy-time-fetched `public/install` (since `public/install` is now a committed static shim).
  - Keep `KEEP_ON_SHLL_AI = ['/install', '/versions.json']` unchanged in `src/lib/shll-ai-redirects.ts` (preserving the schema-1 redirect-map contract and `scripts/shll-ai-redirects.test.mjs`; update stale doc comments referencing `versions-manifest.ts` / `versions-policy.json` only if needed).
- **`sites/astro-starlight-terminal1/src/lib/landing-data.ts` & `sites/astro-starlight-terminal1/scripts/landing-data.test.mjs`**: Update the footer's `versions.json` entry in `FOOTER_LINKS` from `{ label: 'versions.json', href: '/versions.json' }` to `{ label: 'versions.json', href: 'https://shll.ai/versions.json' }` so the landing page has no broken relative 404 link (Constitution § External Links), and update the matching assertion in `scripts/landing-data.test.mjs`.

### 2. Freeze `/install` and `/link` as Zero-Maintenance 4-Line Forwarding Shims

- **`.github/workflows/deploy.yml`**: Remove both the `Fetch install script (served at hexokit.com/install)` step and the `Check the fetched install script` step. The build job now goes directly from `Install dependencies` → `Build with Astro` → `Upload Pages artifact`.
- **Delete deploy-time installer validator & fixture**:
  - Delete `sites/astro-starlight-terminal1/scripts/check-install.mjs`
  - Delete `sites/astro-starlight-terminal1/scripts/check-install.test.mjs`
  - Delete `sites/astro-starlight-terminal1/scripts/fixtures/install-upstream.sh`
- **`.gitignore`**: Remove the `sites/*/public/install` rule (and its comment) so `sites/astro-starlight-terminal1/public/install` is tracked by git.
- **Commit static `sites/astro-starlight-terminal1/public/install`** verbatim:
  ```sh
  #!/bin/sh
  # Legacy compatibility forwarder — canonical installer now lives at https://shll.ai/install
  set -eu
  main() { s=$(curl -fsSL https://shll.ai/install); printf '%s\n' "$s" | sh -s -- "$@"; }
  main "$@"
  ```
- **Replace `sites/astro-starlight-terminal1/public/link`** verbatim:
  ```sh
  #!/bin/sh
  # Legacy compatibility forwarder — canonical link bootstrapper now lives at https://shll.ai/link
  set -eu
  main() { s=$(curl -fsSL https://shll.ai/link); printf '%s\n' "$s" | sh -s -- "$@"; }
  main "$@"
  ```
- **Update offline endpoint unit tests (`sites/astro-starlight-terminal1/scripts/link-endpoint.test.mjs`)**: The old 120-line static binary bootstrapper (and its tests for `uname`, SHA256, `xk` fast-path) moved canonically to `sahil87/shll` (`scripts/link.sh`). Replace `scripts/link-endpoint.test.mjs` (keeping discovery under `scripts/*.test.mjs`) with offline unit tests covering **both** committed forwarding shims (`public/install` and `public/link`):
  - Both files exist, start with `#!/bin/sh\n`, contain `set -eu`, end with `main "$@"` as the last non-empty line, and parse cleanly with `sh -n`.
  - With a stubbed `curl` on a temporary `PATH`: `public/install` fetches `https://shll.ai/install` and forwards all positional arguments (`"$@"`, e.g., `--no-agent-setup`, `hop wt`, arguments with spaces) to `sh -s -- "$@"`; `public/link` fetches `https://shll.ai/link` and forwards all positional arguments (e.g., `hk-mac-mini.ts.net --name ws-04 --one-way`) verbatim.
  - With a failing `curl` (exit 22 / non-2xx): each shim fails closed with non-zero exit status without executing anything.

### 3. Update Site-Authored Install Copy to `https://shll.ai/install`

Update hand-written install surfaces on `hexokit.com` to point directly to `https://shll.ai/install` and drop obsolete Homebrew/tap-trust prose (while leaving mechanically-synced `content/**` and `help/**` untouched per Constitution § Tool-Page Depth, and respecting the hard `vn39` rule that every named `shll`/`xk` command or flag exists in `help/*.json`):

- **`sites/astro-starlight-terminal1/src/lib/landing-data.ts` & `scripts/landing-data.test.mjs`**: Update `INSTALL_LINES` from `'curl -fsSL hexokit.com/install | sh'` to `'curl -fsSL https://shll.ai/install | sh'` and update the matching assertion in `scripts/landing-data.test.mjs`.
- **`sites/astro-starlight-terminal1/src/components/InstallOneLiner.astro`**: Update `BOOTSTRAP_ONE_LINER` to `'curl -fsSL https://shll.ai/install | sh'`, update the doc comment, and remove `"via Homebrew"` from the note paragraph (`Installs the whole <code>shll</code> toolkit and wires your shell and agent hooks. See the <a href="/toolkit/install/">full install guide</a>.`).
- **`sites/astro-starlight-terminal1/src/content/docs/toolkit/install.md`**: Update the one-liner to `curl -fsSL https://shll.ai/install | sh`, update the link to `https://shll.ai/install`, and rewrite the outdated Homebrew / `brew trust --formula` / `Requires Homebrew ≥ 6.0.4` sections to accurately describe the direct GitHub Releases download (`shll install`, `shll update`, `shll version`, `shll setup shell`, `shll setup agent --yes`, `--no-shell-setup`, `--no-agent-setup`, verified against `help/shll.json`).
- **`sites/astro-starlight-terminal1/src/pages/llms.txt.ts`**: Update the Toolkit `Install` bullet description from `'install the whole toolkit with one brew tap'` to `'install the whole toolkit with one command'`.

### 4. Switch `.github/workflows/refresh-help.yml` off Homebrew (Docs-Only)

Decouple `refresh-help.yml` completely from Homebrew and `versions.json`:

- Remove the `Set up Homebrew` step (`brew shellenv`, `brew tap sahil87/tap`, `brew trust sahil87/tap`).
- Add an `Install toolkit via shll.ai` step (or run it at the start of capture) using the single non-interactive direct installer:
  ```yaml
  - name: Install toolkit via shll.ai
    env:
      GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}
    run: |
      set -euo pipefail
      curl -fsSL https://shll.ai/install | sh -s -- --no-shell-setup --no-agent-setup
      echo "$HOME/.local/share/shll/bin" >> "$GITHUB_PATH"
  ```
  `GITHUB_TOKEN` is step-scoped (least exposure, matching `deploy.yml` and `ci.yml`) so GitHub Releases API resolution does not hit shared-runner rate limits, and `$HOME/.local/share/shll/bin` is prepended to `PATH` via `$GITHUB_PATH` (and can also be explicitly prepended `export PATH="$HOME/.local/share/shll/bin:$PATH"` inside the capture step for safety).
- Update the `Capture help-dump for each tool` step:
  - Replace the `slug:formula:binary` triples and per-tool `brew install "sahil87/tap/$formula"` with `slug:binary` pairs (`idea:idea`, `hop:hop`, `gig:gig`, `fab-kit:fab`, `wt:wt`, `hexokit:hexokit`, `tu:tu`, `shll:shll`).
  - Keep per-tool failure isolation intact: verify `command -v "$binary"` (if absent, warn and add to `failed+=("$slug")` without clobbering last-good `help/$slug.json`), run `"$binary" help-dump >"$raw" 2>"$tmpdir/$slug.err"`, check non-empty stdout and stderr warning, stamp `captured_at` in contract position with `jq -e`, and atomically `mv` into `help/$slug.json`.
  - Retain the rest of the workflow unchanged: pnpm 10 + Node 22 setup, `node scripts/validate-help.mjs` pre-commit gate, direct commit to `main` (staging only `help/`), `gh workflow run deploy.yml --ref main` on a real commit, and the 7-day `Staleness gate` (`if: always()`).
- Update header and inline comments in `refresh-help.yml` so they describe the `https://shll.ai/install` direct-download path rather than Linuxbrew / `sahil87/tap`.

### 5. Verification

- Run `just verify` (which runs `node scripts/validate-help.mjs`, `node --test scripts/*.test.mjs`, and `pnpm build` inside `sites/astro-starlight-terminal1`) plus `node scripts/check-shll-ai-redirects.mjs`.
- Verify `sites/astro-starlight-terminal1/dist/versions.json` does **not** exist, while `dist/install` and `dist/link` match the committed 4-line shims verbatim.
- Verify no remaining code/test/workflow references to `versions-policy.json`, `versions-manifest`, `check-install`, or `brew install sahil87/tap` exist in `hexokit-site` (outside historical `fab/` / `docs/` / frozen parser fixtures / mechanically pulled `content/**` & `help/**`).

## Affected Memory

- `build-deploy/deployment`: (modify) Remove the `deploy.yml` install-script fetch/check section and the `/versions.json` ride-along output note; update `refresh-help.yml` description from Homebrew to direct `https://shll.ai/install` install; update `check-shll-ai-redirects.mjs` description.
- `build-deploy/install-endpoint`: (modify) Document the frozen 4-line POSIX forwarding shims at `public/install` and `public/link` pointing to `https://shll.ai/{install,link}`, remove deploy-time upstream fetch / `check-install.mjs` / static-binary `/link` bootstrapper sections, and note `public/install` is committed rather than gitignored.
- `conventions/help-collection`: (modify) Remove Consumer #5 (`versions.json`); update the `refresh-help.yml` pull mechanism from Homebrew tap-trust + `brew install` (`slug:formula:binary` triples) to `curl -fsSL https://shll.ai/install | sh -s -- --no-shell-setup --no-agent-setup` (`slug:binary` pairs).
- `conventions/redirect-map`: (modify) Update `check-shll-ai-redirects.mjs` clause `(d)` documentation now that `sahil87/shll` owns `shll.ai`'s `keep` files directly and `hexokit-site` no longer emits `dist/versions.json`.
- `conventions/versions-manifest`: (remove) `/versions.json` and `versions-policy.json` moved to `sahil87/shll` (`https://shll.ai/versions.json`); `hexokit-site` no longer builds or serves a version manifest.

## Impact

- **Workflows**: `.github/workflows/deploy.yml`, `.github/workflows/refresh-help.yml` (CI workflow `.github/workflows/ci.yml` runs the updated tests and redirect checker without needing structural changes).
- **Repo root**: delete `versions-policy.json`; edit `.gitignore`.
- **Live site (`sites/astro-starlight-terminal1/`)**:
  - `src/pages/versions.json.ts` (delete), `src/lib/versions-manifest.ts` (delete), `src/pages/llms.txt.ts` (edit)
  - `public/install` (create), `public/link` (replace)
  - `src/lib/landing-data.ts` (edit), `src/components/InstallOneLiner.astro` (edit), `src/content/docs/toolkit/install.md` (edit)
  - `scripts/versions-manifest.test.mjs` (delete), `scripts/check-install.mjs` (delete), `scripts/check-install.test.mjs` (delete), `scripts/fixtures/install-upstream.sh` (delete)
  - `scripts/link-endpoint.test.mjs` (replace with forwarding-shim tests), `scripts/landing-data.test.mjs` (edit), `scripts/check-shll-ai-redirects.mjs` (edit)
  - Site-local memory `sites/astro-starlight-terminal1/docs/memory/site/landing-page.md` (update `#install` command & footer `versions.json` URL).
- **Out of scope**:
  - Mechanically synced upstream files (`content/**`, `help/**`) — refreshed by scheduled pullers, never hand-edited.
  - `src/lib/tool-roster.mjs` / `src/lib/tool-slugs.ts` / `scripts/tool-roster.test.mjs` (`formula` metadata stays untouched).
  - Historical specs (`docs/specs/versions-manifest-contract.md`, `docs/specs/shll-ai-redirect-map-contract.md`) — human-curated pre-implementation specs; only `docs/memory/` is hydrated by fab.
  - Deferred shim removal (Plan step C1, ~1 month post-cutover).

## Open Questions

None — all design decisions are locked in the plan doc (`/home/sahil/code/sahil87/hexokit/fab/plans/sahil/26-12-17-shll-ai-plumbing-and-tap-retirement.md`).

## Assumptions

| # | Grade | Decision | Rationale | Scores |
|---|-------|----------|-----------|--------|
| 1 | Certain | Delete `versions-policy.json`, `src/pages/versions.json.ts`, `src/lib/versions-manifest.ts`, and `scripts/versions-manifest.test.mjs` so `hexokit.com/versions.json` returns 404 | Locked by plan § Decisions Already Taken & W1.1; deployed `shll` binaries fall back to `https://shll.ai/versions.json` on 404 | S:95 R:85 A:95 D:95 |
| 2 | Certain | Replace `public/install` and `public/link` with the exact frozen 4-line POSIX forwarding shims to `https://shll.ai/{install,link}`, delete `scripts/check-install.{mjs,test.mjs}` + `scripts/fixtures/install-upstream.sh`, drop fetch/check steps from `deploy.yml`, and un-ignore `sites/*/public/install` in `.gitignore` | Locked by plan § Decisions Already Taken & W1.2; un-ignoring `public/install` is required to commit the static shim | S:95 R:90 A:95 D:95 |
| 3 | Certain | Switch `.github/workflows/refresh-help.yml` off Linuxbrew to the `https://shll.ai/install` direct installer (`--no-shell-setup --no-agent-setup`) with step-scoped `GITHUB_TOKEN`, prepending `$HOME/.local/share/shll/bin` to `PATH`, and looping over `slug:binary` pairs for `<binary> help-dump` | Locked by plan § Decisions Already Taken & W1.3; preserves per-tool capture isolation, Zod validation gate, deploy dispatch, and 7-day staleness gate | S:95 R:85 A:95 D:95 |
| 4 | Certain | Update `scripts/check-shll-ai-redirects.mjs` clause `(d)` to stop requiring `dist/versions.json` in `hexokit-site`'s build output (asserting instead that `dist/versions.json` is absent and `map.keep` entries are excluded from `map.redirects`), while keeping `KEEP_ON_SHLL_AI` intact in `src/lib/shll-ai-redirects.ts` | Required for `ci.yml`'s post-build redirect checker to pass once `/versions.json` is deleted; matches plan § P1 where `sahil87/shll` owns `keep` files locally | S:85 R:90 A:95 D:90 |
| 5 | Confident | Update the landing footer's `versions.json` link in `src/lib/landing-data.ts` (`FOOTER_LINKS`) to `https://shll.ai/versions.json` instead of removing the 6th link | Eliminates a dead `/versions.json` 404 link (Constitution § External Links) while preserving the six-link footer layout and discoverability; trivially reversible | S:55 R:90 A:75 D:65 |
| 6 | Confident | Update site-authored install copy (`landing-data.ts` `INSTALL_LINES`, `InstallOneLiner.astro`, `toolkit/install.md`, `llms.txt.ts`) to point to `https://shll.ai/install` with direct-download prose, leaving synced `content/**` and `help/**` untouched | Plan W1.2 recommends updating landing/docs copy to `https://shll.ai/install`; Constitution § Tool-Page Depth prohibits hand-editing pulled upstream prose | S:65 R:90 A:80 D:65 |
| 7 | Certain | Replace `scripts/link-endpoint.test.mjs`'s old static-bootstrapper suite with offline forwarding-shim tests covering both `public/install` and `public/link` (syntax, `main "$@"` anchor, URL + arg passthrough with stubbed `curl`, fail-closed on curl failure) | The old bootstrapper moved canonically to `sahil87/shll` (`scripts/link.sh`) in P1; keeping old assertions would break `node --test scripts/*.test.mjs` | S:85 R:90 A:95 D:90 |
| 8 | Confident | Keep `formula` metadata on `ToolRecord` in `src/lib/tool-roster.mjs` and `scripts/tool-roster.test.mjs` untouched in W1 | Not called out in W1; leaving it avoids unrelated churn outside W1 scope | S:55 R:90 A:80 D:65 |

8 assumptions (5 certain, 3 confident, 0 tentative, 0 unresolved).
