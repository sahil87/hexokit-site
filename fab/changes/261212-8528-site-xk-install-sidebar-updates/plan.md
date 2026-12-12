# Plan: Site-Wide `xk`, Install, and Sidebar Updates

**Change**: 261212-8528-site-xk-install-sidebar-updates
**Intake**: `intake.md`

## Requirements

### Install & Desktop Surfaces

#### R1: Unified whole-toolkit `InstallOneLiner.astro` and `/toolkit/install/`
`sites/astro-starlight-terminal1/src/components/InstallOneLiner.astro` MUST emit the bare `'curl -fsSL https://hexokit.com/install | sh'` one-liner for every roster tool (appending `'exec $SHELL # reload your shell'` only for `shll`), without any `-s -- <tool>` subset branch, and MUST render one unified note linking `/toolkit/install/`. `sites/astro-starlight-terminal1/src/content/docs/toolkit/install.md` MUST remove the retired `## Per-tool install` section, update `## Optional: HexoKit agent state` for `shll-toolkit` skill placement and `xk agent setup` hook delegation across all installed agent CLIs, and update `## Update` for `shll update`'s missing-tool repair and skill refresh.

- **GIVEN** `InstallOneLiner.astro` and `toolkit/install.md`
- **WHEN** the component and install guide are inspected and built
- **THEN** no `-s -- <tool>` or per-formula `brew install` instructions remain on `InstallOneLiner.astro` or `toolkit/install.md`

#### R2: `/desktop/` covers macOS and Linux with `xk desktop`
`sites/astro-starlight-terminal1/src/content/docs/desktop.md` MUST describe the HexoKit desktop app for both macOS and Linux, use `xk desktop install`, `xk desktop update`, and `xk desktop status`, and link to `/docs/install/#desktop-app`.

- **GIVEN** `src/content/docs/desktop.md`
- **WHEN** the page is inspected
- **THEN** it names macOS and Linux, uses `xk desktop`, and links `/docs/install/#desktop-app`

### Tool Overviews & Toolkit Pages

#### R3: Updated `/docs/`, `/gig/`, `/tu/`, `/hop/` overviews and toolkit workflow/philosophy pages
- `src/content/docs/tools/hexokit/overview.mdx` MUST use `xk riff` and `xk serve` and link `fab-kit`, `gig`, `wt`, and `tu` under `## How it fits`.
- `src/content/docs/tools/gig/overview.mdx` MUST list the 8 out-of-the-box agent CLIs (`claude`, `codex`, `gemini`, `copilot`, `pi`, `kimi`, `opencode`, `agy`).
- `src/content/docs/tools/tu/overview.mdx` MUST describe tracking across Claude Code, Codex, Gemini, Copilot, Pi, Kimi, OpenCode, and five more agent CLIs.
- `src/content/docs/tools/hop/overview.mdx` MUST replace `shll shell-setup` with `exec $SHELL`.
- `src/content/docs/toolkit/daily-flow.md` and `src/content/docs/toolkit/new-change.md` MUST use `xk riff`.
- `src/content/docs/toolkit/philosophy.md` MUST update its `## What we refuse to do` section for the expanded agent roster and transparent opt-out usage telemetry (`/docs/telemetry/`, `shll telemetry disable`, `DO_NOT_TRACK=1`).
- `fab/project/context.md` MUST note `xk` as the short CLI command alongside `rk`.

- **GIVEN** the updated overviews and toolkit pages
- **WHEN** `just verify` runs
- **THEN** all pages build cleanly and all CLI references match `help/*.json`

### Sidebar Map & Pulled HexoKit Content

#### R4: Map `skill/conductor`, `gig/clis`, and `shll/standards/pr-evidence` in `sidebar-map.mjs`
`sites/astro-starlight-terminal1/src/lib/sidebar-map.mjs` MUST place `skill/conductor` under `hexokit` (`agents` section), `clis` under `gig` (`main` section), and `standards/pr-evidence` under `shll` (`standards` section), and `sites/astro-starlight-terminal1/scripts/sidebar-map.test.mjs` MUST update the `gig` live-tree test so `pnpm build` emits zero `::warning::sidebar-map:` lines.

- **GIVEN** `src/lib/sidebar-map.mjs` and `scripts/sidebar-map.test.mjs`
- **WHEN** `node --test scripts/sidebar-map.test.mjs` and `pnpm build` run
- **THEN** all tests pass and zero `::warning::sidebar-map:` lines are emitted

#### R5: Refresh `content/hexokit/**` from `sahil87/hexokit`
`content/hexokit/README.md` and `content/hexokit/site/**` MUST be re-extracted from `sahil87/hexokit` via `scripts/extract-readme-cli.mjs` and `scripts/extract-docs-site-cli.mjs` so `/docs/readme/` and `/docs/**` reflect the `xk` and `HexoKit` documentation sweep.

- **GIVEN** `content/hexokit/**`
- **WHEN** extracted and built via `pnpm build`
- **THEN** `/docs/readme/` and `/docs/**` render the updated `xk` command prose

## Tasks

### Phase 1: Core Implementation

- [x] T001 Update `sites/astro-starlight-terminal1/src/components/InstallOneLiner.astro` and `sites/astro-starlight-terminal1/src/content/docs/toolkit/install.md` <!-- R1 -->
- [x] T002 Update `sites/astro-starlight-terminal1/src/content/docs/desktop.md` and `sites/astro-starlight-terminal1/src/content/docs/tools/hexokit/overview.mdx` <!-- R2, R3 -->
- [x] T003 Update `sites/astro-starlight-terminal1/src/content/docs/tools/{gig,tu,hop}/overview.mdx`, `sites/astro-starlight-terminal1/src/content/docs/toolkit/{daily-flow,new-change,philosophy}.md`, and `fab/project/context.md` <!-- R3 -->
- [x] T004 Update `sites/astro-starlight-terminal1/src/lib/sidebar-map.mjs` and `sites/astro-starlight-terminal1/scripts/sidebar-map.test.mjs` <!-- R4 -->
- [x] T005 Refresh `content/hexokit/README.md` and `content/hexokit/site/**` using `scripts/extract-readme-cli.mjs` and `scripts/extract-docs-site-cli.mjs` <!-- R5 -->

## Acceptance

### Functional Completeness

- [x] A-001 R1: `InstallOneLiner.astro` emits the whole-toolkit curl command for every tool (`exec $SHELL` appended only for `shll`) and `toolkit/install.md` has no `## Per-tool install` section
- [x] A-002 R2: `src/content/docs/desktop.md` covers macOS and Linux, uses `xk desktop`, and links `/docs/install/#desktop-app`
- [x] A-003 R3: `tools/{hexokit,gig,tu,hop}/overview.mdx`, `toolkit/{daily-flow,new-change,philosophy}.md`, and `fab/project/context.md` reflect `xk`, 8 `gig` CLIs, 12 `tu` sources, `exec $SHELL`, and transparent opt-out telemetry
- [x] A-004 R4: `sidebar-map.mjs` maps `skill/conductor`, `gig/clis`, and `shll/standards/pr-evidence`, and `pnpm build` emits zero `::warning::sidebar-map:` lines
- [x] A-005 R5: `content/hexokit/README.md` and `content/hexokit/site/**` are refreshed with the `xk` documentation sweep

### Scenario Coverage

- [x] A-006 R4: `just verify` (`validate-help.mjs`, `node --test scripts/*.test.mjs`, and `pnpm build`) passes with zero errors and zero `sidebar-map` warnings

### Code Quality

- [x] A-007 Pattern consistency: Changes follow the existing conventions of `InstallOneLiner.astro`, `sidebar-map.mjs`, and the MDX/Markdown docs
- [x] A-008 No unnecessary duplication: Shared constants and helpers reused cleanly

## Notes

- Check items as you review: `- [x]`
- All acceptance items must pass before `/fab-continue` (hydrate)
- If an item is not applicable, mark checked and prefix with **N/A**: `- [x] A-NNN **N/A**: {reason}`

## Deletion Candidates

- None — this change adds new functionality without making existing code redundant

## Assumptions

0 assumptions.
