# Plan: Landing Copy and `xk` Update

**Change**: 261212-7jew-landing-copy-and-xk-update
**Intake**: `intake.md`

## Requirements

### Landing Page (`/`): Install, CLI Commands, Feature Cards, and Desktop Section

#### R1: Single-line whole-toolkit install on `/`
`INSTALL_LINES` in `sites/astro-starlight-terminal1/src/lib/landing-data.ts` MUST contain only `'curl -fsSL hexokit.com/install | sh'`, removing `'brew install sahil87/tap/hexokit'`. The `#install` section in `sites/astro-starlight-terminal1/src/pages/index.astro` SHALL describe the single line as installing HexoKit and the whole `/toolkit/install/` and wiring shell and agent hooks, and SHALL reference `xk doctor` in its troubleshooting note.

- **GIVEN** `src/lib/landing-data.ts` and `src/pages/index.astro`
- **WHEN** the `#install` section is inspected
- **THEN** `INSTALL_LINES` has exactly one entry (`'curl -fsSL hexokit.com/install | sh'`), the note links `/toolkit/install/`, and the troubleshooting note names `xk doctor`

#### R2: Canonical `xk` CLI prefix on `/` and contract test validation
All CLI command examples in `sites/astro-starlight-terminal1/src/lib/landing-data.ts` and `sites/astro-starlight-terminal1/src/pages/index.astro` MUST use `xk` (`xk riff`, `xk riff -N 3`, `xk cron`, `xk operator`, `xk code`, `xk present`, `xk desktop install`, `xk desktop update`, `xk doctor`). `sites/astro-starlight-terminal1/scripts/landing-data.test.mjs` MUST validate every backticked `xk <verb>` (and `rk <verb>`) token in landing copy against `help/hexokit.json` `root.commands[].name`.

- **GIVEN** `src/lib/landing-data.ts` and `scripts/landing-data.test.mjs`
- **WHEN** `node --test scripts/landing-data.test.mjs` runs
- **THEN** every backticked `xk <verb>` token and `DESKTOP_COMMANDS` entry resolves in `help/hexokit.json` and the test suite passes

#### R3: Updated feature card copy and operator link
In `sites/astro-starlight-terminal1/src/lib/landing-data.ts`, Card 2 (`Waiting, working, idle — at a glance`) MUST state `'Every window running an agent says which. Claude Code, Codex, Gemini, Copilot, Pi, Kimi and OpenCode report in out of the box.'`, and Card 7 (`The operator drops in from any tab`) MUST link to `'/docs/skill/operator/'`.

- **GIVEN** `FEATURES` in `src/lib/landing-data.ts`
- **WHEN** Cards 2 and 7 are inspected
- **THEN** Card 2 carries the updated multi-agent out-of-the-box copy and Card 7 has `href: '/docs/skill/operator/'`

#### R4: Desktop section covers macOS and Linux
In `sites/astro-starlight-terminal1/src/pages/index.astro`, the `#desktop` section MUST say `"It connects to this machine, to another over SSH, or to any URL, and it starts and stops nothing on its own. Your tmux sessions outlive it."` and its `.landing-note` MUST say `"For macOS and Linux. Install from the CLI. On macOS, a downloaded DMG trips Gatekeeper; this one does not."`.

- **GIVEN** `src/pages/index.astro` `#desktop`
- **WHEN** the desktop section copy and note are inspected
- **THEN** they reflect macOS and Linux support and use `DESKTOP_COMMANDS` (`xk desktop install`, `xk desktop update`)

### Non-Goals

- Regenerating or replacing `public/screenshots/hexokit-*.webp` — explicitly deferred by the user.
- Updating non-homepage pages (`InstallOneLiner.astro`, `/toolkit/*`, `/desktop/`, tool overviews, `sidebar-map.mjs`) — scheduled for the second PR.

## Tasks

### Phase 1: Core Implementation

- [x] T001 Update `INSTALL_LINES`, `DESKTOP_COMMANDS`, and `FEATURES` in `sites/astro-starlight-terminal1/src/lib/landing-data.ts` <!-- R1, R2, R3 -->
- [x] T002 Update `#install` and `#desktop` copy in `sites/astro-starlight-terminal1/src/pages/index.astro` <!-- R1, R2, R4 -->
- [x] T003 Update `sites/astro-starlight-terminal1/scripts/landing-data.test.mjs` and `sites/astro-starlight-terminal1/docs/memory/site/landing-page.md` for the single install line, `xk` command prefix, and updated feature cards/desktop copy <!-- R1, R2, R3, R4 -->

## Acceptance

### Functional Completeness

- [x] A-001 R1: `INSTALL_LINES` in `src/lib/landing-data.ts` contains only `'curl -fsSL hexokit.com/install | sh'` and `src/pages/index.astro` `#install` renders the updated note and `xk doctor`
- [x] A-002 R2: All CLI invocations on `/` use `xk` and `scripts/landing-data.test.mjs` checks backticked `xk <verb>` tokens against `help/hexokit.json`
- [x] A-003 R3: Card 2 copy lists the expanded agent set (`Claude Code, Codex, Gemini, Copilot, Pi, Kimi and OpenCode report in out of the box.`) and Card 7 links `/docs/skill/operator/`
- [x] A-004 R4: `src/pages/index.astro` `#desktop` describes connecting to `this machine` and notes `For macOS and Linux.`

### Scenario Coverage

- [x] A-005 R2: `node --test scripts/*.test.mjs` and `pnpm build` in `sites/astro-starlight-terminal1` pass with zero errors

### Code Quality

- [x] A-006 Pattern consistency: Changes follow the existing structure and style of `landing-data.ts`, `index.astro`, and `landing-data.test.mjs`
- [x] A-007 No unnecessary duplication: Existing helpers and data exports reused without duplication

## Notes

- Check items as you review: `- [x]`
- All acceptance items must pass before `/fab-continue` (hydrate)
- If an item is not applicable, mark checked and prefix with **N/A**: `- [x] A-NNN **N/A**: {reason}`

## Deletion Candidates

- None — this change adds new functionality without making existing code redundant

## Assumptions

0 assumptions.
