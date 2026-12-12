# Intake: Site-Wide `xk`, Install, and Sidebar Updates

**Change**: 261212-8528-site-xk-install-sidebar-updates
**Created**: 2026-12-12

## Origin

> Understand what all changes happened in hexokit since this website was last released. Do a study on what all can be updated on teh website - esp the home page. For eg: The method mentioned about install via brew - that line is outdated - it can be deleted.
> Do teh following first: Part 2 - 1,2,3,4 (screenshots not now, later). Then send a PR. Then Part 3 - 1, 2, 3, 4, 5, 6, 7. Then another PR.

Initiated via `/fab-discuss` as the second PR following PR #25 (`261212-7jew-landing-copy-and-xk-update`). This change implements all 7 items of Part 3 from the audit: unifying `InstallOneLiner.astro` onto the whole-toolkit bootstrap, removing retired per-tool install instructions from `/toolkit/install/`, updating `/desktop/` for macOS + Linux and `xk desktop`, updating `/docs/` overview and companion tool overviews (`/gig/`, `/tu/`, `/hop/`) plus toolkit workflow/philosophy pages, mapping the 3 unmapped `docs/site/` pages in `sidebar-map.mjs`, and refreshing the pulled `content/hexokit/**` slice for the `xk` documentation sweep.

## Why

1. **`InstallOneLiner.astro` emits deprecated `sh -s -- <tool>` flags**: `shll`'s `scripts/install.sh` now installs the toolkit as a whole and prints `note: tool names are ignored — the toolkit installs as a whole` when positional tool names are passed. `InstallOneLiner.astro` still appends `-s -- <tool>` for `idea`, `wt`, `tu`, and `hop`.
2. **`/toolkit/install/` documents retired per-tool and per-formula install paths**: `src/content/docs/toolkit/install.md` still has a `## Per-tool install` section recommending `sh -s -- hexokit` and `brew trust ... && brew install ...`, and its `## Optional: HexoKit agent state` section still says `(v1: Claude Code)` and `rk agent setup`.
3. **`/desktop/` is macOS-only and uses `rk desktop`**: `src/content/docs/desktop.md` describes the desktop app as macOS-only, uses `rk desktop`, and links to the old `#desktop-app-macos` anchor instead of `#desktop-app`.
4. **`/docs/` overview and toolkit pages still use `rk` and outdated tool counts**:
   - `tools/hexokit/overview.mdx` uses `rk riff` / `rk serve` and omits `gig` and `fab-kit` in `## How it fits`.
   - `tools/gig/overview.mdx` lists only 4 agent CLIs (`claude`, `codex`, `agy`, `kimi`) instead of the 8 supported CLIs (`claude`, `codex`, `gemini`, `copilot`, `pi`, `kimi`, `opencode`, `agy`).
   - `tools/tu/overview.mdx` lists only 3 tools (`Claude Code, Codex, OpenCode`) instead of the 12 supported sources.
   - `tools/hop/overview.mdx` tells users to run `shll shell-setup` (renamed to `shll setup shell` and already run by the installer).
   - `toolkit/daily-flow.md` and `toolkit/new-change.md` use `rk riff` instead of `xk riff`.
   - `toolkit/philosophy.md` claims *"No telemetry without a flag"*, conflicting with the documented opt-out daily telemetry (`shll telemetry` / `xk telemetry` at `/docs/telemetry/`).
5. **Three pulled `docs/site/` pages are unmapped in `sidebar-map.mjs`**: `content/hexokit/site/skill/conductor.md`, `content/gig/site/clis.md`, and `content/shll/site/standards/pr-evidence.md` trigger build warnings and land in trailing `"More"` groups.
6. **Pulled `content/hexokit/**` predates `sahil87/hexokit` #1349**: Re-running the README and `docs/site/` extraction for `hexokit` updates `/docs/readme/` and `/docs/**` to use `xk` and `HexoKit`.

## What Changes

### 1. `InstallOneLiner.astro` (`sites/astro-starlight-terminal1/src/components/InstallOneLiner.astro`)

- Remove `SUBSET_TOOLS` and the `-s -- ${tool}` branch.
- Render `curl -fsSL https://hexokit.com/install | sh` for every tool (with `shll` keeping the second line `exec $SHELL # reload your shell`), and render one unified note:
  ```astro
  <p class="install-one-liner-note">
    Installs the whole <code>shll</code> toolkit via Homebrew and wires your
    shell and agent hooks. See the <a href="/toolkit/install/">full install guide</a>.
  </p>
  ```

### 2. `/toolkit/install/` (`sites/astro-starlight-terminal1/src/content/docs/toolkit/install.md`)

- Remove the `(Only want some of the tools? See Per-tool install.)` parenthetical and remove the `## Per-tool install` section.
- Update `## Optional: HexoKit agent state` to describe `shll setup agent` placing the `shll-toolkit` skill in `~/.agents/skills/` (and `~/.claude/skills/` when `claude` is on `PATH`) and delegating to `xk agent setup` (which wires hooks via `gig` for allinstalled agent CLIs).
- Update `## Update` (`shll update`) to note that it installs any missing roster tools, upgrades installed tools, and refreshes placed agent skills (or takes tool names like `shll update hop wt`).

### 3. `/desktop/` (`sites/astro-starlight-terminal1/src/content/docs/desktop.md`)

- Update title/description/body to cover **macOS and Linux**.
- Switch CLI commands from `rk desktop` to `xk desktop` (`xk desktop install`, `xk desktop update`, `xk desktop status`).
- Update the install guide anchor from `/docs/install/#desktop-app-macos` to `/docs/install/#desktop-app`.

### 4. `/docs/` Overview (`sites/astro-starlight-terminal1/src/content/docs/tools/hexokit/overview.mdx`)

- Update `rk riff` → `xk riff` and `rk serve` → `xk serve`.
- Expand `## How it fits` to link **[fab-kit](/fab-kit/)**, **[gig](/gig/)**, **[wt](/wt/)**, and **[tu](/tu/)**.

### 5. Companion Overviews & Toolkit Pages

- **`src/content/docs/tools/gig/overview.mdx`**: Update the out-of-the-box CLI list to all eight (`claude`, `codex`, `gemini`, `copilot`, `pi`, `kimi`, `opencode`, and `agy`).
- **`src/content/docs/tools/tu/overview.mdx`**: Update frontmatter `description` and lead prose to reflect tracking across Claude Code, Codex, Gemini, Copilot, Pi, Kimi, OpenCode, and five more agent CLIs (12 total).
- **`src/content/docs/tools/hop/overview.mdx`**: Replace `shll shell-setup` with `exec $SHELL # reload so hop's shell wrapper takes effect` (since `<InstallOneLiner>` already runs `shll setup shell`).
- **`src/content/docs/toolkit/daily-flow.md` & `src/content/docs/toolkit/new-change.md`**: Replace `rk riff` with `xk riff`.
- **`src/content/docs/toolkit/philosophy.md`**: Update the agent list under `No SDK lock-in` and update the third bullet under `## What we refuse to do` to accurately describe transparent, opt-out usage telemetry (`shll telemetry disable` / `DO_NOT_TRACK=1`, documented at `/docs/telemetry/`) alongside local `tu` cost data.
- **`fab/project/context.md`**: Note `xk` as the short CLI command alongside `rk`.

### 6. Sidebar Map (`sites/astro-starlight-terminal1/src/lib/sidebar-map.mjs` and `scripts/sidebar-map.test.mjs`)

- In `SIDEBAR_MAP.hexokit.pages`: add `{ path: 'skill/conductor', section: 'agents', label: 'Conductor' }` after `skill/operator`.
- In `SIDEBAR_MAP.gig`: map `{ path: 'clis', label: 'Supported agent CLIs' }` via `companionPages([{ path: 'clis', label: 'Supported agent CLIs' }], { workflows: false })`.
- In `SIDEBAR_MAP.shll.pages`: add `{ path: 'standards/pr-evidence', section: 'standards', label: 'pr-evidence' }`.
- In `scripts/sidebar-map.test.mjs`: update the `gig` live-tree test to pass `[page('install'), page('clis'), page('skill')]`.

### 7. Refresh Pulled `content/hexokit/**` Slice

- Run `node scripts/extract-readme-cli.mjs hexokit /home/sahil/code/sahil87/hexokit/README.md --out ../../content/hexokit/README.md` and `node scripts/extract-docs-site-cli.mjs hexokit /home/sahil/code/sahil87/hexokit/docs/site` from `sites/astro-starlight-terminal1` to sync the `xk` and `HexoKit` documentation update from `sahil87/hexokit`.

## Affected Memory

- `conventions/tool-page-rubric`: (modify) Update `InstallOneLiner.astro` from three render classes to the unified whole-toolkit one-liner, and update the `xk` vs `rk` CLI naming rule.
- `conventions/docs-site-tree`: (modify) Note the mapped `skill/conductor`, `gig/clis`, and `shll/standards/pr-evidence` sidebar entries.

## Impact

- `sites/astro-starlight-terminal1/src/components/InstallOneLiner.astro`
- `sites/astro-starlight-terminal1/src/content/docs/desktop.md`
- `sites/astro-starlight-terminal1/src/content/docs/toolkit/{install,daily-flow,new-change,philosophy}.md`
- `sites/astro-starlight-terminal1/src/content/docs/tools/{hexokit,gig,tu,hop}/overview.mdx`
- `sites/astro-starlight-terminal1/src/lib/sidebar-map.mjs`
- `sites/astro-starlight-terminal1/scripts/sidebar-map.test.mjs`
- `content/hexokit/**`
- `fab/project/context.md`
- `docs/memory/conventions/{tool-page-rubric,docs-site-tree}.md`

## Open Questions

None.

## Assumptions

| # | Grade | Decision | Rationale | Scores |
|---|-------|----------|-----------|--------|
| 1 | Certain | Unify `InstallOneLiner.astro` on the bare whole-toolkit `curl -fsSL https://hexokit.com/install \| sh` command (keeping `exec $SHELL` on `shll`) | `install.sh` now ignores tool arguments and installs the whole toolkit; explicitly requested as Part 3 item 1. | S:95 R:95 A:95 D:95 |
| 2 | Certain | Update `/toolkit/install/`, `/desktop/`, `/docs/`, companion overviews, and toolkit workflow/philosophy pages for `xk`, Linux desktop, 8 `gig` CLIs, 12 `tu` sources, and `sidebar-map.mjs` | Explicitly requested as Part 3 items 2–6. | S:95 R:95 A:95 D:95 |
| 3 | Certain | Refresh `content/hexokit/**` from `sahil87/hexokit` using the site's extraction CLIs | Explicitly requested as Part 3 item 7 so `/docs/readme/` and `/docs/**` reflect the `xk` sweep. | S:95 R:95 A:95 D:95 |

3 assumptions (3 certain, 0 confident, 0 tentative, 0 unresolved).
