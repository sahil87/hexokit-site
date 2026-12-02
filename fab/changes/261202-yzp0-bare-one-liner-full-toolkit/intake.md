# Intake: Bare one-liner installs the full toolkit

**Change**: 261202-yzp0-bare-one-liner-full-toolkit
**Created**: 2026-12-02

## Origin

> Execute step S1 (Bare one-liner installs the full toolkit) of the plan at
> `/Users/sahil/code/sahil87/hexokit/fab/plans/sahil/26-12-02-install-and-autostart-fixes.md`.
> Read the whole plan first (Decisions and Rules bind you), then implement only the S1 Brief.

One-shot invocation against a written plan doc. The plan ("Install and autostart fixes — from the
machine-setup todo list", written 2026-12-02 from a `/fab-discuss` session in the hexokit repo) triages
14 items from lifetracker's `hexokit_todo.md` across four repos. **S1 is the only hexokit-site step**;
it has no dependencies and starts immediately. The sibling steps H1 (hexokit install docs + recover
page) and X1 (shll install prose) make the same wording change in their own repos — this change owns
only the site and the served `/install` endpoint.

**The plan's Decisions table binds this change** (do not reopen at intake):

| Decision | Choice |
|---|---|
| What the bare one-liner installs | The full shll roster (`hexokit`, `rk-desktop`, `fab-kit`, `wt`, `idea`, `tu`, `hop`) plus shell and agent setup. `sh -s -- hexokit` stays as the way to install **less** |

Plan Rule 6 also binds: *"Each step updates the memory and spec files it touches, in the same change."*
Plan Rule 7: this is a CLI/docs-only step with no desktop recover-page surface, so the PR carries
`No recording: no UI surface — installer script, site docs and build-time validation only`.

## Why

**The problem.** Setting up four Linux machines hit the same gap every time: the documented one-liner
`curl -fsSL https://hexokit.com/install | sh` installs only `shll` + HexoKit. People miss the second
`shll install` step, so `wt` is never installed and `rk riff` — which needs `wt` — fails on a machine
that looks fully set up. Item 1 of the todo list.

**Why the site owns it.** `hexokit.com/install` does **not** serve the upstream installer unchanged.
`sahil87/shll`'s `scripts/install.sh` already defaults to the whole roster with no arguments; this repo
deliberately *overrides* that at deploy time. `.github/workflows/deploy.yml` fetches the upstream script
into `public/install`, then `node scripts/compose-install.mjs public/install` replaces its last line
(`main "$@"`) with `scripts/install-epilogue.sh`, which sets `set -- hexokit` on the no-arg path and
prints a hint pointing at `shll install`. **The two-step install people keep failing is a site-owned
default** — the upstream never had it. Removing the override is the fix.

**What happens if we don't.** Every fresh machine needs a human to notice the hint and run a second
command. Z1 (the post-release fleet switch-over, a user gate) is blocked on this: its acceptance is
that a bare one-liner leaves `wt`, `fab` and `rk riff` working.

**Why this approach.** Upstream's no-arg default is *already exactly* the target state. `shll install`
with no arguments iterates the whole roster **and** then runs the equivalent of `shll setup shell` and
`shll setup agent --yes` automatically (verified in `help/shll.json` → `shll install`, and opt-out via
`--no-shell-setup` / `--no-agent-setup`). So "the full roster plus shell and agent setup" needs no new
code at all — it needs the site to stop overriding it. The alternative (keep the epilogue, change its
default to nothing) would leave a composition step whose only remaining job is a hint that is pointless
once everything is installed.

## What Changes

### 1. Stop composing a default — serve the fetched upstream script verbatim

**Delete** `sites/astro-starlight-terminal1/scripts/install-epilogue.sh`. Nothing else in the repo
references it (only `compose-install.mjs` and its test).

The served `/install` becomes a byte-for-byte copy of `sahil87/shll`'s `scripts/install.sh`, ending in
its own `main "$@"` line. Resulting behaviour:

| Invocation | `shll install` receives | `shll update` receives |
|---|---|---|
| `curl -fsSL https://hexokit.com/install \| sh` | *(no args — whole roster, plus shell + agent setup)* | *(no args)* |
| `curl … \| sh -s -- hexokit` | `hexokit` | `hexokit` |
| `curl … \| sh -s -- hop wt` | `hop wt` | `hop wt` |
| `curl … \| sh -s -- hexokit --no-agent-setup` | `hexokit --no-agent-setup` | `hexokit` (upstream strips `-*`) |

There is no post-install hint on any path: with the full roster installed there is nothing left to point
at. The epilogue's `( main "$@" )` subshell existed only so the hint could print after `main`'s
`exec shll update`; with no hint it has no purpose, and upstream's plain `main "$@"` (which ends in
`exec`) is restored.

### 2. `compose-install.mjs` → `check-install.mjs` — keep the fail-loud validation

The anchor and body checks stay (S1 brief: *"Keep the anchor checks and their tests"*), but the script
no longer rewrites anything. Rename to match what it does, following the repo's existing
`scripts/check-shll-ai-redirects.mjs` precedent:

- `sites/astro-starlight-terminal1/scripts/compose-install.mjs` → `scripts/check-install.mjs`
- Export `checkInstall(source)` (pure, dependency-free — Constitution VI) replacing `composeInstall(source, epilogue)`. It **throws** and returns nothing:
  1. `source` is empty / whitespace-only, or its first non-whitespace character is `<` (a Pages 404 HTML body saved by a mis-fetch) → `check-install: public/install does not look like the shll install script`
  2. the **last non-empty line**, trailing whitespace trimmed, is not exactly `main "$@"` → `check-install: expected the upstream script to end with 'main "$@"' (its truncated-download anchor) — got: <line>`
- `LOG_PREFIX` becomes `check-install:`. The CLI (`node scripts/check-install.mjs <path>`) **reads only** — it never writes `<path>` — prints usage on a missing argument (exit 2), prints the `check-install:`-prefixed message to stderr and exits 1 on failure, exits 0 silently on success. The module-is-main guard stays so the test suite can import `checkInstall`.
- Rewrite the file's header comment: the anchor is no longer a composition seam. State what it now is — a deploy-time guard that the fetched file is the complete upstream script (upstream's truncated-download design puts the single `main` call on the last line, so a partial download or an HTML 404 is caught here) and that a failed deploy beats serving a broken installer.

### 3. `deploy.yml` — fetch → check → build

Replace the compose step:

```yaml
      # hexokit.com serves the canonical script verbatim: with no tool
      # arguments it installs the whole shll roster (plus shell and agent
      # setup); `sh -s -- <tool>` installs a subset. This step only VALIDATES
      # the fetched copy — it fails the deploy if the file is not the complete
      # upstream script (empty, an HTML 404 body, or no longer ending in
      # `main "$@"`). See docs/memory/build-deploy/install-endpoint.md.
      - name: Check the fetched install script
        working-directory: ${{ env.SITE_DIR }}
        run: node scripts/check-install.mjs public/install
```

Also update the **fetch** step's preceding comment (lines 45–50): it currently says the default is
"composed onto its last line by the next step".

### 4. Tests — `compose-install.test.mjs` → `check-install.test.mjs`

Renaming keeps the file inside CI's `node --test scripts/*.test.mjs` glob (`.github/workflows/ci.yml`)
and `just test`. Imports `checkInstall` from `./check-install.mjs`; drops the
`install-epilogue.sh` read.

**Remove** (the behaviour is gone): `composes the frozen upstream: verbatim prefix, epilogue tail, one
subshell anchor`; `default path: no args and no shll on PATH installs hexokit and prints the toolkit
hint`; `default path: an installed shll is never probed and receives hexokit`; `explicit args pass
through verbatim and print no hint`; `a failing main aborts with its own exit status and prints no
hint`. The `sh`-spawning stub-script helpers those tests used go with them (keep the `SH_AVAILABLE`
guard only if a surviving test still needs it).

**Keep, retargeted at `checkInstall` / the new CLI**:

- the frozen fixture `scripts/fixtures/install-upstream.sh` passes `checkInstall` without throwing
- `sh -n` parses the fixture (valid POSIX sh) — guarded by `SH_AVAILABLE`, `t.skip()` when `sh` is absent
- missing anchor (upstream's last line changed) throws, quoting the offending line
- an HTML body and an empty/whitespace-only input each throw the not-a-script error
- CLI on the fixture exits 0 **and leaves the file byte-identical** (the read-only guarantee — this replaces the old "rewrites `<path>` in place" test and is the new assertion worth having)
- CLI on an HTML body exits 1 with a `check-install:` stderr line, file unchanged
- CLI with no argument prints usage and exits 2

**Do NOT touch `scripts/fixtures/install-upstream.sh`.** It is a byte-for-byte freeze of upstream at
shll commit `a8f11e2` and is the drift anchor — its header comment ("hexokit.com appends a product-first
default at deploy time") goes stale on merge, but that line belongs to `sahil87/shll` and is X1's to fix
upstream. Editing the fixture would break what it exists to pin.

### 5. `src/content/docs/toolkit/install.md` — one step, not two

- Frontmatter: `title: Install everything` stays; `description: Two steps, the whole toolkit.` → one step (e.g. `One command, the whole toolkit.`).
- The opening block becomes a single line:

  ```bash
  curl -fsSL https://hexokit.com/install | sh
  ```

  Prose: the one-liner bootstraps `shll` (trusts + brew-installs its formula), installs every roster
  tool, and wires your shell. Requires [Homebrew](https://brew.sh) — the script bootstraps it headlessly
  when absent.
- Remove the `shll install   # the six companions` second line and the sentence introducing it.
- The **"Then wire your shell"** block collapses: `shll install` already runs the equivalent of
  `shll setup shell` and `shll setup agent --yes` at the end of the install (`help/shll.json`). Keep
  `exec $SHELL` as the one follow-up, and name `--no-shell-setup` / `--no-agent-setup` as the opt-outs
  for dotfile-manager users. The existing `## Optional: HexoKit agent state` section is rewritten the
  same way: agent setup now happens by default, and the section explains what it wires (the dashboard's
  active/waiting/idle state) rather than telling the reader to run it.
- **"What the one-liner runs"** equivalence block: `shll install hexokit` / `shll update hexokit` →
  `shll install` / `shll update` (no arguments). The surrounding bootstrap prose and the `brew trust`
  aside are unchanged and stay accurate.
- **"Per-tool install"**: this is where `sh -s -- hexokit` is documented once as the way to install
  **less** (the plan's Decisions table). Keep the existing `sh -s -- hop wt` example and add the
  product-only form:

  ```bash
  curl -fsSL https://hexokit.com/install | sh -s -- hexokit   # HexoKit only
  curl -fsSL https://hexokit.com/install | sh -s -- hop wt    # any subset
  ```
- `## Update` and the per-formula `brew trust` sections are unchanged.

Every command named must resolve in `help/shll.json` / `help/hexokit.json` (the `vn39` hard rule for
hand-written prose). `shll install`, `shll update`, `shll setup`, `--no-shell-setup`,
`--no-agent-setup`, `--no-trust` and `shll version` all do.

### 6. `src/components/InstallOneLiner.astro` — the bare line IS the full-toolkit install

The component's three-class logic collapses, because the bare line now does what the two-line blocks
documented:

| Class | Today | After |
|---|---|---|
| `hexokit` (product) | bare line; note "the six companions are one `shll install` away" | bare line; note says it installs the whole toolkit |
| `shll` | bare line + follow-on block (`shll install`, `shll setup shell`, `shll setup agent`, `exec $SHELL`) | bare line + `exec $SHELL` only — install wires the shell itself |
| `FULL_TOOLKIT` (`fab-kit`) | two-line block: bare line then `shll install` | bare line alone — the `FULL_TOOLKIT` map and its per-tool reason clause are removed |
| everything else (`idea`, `wt`, `tu`, `hop`) | `sh -s -- <tool>` subset form | **unchanged** — the subset form is still the way to install less |

Concretely: delete the `FULL_TOOLKIT` record and `fullToolkitReason`, keep `isProduct` / `isShll`,
keep `BOOTSTRAP_ONE_LINER = 'curl -fsSL https://hexokit.com/install | sh'` as the single-sourced base,
keep the `!tool` and `isToolSlug` build-time guards and the Expressive Code `<Code>` render untouched.
Rewrite the notes — the product/`shll` notes must no longer promise a second `shll install` step; the
subset note ("Installs `shll` + `<tool>` via Homebrew — or install the whole toolkit") stays and its
link still carries the visitor to `/toolkit/install/`.

Rewrite the file's header doc comment: the "THREE TOOL CLASSES" block, the "composes the product-first
default onto its last line at deploy time (scripts/compose-install.mjs)" sentence, and the "SINGLE
SOURCE" paragraph's "same two-step story" all describe the old behaviour.

### 7. `src/lib/landing-data.ts` — comment only

`INSTALL_LINES` keeps both lines verbatim:

```ts
export const INSTALL_LINES = [
  'curl -fsSL hexokit.com/install | sh',
  'brew install sahil87/tap/hexokit',
] as const;
```

Line 1 now installs the whole toolkit; line 2 stays the product-only brew path. Only the doc comment
above it changes — it currently says "The `hexokit.com/install` product-first default and the `hexokit`
formula land in later changes; the site is unannounced until then". Replace with present truth: line 1
is the whole-toolkit bootstrap, line 2 installs HexoKit alone. `src/pages/index.astro` (the `#install`
section, heading "One line, then you are in") needs no change.

### 8. Memory (plan Rule 6)

- **`docs/memory/build-deploy/install-endpoint.md`** — the biggest rewrite. Present truth: the endpoint serves the canonical upstream script **verbatim**; a deploy-time check (not a composition) fails the deploy on an incomplete or non-script body. Rewrite the frontmatter `description`, the Overview, the "The product-first default is composed onto the last line" requirement (→ a validation requirement), the epilogue requirement (removed), the served-behaviour scenario table, the fail-loud requirement, and the frozen-fixture requirement. The **"two-domain window"** paragraph must record that the window is now closed *at the source*: `shll.ai/install` and `hexokit.com/install` serve the same bytes because hexokit.com no longer overrides the upstream default, which is what X2's byte-copy stub was going to converge. Add Design Decisions for (a) serving upstream verbatim — the site-owned product-first default is reversed, with the plan's rationale (people missed the second step; `wt` missing breaks `rk riff`) — and (b) keeping the anchor/body check as a read-only deploy guard after the composition it protected is gone. Per FKF style, the reversed decision goes under Design Decisions as present truth, not as transition narration.
- **`docs/memory/build-deploy/deployment.md`** — line 15: the build job's step order is fetch → **check** → build; the fetched file is served unmodified; `node scripts/check-install.mjs public/install` replaces the composer.
- **`docs/memory/conventions/tool-page-rubric.md`** — the `InstallOneLiner.astro` bullets. Two claims go stale: *"the bare line is NOT a whole-toolkit install"* (it now is) and the three-class description including `FULL_TOOLKIT`/`fab-kit`. Also the sibling bullet calling `toolkit/install.md` "the canonical hand-written carrier of the full two-step install".
- Regenerate the affected domain indexes (`fab docs-index`) so the `install-endpoint` row's description matches the rewritten frontmatter.

**No spec change.** None of the four files in `docs/specs/` covers the install endpoint.
`shll-ai-redirect-map-contract.md`'s `KEEP_ON_SHLL_AI = ['/install', '/versions.json']` is unaffected —
the stub still byte-copies whatever hexokit.com serves, and that file's bytes simply change.
`docs/findings/install-composition-policy-b-patch.md` is a dated finding about the shll repo's own
standard and is left as the historical record it is.

### 9. Verification

- `just verify` (= `just validate` + `just test` + `just build`) — `validate` runs `validate-help.mjs`, `test` runs `node --test scripts/*.test.mjs` (picks up the renamed test file), `build` is the Astro build.
- Local end-to-end rehearsal of the deploy step (no network needed): copy `scripts/fixtures/install-upstream.sh` to a temp path, run `node scripts/check-install.mjs <tmp>`, confirm exit 0 and that the file is unchanged (`cmp` against the fixture), then `sh -n <tmp>`.
- Grep the tree for surviving references to `compose-install`, `install-epilogue`, "product-first" and "two-step" outside `fab/changes/` (historical change folders are not edited).
- **Post-merge** (not part of this change's acceptance — the deploy runs on push to `main`):
  `curl -fsSL https://hexokit.com/install | tail -1` prints `main "$@"`, and
  `curl -fsSL https://hexokit.com/install | grep -c hexokit_default` returns 0. Z1 does the full VM check.

## Affected Memory

- `build-deploy/install-endpoint`: (modify) Rewritten end to end — the endpoint serves the upstream script verbatim; `check-install.mjs` validates rather than composes; the epilogue, the product-first default, the hint and the served-behaviour table are replaced; the two-domain window closes at the source.
- `build-deploy/deployment`: (modify) Build-job step order fetch → check → build; the fetched install script is served unmodified.
- `conventions/tool-page-rubric`: (modify) `InstallOneLiner.astro` bullets — the bare one-liner IS the whole-toolkit install; the `FULL_TOOLKIT`/`fab-kit` class is gone; `toolkit/install.md` is no longer a "two-step install" carrier.

## Impact

**Deleted**: `sites/astro-starlight-terminal1/scripts/install-epilogue.sh`.

**Renamed**: `scripts/compose-install.mjs` → `scripts/check-install.mjs`;
`scripts/compose-install.test.mjs` → `scripts/check-install.test.mjs`.

**Modified**: `.github/workflows/deploy.yml` (fetch comment + the compose step → a check step);
`sites/astro-starlight-terminal1/src/content/docs/toolkit/install.md`;
`sites/astro-starlight-terminal1/src/components/InstallOneLiner.astro`;
`sites/astro-starlight-terminal1/src/lib/landing-data.ts` (comment);
`docs/memory/build-deploy/install-endpoint.md`; `docs/memory/build-deploy/deployment.md`;
`docs/memory/conventions/tool-page-rubric.md`; the generated domain indexes.

**Untouched**: `scripts/fixtures/install-upstream.sh` (frozen upstream copy — see §4);
`src/pages/index.astro`; `src/lib/shll-ai-redirects.ts`; `docs/specs/**`; `docs/findings/**`;
every folder under `fab/changes/`.

**Dependencies**: none added or removed — `check-install.mjs` stays dependency-free ESM
(Constitution VI). No runtime or build dependency changes; output stays fully static (Constitution I).

**Live effect on merge**: the GitHub Pages deploy on push to `main` immediately changes what
`https://hexokit.com/install` serves. The documented one-liner's behaviour changes for every reader of
the site at the same moment the site's own wording changes — the two land in one PR. Readers of the
hexokit README and `docs/site/install.md` see the old two-step wording until H1 merges in its own repo;
that is the plan's accepted sequencing (S1 and H1 are independent, both unblocked).

**Cross-repo**: this is the hexokit-site half of a four-repo plan. It does not touch `sahil87/shll`
(X1 owns the upstream script's header prose and `shll install` help text) or `sahil87/hexokit` (H1 owns
`docs/site/install.md`, `README.md` and the desktop recover page). Z1 is gated on an S1 **deploy**.

## Open Questions

None. The plan's Decisions table fixes the behaviour, the S1 brief fixes the scope, and `help/shll.json`
answers the one factual question the brief leaves implicit (whether `shll install` wires the shell and
agent itself — it does, with documented opt-outs).

## Assumptions

| # | Grade | Decision | Rationale | Scores |
|---|-------|----------|-----------|--------|
| 1 | Certain | Drop the composition entirely and serve the fetched upstream script verbatim, rather than keeping the epilogue with an everything-default | The S1 brief offers both and says "prefer the simpler option"; upstream's no-arg path already installs the whole roster plus shell and agent setup (verified in `help/shll.json` → `shll install` and the frozen fixture's `shll install "$@"` hand-off), which is exactly the Decisions-table target. Deleting `install-epilogue.sh` is the whole implementation | S:90 R:80 A:95 D:85 |
| 2 | Certain | Drop the post-install toolkit hint rather than reword it | The brief: "drop the hint if the full install makes it pointless." With the whole roster installed there is nothing left to point at, and the hint was the only reason for the `( main "$@" )` subshell | S:85 R:90 A:85 D:85 |
| 3 | Certain | Leave `scripts/fixtures/install-upstream.sh` byte-identical despite its now-stale header comment | It is a byte-for-byte freeze of upstream at shll `a8f11e2` and is the drift anchor the anchor check is tested against; the stale line is `sahil87/shll`'s prose, which X1 fixes upstream. Editing it would defeat its purpose | S:75 R:85 A:95 D:90 |
| 4 | Confident | Rename `compose-install.mjs`/`.test.mjs` to `check-install.mjs`/`.test.mjs` with `checkInstall(source)` replacing `composeInstall(source, epilogue)` | The brief mandates keeping the anchor checks but names no file. A script called `compose-install` that composes nothing misleads; `scripts/check-shll-ai-redirects.mjs` is the in-repo precedent for a check-only build script, and the rename stays inside CI's `node --test scripts/*.test.mjs` glob | S:50 R:85 A:70 D:65 |
| 5 | Confident | Keep the `sh -s -- <tool>` subset form as the per-tool one-liner on the `idea`/`wt`/`tu`/`hop` overviews | The Decisions table preserves `sh -s --` as the way to install less and changes only the bare form; a visitor on the `wt` page still wants `wt` | S:70 R:85 A:80 D:75 |
| 6 | Confident | Collapse `InstallOneLiner`'s `FULL_TOOLKIT` class (`fab-kit`) into the bare one-liner and remove the map | The class existed only to render "bare line, then `shll install`" for a tool that relies on its siblings; the bare line now installs those siblings, so the two-line block is literally redundant | S:65 R:85 A:80 D:70 |
| 7 | Confident | Drop `shll setup shell` / `shll setup agent` from the documented quick start, keeping `exec $SHELL` and naming the `--no-shell-setup` / `--no-agent-setup` opt-outs | `help/shll.json` documents `shll install` running the equivalent of both at the end of every install, best-effort, with those two opt-out flags. Documenting them as required steps would be wrong under the `vn39` accuracy posture | S:60 R:90 A:85 D:70 |
| 8 | Confident | Leave the landing page's `INSTALL_LINES` values unchanged; update only the stale doc comment above them | Both lines stay valid and correctly spelled — line 1 is now the whole-toolkit bootstrap, line 2 the product-only brew path — and the plan's decision is explicitly that the bare line installs everything | S:55 R:90 A:60 D:55 |

8 assumptions (3 certain, 5 confident, 0 tentative, 0 unresolved).
