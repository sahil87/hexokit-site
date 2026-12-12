# Intake: Landing Copy and `xk` Update

**Change**: 261212-7jew-landing-copy-and-xk-update
**Created**: 2026-12-12

## Origin

> Understand what all changes happened in hexokit since this website was last released. Do a study on what all can be updated on teh website - esp the home page. For eg: The method mentioned about install via brew - that line is outdated - it can be deleted.
> Do teh following first: Part 2 - 1,2,3,4 (screenshots not now, later). Then send a PR. Then Part 3 - 1, 2, 3, 4, 5, 6, 7. Then another PR.

Initiated via `/fab-discuss`. In the study we audited all changes in `sahil87/hexokit` and the toolkit since September 2026 and identified four homepage areas to update in this first PR (leaving screenshot recaptures out of scope for now, and scheduling the non-homepage updates for the second PR).

## Why

1. **Outdated `brew install sahil87/tap/hexokit` line in `#install`**: Under `install-composition` Policy B and `shll`'s unified bootstrap (`curl -fsSL hexokit.com/install | sh`), the toolkit installs as a whole (bootstrapping Homebrew headlessly if missing, trusting and installing all formulas, and wiring shell + agent hooks). The second install block (`brew install sahil87/tap/hexokit`) is obsolete and contradicts the heading *"One line, then you are in"*.
2. **CLI short name flipped from `rk` to `xk`**: In `sahil87/hexokit` (#1349), all user-facing UI and documentation switched from `rk <verb>` to `xk <verb>` (`xk riff`, `xk doctor`, `xk cron`, `xk operator`, `xk code`, `xk present`, `xk desktop install`, `xk desktop update`). The homepage still renders `rk` across all feature cards, the install note, and the desktop block.
3. **Feature card copy & links lagged behind `gig` and operator docs**:
   - Card 2 (*"Waiting, working, idle — at a glance"*) still says *"Claude Code, Codex, Gemini CLI and Copilot CLI report in after a one-time setup"*, whereas the install script now wires agent hooks automatically and `gig` supports 8 agent CLIs out of the box (adding Pi, Kimi, OpenCode, Antigravity).
   - Card 7 (*"The operator drops in from any tab"*) links to `/docs/cron-schedule-kinds/` (duplicating Card 5) instead of `/docs/skill/operator/`.
4. **Desktop section (`#desktop`) still reads as macOS-only**: The desktop app (`xk desktop install` / `xk desktop update`) ships on both macOS (DMG) and Linux (AppImage), and connects to the local machine (`This Machine` / `This Mac`), over SSH, or via URL.

## What Changes

### 1. Install Section (`#install` in `src/lib/landing-data.ts` and `src/pages/index.astro`)

- In `sites/astro-starlight-terminal1/src/lib/landing-data.ts`:
  - Remove `'brew install sahil87/tap/hexokit'` from `INSTALL_LINES` so it contains only:
    ```ts
    export const INSTALL_LINES = [
      'curl -fsSL hexokit.com/install | sh',
    ] as const;
    ```
- In `sites/astro-starlight-terminal1/src/pages/index.astro`:
  - Replace the two-line comparison note with:
    ```astro
    <p class="landing-note">
      Installs HexoKit and the whole <a href="/toolkit/install/">toolkit</a>, and wires your
      shell and agent hooks.
    </p>
    <p class="landing-note">
      Needs tmux 3.4 or newer. Run <code>xk doctor</code> if anything looks wrong.
    </p>
    ```

### 2. CLI Command Prefix `rk` → `xk` (`src/lib/landing-data.ts`, `src/pages/index.astro`, `scripts/landing-data.test.mjs`)

- In `sites/astro-starlight-terminal1/src/lib/landing-data.ts`:
  - Update `DESKTOP_COMMANDS` to `['xk desktop install', 'xk desktop update'] as const`.
  - Update Card 3 copy: ``'`xk riff` gives an agent its own git worktree and tmux window. `xk riff -N 3` starts three.'``
  - Update Card 5 copy: ``'`xk cron` wakes an agent on a schedule. `xk operator` keeps watch and pings your phone.'``
  - Update Card 6 copy: ``'Open an editor with `xk code`, a web page your agent writes with `xk present`, or the machine’s own screen.'``
- In `sites/astro-starlight-terminal1/scripts/landing-data.test.mjs`:
  - Update command token extraction (`xkVerbsIn` / `cliVerbsIn` matching ``/`(?:xk|rk) ([a-z][\w-]*)/g``) so every backticked `xk <verb>` (and any `rk <verb>`) in landing copy is verified against `help/hexokit.json` `root.commands[].name`.
  - Update the `INSTALL_LINES` assertion to expect `['curl -fsSL hexokit.com/install | sh']`.

### 3. Feature Cards (`#features` in `src/lib/landing-data.ts`)

- **Card 2 (`Waiting, working, idle — at a glance`)**:
  - Update `copy` from `'Every window running an agent says which. Claude Code, Codex, Gemini CLI and Copilot CLI report in after a one-time setup.'` to:
    `'Every window running an agent says which. Claude Code, Codex, Gemini, Copilot, Pi, Kimi and OpenCode report in out of the box.'`
- **Card 7 (`The operator drops in from any tab`)**:
  - Update `href` from `'/docs/cron-schedule-kinds/'` to `'/docs/skill/operator/'`.

### 4. Desktop Section (`#desktop` in `src/pages/index.astro`)

- In `sites/astro-starlight-terminal1/src/pages/index.astro`:
  - Update the desktop body paragraph from `"It connects to this Mac, to another over SSH, or to any URL, and it starts and stops nothing on its own. Your tmux sessions outlive it."` to:
    `"It connects to this machine, to another over SSH, or to any URL, and it starts and stops nothing on its own. Your tmux sessions outlive it."`
  - Update the desktop `.landing-note` from `"Install from the CLI. A downloaded DMG trips Gatekeeper; this one does not."` to:
    `"For macOS and Linux. Install from the CLI. On macOS, a downloaded DMG trips Gatekeeper; this one does not."`

## Affected Memory

- `conventions/tool-page-rubric`: (modify) Update the landing page `#install` and `xk` CLI command notes to reflect the single `curl` install line and `xk` command prefix on the landing page.

## Impact

- `sites/astro-starlight-terminal1/src/lib/landing-data.ts`
- `sites/astro-starlight-terminal1/src/pages/index.astro`
- `sites/astro-starlight-terminal1/scripts/landing-data.test.mjs`
- `sites/astro-starlight-terminal1/docs/memory/site/landing-page.md`
- `docs/memory/conventions/tool-page-rubric.md`

## Open Questions

None.

## Assumptions

| # | Grade | Decision | Rationale | Scores |
|---|-------|----------|-----------|--------|
| 1 | Certain | Delete `brew install sahil87/tap/hexokit` from `INSTALL_LINES` and keep only `curl -fsSL hexokit.com/install \| sh` | Explicitly requested by the user and aligned with `install-composition` Policy B. | S:95 R:95 A:95 D:95 |
| 2 | Certain | Switch homepage CLI command examples from `rk` to `xk` and validate `xk <verb>` in `landing-data.test.mjs` | Matches `sahil87/hexokit` #1349 and explicitly requested by the user (Part 2 item 2). | S:95 R:95 A:95 D:95 |
| 3 | Certain | Update Card 2 agent list/setup phrasing, point Card 7 at `/docs/skill/operator/`, and update `#desktop` for macOS + Linux | Explicitly requested by the user (Part 2 items 3 and 4); screenshots deferred per user instruction. | S:95 R:95 A:90 D:90 |

3 assumptions (3 certain, 0 confident, 0 tentative, 0 unresolved).
