# Plan: Bare one-liner installs the full toolkit

**Change**: 261202-yzp0-bare-one-liner-full-toolkit
**Intake**: `intake.md`

## Requirements

### Install endpoint: the served script

#### R1: `/install` serves the canonical upstream script verbatim
The site SHALL NOT modify the installer it serves. `sites/astro-starlight-terminal1/scripts/install-epilogue.sh` SHALL be deleted, and no build step SHALL rewrite `public/install`. The served file SHALL therefore end in upstream's own `main "$@"` line, so a bare `curl -fsSL https://hexokit.com/install | sh` runs `shll install` with no arguments — the whole roster (`hexokit`, `rk-desktop`, `fab-kit`, `wt`, `idea`, `tu`, `hop`) plus the shell-setup and agent-setup steps `shll install` performs at the end of every install. `sh -s -- <tool>...` SHALL remain the way to install a subset, including `sh -s -- hexokit` for HexoKit alone.

- **GIVEN** the deploy has fetched `sahil87/shll`'s `scripts/install.sh` into `public/install`
- **WHEN** the build job completes
- **THEN** `public/install` is byte-identical to the fetched file
- **AND** its last non-empty line is `main "$@"`
- **AND** no `hexokit_default` variable, `set -- hexokit` line, `( main "$@" )` subshell, or post-install toolkit hint appears anywhere in it

#### R2: The composer becomes a read-only validator
`sites/astro-starlight-terminal1/scripts/compose-install.mjs` SHALL be renamed to `scripts/check-install.mjs` and export `checkInstall(source)` in place of `composeInstall(source, epilogue)`. `checkInstall` SHALL remain pure and dependency-free (Constitution VI), return nothing, and throw when either fail-loud condition holds:

1. `source` is empty or whitespace-only, or its first non-whitespace character is `<` (a GitHub Pages 404 HTML body saved by a mis-fetch) → message `check-install: public/install does not look like the shll install script`
2. the last non-empty line, trailing whitespace trimmed, is not exactly `main "$@"` → message `check-install: expected the upstream script to end with 'main "$@"' (its truncated-download anchor) — got: <the offending line, unmodified>`

The CLI `node scripts/check-install.mjs <path>` SHALL read `<path>` and never write it: exit 0 silently on success, print the `check-install:`-prefixed message to stderr and exit 1 on a thrown error, print `usage: node scripts/check-install.mjs <path>` to stderr and exit 2 on a missing argument. The module-is-main guard SHALL be kept so importing the module runs nothing. The file's header comment SHALL describe the validator's present purpose — the anchor is a completeness guard (upstream's truncated-download design puts its single `main` call on the last line, so a partial download or an HTML body is caught here), not a composition seam — and SHALL NOT describe an epilogue, a product-first default, or a hint.

- **GIVEN** a fetched file whose last non-empty line is `main "$@"` and whose body is not HTML
- **WHEN** `checkInstall(source)` runs
- **THEN** it returns without throwing and the caller writes nothing
- **GIVEN** a fetched file whose last non-empty line is `exec main "$@"`
- **WHEN** `checkInstall(source)` runs
- **THEN** it throws, and the message quotes the offending line verbatim

#### R3: The deploy workflow validates instead of composing
`.github/workflows/deploy.yml`'s compose step SHALL be replaced by a check step running `node scripts/check-install.mjs public/install` in `${{ env.SITE_DIR }}`, making the build job's step order fetch → check → build. The step name and its comment SHALL state that the fetched copy is served unmodified and that the step only validates it. The preceding fetch step's comment SHALL no longer say a default is composed onto the script's last line by the next step. The fetch command itself (including `-f`) SHALL be unchanged.

- **GIVEN** the upstream script 404s or is truncated
- **WHEN** the deploy build job runs
- **THEN** the deploy fails — at the fetch step (`curl -f`) or at the check step — before any build output is produced

### Install endpoint: test coverage

#### R4: The test suite covers validation only, under the matching name
`scripts/compose-install.test.mjs` SHALL be renamed to `scripts/check-install.test.mjs` so it stays inside CI's `node --test scripts/*.test.mjs` glob (`.github/workflows/ci.yml`) and `just test`. It SHALL import `checkInstall` from `./check-install.mjs` and SHALL NOT read `install-epilogue.sh`. Every test asserting composed-epilogue behaviour (verbatim-prefix + epilogue tail, the `hexokit` default path, the no-probe assertion, argument pass-through, the hint, the failing-`main` exit path) SHALL be removed along with the stub-script helpers they alone used. The suite SHALL cover: the frozen fixture passing `checkInstall` without throwing; `sh -n` parsing the fixture (guarded by the existing `SH_AVAILABLE` check with `t.skip()` when `sh` is absent); a changed anchor throwing with the offending line quoted; an HTML body and an empty/whitespace-only input each throwing the not-a-script error; the CLI exiting 0 on the fixture **and leaving the file byte-identical**; the CLI exiting 1 with a `check-install:` stderr line on an HTML body with the file unchanged; and the CLI exiting 2 with usage on a missing argument. `scripts/fixtures/install-upstream.sh` SHALL NOT be modified.

- **GIVEN** `just test` (or `node --test scripts/*.test.mjs`)
- **WHEN** the suite runs
- **THEN** `check-install.test.mjs` is discovered and every test passes
- **AND** no test references `composeInstall`, `compose-install.mjs`, or `install-epilogue.sh`
- **GIVEN** the CLI has run against a copy of the frozen fixture
- **WHEN** that copy is compared to the fixture
- **THEN** the two files are byte-identical

### Site surfaces: hand-authored install prose

#### R5: `toolkit/install.md` documents one command
`sites/astro-starlight-terminal1/src/content/docs/toolkit/install.md` SHALL present the install as a single command. Specifically: the frontmatter `description` SHALL no longer say "Two steps"; the opening code block SHALL contain only `curl -fsSL https://hexokit.com/install | sh`; the `shll install` second line and the sentence introducing it SHALL be removed; the "Then wire your shell" block SHALL be reduced to `exec $SHELL`, with prose stating that `shll install` runs the equivalent of `shll setup shell` and `shll setup agent --yes` itself and naming `--no-shell-setup` / `--no-agent-setup` as the opt-outs; the `## Optional: HexoKit agent state` section SHALL describe agent setup as automatic rather than instructing the reader to run it; the "What the one-liner runs" equivalence block SHALL read `shll install` / `shll update` with no arguments; and `## Per-tool install` SHALL document `sh -s -- hexokit` once as the HexoKit-only form alongside the existing `sh -s -- hop wt` subset example. Every command and flag named SHALL resolve in `help/shll.json` or `help/hexokit.json` (the `vn39` hard rule for hand-written prose).

- **GIVEN** a visitor reading `/toolkit/install/`
- **WHEN** they copy the first code block and run it
- **THEN** they have the whole toolkit installed and their shell wired, with no second command to notice
- **AND** the page still tells them how to install less

#### R6: `InstallOneLiner.astro` renders the bare line as the whole-toolkit install
`sites/astro-starlight-terminal1/src/components/InstallOneLiner.astro` SHALL stop rendering any "then run `shll install`" follow-on. The `FULL_TOOLKIT` record and its `fullToolkitReason` lookup SHALL be removed, so `fab-kit` renders the bare one-liner like every other full-install class. The `shll` class SHALL render the bare line followed by `exec $SHELL` only. The product (`hexokit`) and `shll` notes SHALL state that the one-liner installs the whole toolkit. The subset render for `idea`, `wt`, `tu` and `hop` (`${BOOTSTRAP_ONE_LINER} -s -- ${tool}`) and its note SHALL be unchanged. `BOOTSTRAP_ONE_LINER`, the `!tool` and `isToolSlug` build-time guards, the Expressive Code `<Code>` render, every `/toolkit/install/` link, and the `<style>` block SHALL be unchanged. The header doc comment SHALL be rewritten: the "THREE TOOL CLASSES" list, the sentence about hexokit-site composing a product-first default via `scripts/compose-install.mjs`, and the "same two-step story" claim in the SINGLE SOURCE paragraph all describe removed behaviour.

- **GIVEN** the `fab-kit` overview page
- **WHEN** it is built
- **THEN** its `## Install` block is the single bare one-liner, not two lines
- **GIVEN** the `wt` overview page
- **WHEN** it is built
- **THEN** its block is still `curl -fsSL https://hexokit.com/install | sh -s -- wt`
- **GIVEN** an unknown or missing `tool` prop
- **WHEN** the site builds
- **THEN** the build still fails loudly with the existing error message

#### R7: The landing page's install section states present truth
<!-- revised in rework cycle 1: the original R7 asserted "src/pages/index.astro SHALL NOT be
     modified". That was wrong — the landing note under the install blocks reads "Installs shll
     and HexoKit. Nothing else. The six companions are one more command away", which this change
     falsifies. Review raised it as a must-fix; the requirement, not the code, was at fault. -->

`sites/astro-starlight-terminal1/src/lib/landing-data.ts`'s `INSTALL_LINES` values SHALL be unchanged (`curl -fsSL hexokit.com/install | sh` and `brew install sahil87/tap/hexokit`). Only the doc comment above them SHALL change: it currently describes a "D10 target state" whose product-first default and `hexokit` formula "land in later changes", which is stale on both counts. It SHALL state that line 1 is the whole-toolkit bootstrap and line 2 installs HexoKit alone.

`sites/astro-starlight-terminal1/src/pages/index.astro`'s `#install` section note SHALL be rewritten. The note sits beneath **both** code blocks, so it SHALL distinguish them: the `curl` line installs the whole toolkit; the `brew` line installs HexoKit alone. It SHALL NOT claim the install leaves the reader with "shll and HexoKit", that it installs "Nothing else", or that the companions are "one more command away". The adjacent tmux-version note, the section heading, the `INSTALL_LINES` render loop, and every other section of the page SHALL be unchanged. Copy follows `fab/project/context.md` § Copy on this site — short sentences, one claim each, plain punctuation, outcome over mechanism. The `/toolkit/` link SHOULD be preserved in some form so the section still routes a reader to the toolkit page.

- **GIVEN** the landing page's `#install` section
- **WHEN** the site is built
- **THEN** both rendered command lines are unchanged from today
- **AND** the note beneath them tells the reader the `curl` line installs the whole toolkit and the `brew` line installs HexoKit alone
- **AND** no comment in `landing-data.ts` describes an unshipped future state

#### R8: No repo-level comment still describes the composition
<!-- added in rework cycle 1 from review's should-fix finding. -->

Comments outside the site's own source that describe the install endpoint's build-time handling SHALL state present truth. Specifically, `.gitignore`'s comment above `sites/*/public/install` currently reads "fetched and composed at deploy time from sahil87/shll scripts/install.sh"; it SHALL say the file is fetched and served verbatim (validated, not composed). The ignore pattern itself SHALL be unchanged.

- **GIVEN** a reader grepping the repo for how `public/install` is produced
- **WHEN** they read `.gitignore`
- **THEN** no comment tells them a default is composed onto the script
- **AND** `sites/*/public/install` is still ignored

#### R9: The pulled shll tree is out of scope and stays byte-unmodified
<!-- added in rework cycle 2. Review cycle 2 correctly found that /shll/readme/, /shll/install/
     and /shll/workflows/ still render the two-step install, and correctly judged the plan's
     stale-prose sweep overbroad. Its first proposed remedy — refreshing X1's prose into this
     change — is not available: those files are mechanically synced and hand-editing them is a
     constitution violation that the next cron run would clobber anyway. Its second — make the
     cross-repo sequencing explicit — is what this requirement does. -->

`content/shll/README.md` and `content/shll/site/**` SHALL NOT be modified by this change. They are **mechanically synced** from `sahil87/shll` by the scheduled `refresh-readme.yml` puller, and the constitution's **Tool-Page Depth** rule makes the tool's own README canonical and rendered verbatim: *"you fix the source of truth (the tool README), you do not censor it."* A hand-edit here would be a rule violation and would be overwritten by the next daily pull.

They currently teach the superseded two-step install (`curl … | sh` then `shll install`), and the site renders that at `/shll/readme/`, `/shll/install/` and `/shll/workflows/`. That is **plan step X1's** work in the `sahil87/shll` repo; it reaches this site automatically on the next `refresh-readme.yml` run after X1 merges. S1 and X1 are independent steps with no dependency edge between them, so a window in which hexokit.com's own install pages are current while the pulled shll pages are not is the plan's accepted sequencing — the same window the `vn39` divergence reporter is designed to surface as a non-fatal CI warning rather than a publish gate.

- **GIVEN** this change's diff
- **WHEN** `git diff --name-only` is inspected
- **THEN** no path under `content/` or `help/` appears
- **AND** the stale shll install prose is left for X1 to fix upstream

### Non-Goals

- **Upstream prose.** `sahil87/shll`'s `scripts/install.sh` header still says hexokit.com appends a product-first default. That line is X1's to fix in the shll repo; this change does not edit the upstream script, and `scripts/fixtures/install-upstream.sh` (its byte-frozen copy, the drift anchor) is deliberately left stale.
- **The pulled shll documentation tree** (`content/shll/README.md`, `content/shll/site/install.md`, `content/shll/site/workflows.md`) — see R9. Same cross-repo boundary, different surface: these render on three live routes, and they converge when X1 merges and the puller next runs.
- **The hexokit repo's install docs.** `docs/site/install.md`, `README.md` and the desktop recover page are H1's, in `sahil87/hexokit`.
- **Specs.** No file under `docs/specs/` documents the install endpoint. `shll-ai-redirect-map-contract.md`'s `KEEP_ON_SHLL_AI = ['/install', …]` is unaffected — the stub byte-copies whatever hexokit.com serves; only those bytes change.
- **`docs/findings/install-composition-policy-b-patch.md`** — a dated finding about the shll repo's own standard, left as the historical record it is.
- **Refreshing the frozen fixture** to a newer shll commit. Out of scope; the anchor check is what this change needs from it.
- **Post-deploy verification.** `curl https://hexokit.com/install` checks run after merge; Z1 owns the VM check.

### Design Decisions

#### Serve the canonical installer verbatim instead of composing a product-first default
**Decision**: Delete `install-epilogue.sh` and the composition step; `hexokit.com/install` serves the fetched `sahil87/shll` `scripts/install.sh` unchanged, so a bare one-liner installs the whole roster plus shell and agent setup.
**Why**: The two-step install people kept failing was a site-owned override, not upstream behaviour — upstream's no-arg path already converges the whole roster and runs `shll setup shell` / `shll setup agent --yes` at the end of `shll install`. Machines set up with the bare one-liner were left without `wt`, so `rk riff` failed on a box that looked fully installed. Removing the override is the entire fix, and it closes the hexokit.com/shll.ai divergence at the source.
**Rejected**: Keeping the epilogue with an everything-default (leaves a composition step whose only remaining job is a hint that is pointless once everything is installed, plus the subshell that existed only so the hint could print after `main`'s `exec shll update`).
*Introduced by*: 261202-yzp0-bare-one-liner-full-toolkit

#### Keep the anchor and body checks as a read-only deploy guard
**Decision**: Rename `compose-install.mjs` → `check-install.mjs` with `checkInstall(source)`; it validates and never writes.
**Why**: The checks still earn their place once the composition they protected is gone — the anchor proves the fetched file is the complete upstream script (upstream puts its single `main` call last precisely so a truncated download defines nothing runnable), and the `<` check catches a Pages 404 body. A failed deploy still beats serving a broken installer. The rename follows `scripts/check-shll-ai-redirects.mjs`, the repo's existing check-only build script, and keeps the test file inside CI's `node --test scripts/*.test.mjs` glob.
**Rejected**: Keeping the `compose-install` name (a composer that composes nothing misleads the next reader); inlining a `tail -1` grep into the workflow (loses the unit tests the brief requires keeping, and the HTML-body check).
*Introduced by*: 261202-yzp0-bare-one-liner-full-toolkit

### Deprecated Requirements

#### The product-first default is composed onto the last line
**Reason**: Reversed — the composed `set -- hexokit` default is exactly what left fresh machines without `wt`.
**Migration**: R1 (serve verbatim). The `composeInstall(source, epilogue)` export, `scripts/install-epilogue.sh`, and the deploy's compose step are removed.

#### The epilogue (`scripts/install-epilogue.sh`)
**Reason**: Its three jobs — the `hexokit` default, the `( main "$@" )` subshell, and the post-install toolkit hint — all disappear with the default. With the whole roster installed there is nothing for a hint to point at, and the subshell existed only to let the hint print after `main`'s `exec`.
**Migration**: N/A — deleted. Upstream's plain `main "$@"` is restored.

## Tasks

### Phase 1: The served script

- [x] T001 Delete `sites/astro-starlight-terminal1/scripts/install-epilogue.sh`; rename `scripts/compose-install.mjs` → `scripts/check-install.mjs` (use `git mv`), replace the `composeInstall(source, epilogue)` export with a throw-only `checkInstall(source)`, switch `LOG_PREFIX` to `check-install:`, drop the epilogue read and the `writeFile` from the CLI (read-only, exit 0/1/2 per R2), keep the module-is-main guard, and rewrite the header comment to describe the validator rather than a composer <!-- R1 R2 -->

### Phase 2: Tests and deploy wiring

- [x] T002 Rename `sites/astro-starlight-terminal1/scripts/compose-install.test.mjs` → `scripts/check-install.test.mjs` (use `git mv`); import `checkInstall`, drop the `install-epilogue.sh` read and every composed-behaviour test plus the stub-script helpers they alone used; retarget the anchor/HTML/empty and CLI exit-code tests at the new API; add the byte-identical-after-check assertion; keep the `SH_AVAILABLE`-guarded `sh -n` fixture test. Do not touch `scripts/fixtures/install-upstream.sh` <!-- R4 -->
- [x] T003 [P] In `.github/workflows/deploy.yml`, replace the "Compose the product-first default onto the install script" step with a "Check the fetched install script" step running `node scripts/check-install.mjs public/install`, rewrite its comment (serves the canonical script verbatim; this step only validates), and correct the preceding fetch step's comment so it no longer says a default is composed by the next step <!-- R3 -->

### Phase 3: Hand-authored install surfaces

- [x] T004 [P] Rewrite `sites/astro-starlight-terminal1/src/content/docs/toolkit/install.md` per R5 — one-command opening block, `description` without "Two steps", no `shll install` second step, shell/agent wiring described as automatic with `exec $SHELL` as the one follow-up and `--no-shell-setup`/`--no-agent-setup` named, argument-less `shll install`/`shll update` in the equivalence block, and `sh -s -- hexokit` documented once under `## Per-tool install` <!-- R5 -->
- [x] T005 [P] Update `sites/astro-starlight-terminal1/src/components/InstallOneLiner.astro` per R6 — remove `FULL_TOOLKIT`/`fullToolkitReason`, reduce the `shll` follow-on block to `exec $SHELL`, rewrite the product and `shll` notes, leave the subset render and guards untouched, and rewrite the header doc comment (tool classes, the compose-install sentence, the two-step claim) <!-- R6 -->
- [x] T006 [P] Replace the stale `INSTALL_LINES` doc comment in `sites/astro-starlight-terminal1/src/lib/landing-data.ts` with present truth, leaving both line values and `src/pages/index.astro` untouched <!-- R7 -->

### Phase 4: Verification

- [x] T007 Run `just verify` (validate + test + build) from the repo root; rehearse the deploy step locally by copying `scripts/fixtures/install-upstream.sh` to a temp path, running `node scripts/check-install.mjs <tmp>`, asserting exit 0 and `cmp`-equality with the fixture, then `sh -n <tmp>`; and grep the tree outside `fab/changes/` for surviving `compose-install`, `install-epilogue`, "product-first" and "two-step" references <!-- R1 R3 R4 R5 R6 -->

### Phase 5: Rework (cycle 1)

<!-- Added from review cycle 1's findings. T008 is the must-fix (R7 was wrong), T009 the
     should-fix, T010 the nice-to-have. -->

- [x] T008 Rewrite the `#install` section note in `sites/astro-starlight-terminal1/src/pages/index.astro` (currently lines ~159-162, "Installs `shll` and HexoKit. Nothing else. The six companions are one more command away."): the note sits under both code blocks, so say that the `curl` line installs the whole toolkit and the `brew` line installs HexoKit alone. Keep a link to `/toolkit/`, keep the adjacent tmux-version note and every other section untouched, and follow `fab/project/context.md` § Copy on this site (short sentences, one claim each, plain punctuation) <!-- R7 -->
- [x] T009 [P] Update the comment above `sites/*/public/install` in `.gitignore` (line 5) — the file is fetched and served verbatim (validated at deploy), not composed; leave the ignore pattern itself unchanged <!-- R8 -->
- [x] T010 [P] In `sites/astro-starlight-terminal1/src/components/InstallOneLiner.astro`, simplify `isFullInstall` to `!isSubset` and delete the now-unused `isProduct` binding (`isShll` stays — it still gates the `exec $SHELL` block) <!-- R6 -->

## Execution Order

- T001 blocks T002 (the test file imports the renamed module) and T003 (the workflow invokes the renamed script).
- T003–T006 are independent of one another and may run in parallel once T001 lands.
- T007 runs last — it validates the whole set.

## Acceptance

### Functional Completeness

- [x] A-001 R1: `sites/astro-starlight-terminal1/scripts/install-epilogue.sh` no longer exists, and no build step rewrites `public/install`
- [x] A-002 R2: `scripts/check-install.mjs` exports `checkInstall(source)`, throws both fail-loud errors with `check-install:`-prefixed messages, and its CLI never writes the target file
- [x] A-003 R3: `.github/workflows/deploy.yml` runs `node scripts/check-install.mjs public/install` between the fetch and the build, and references no composer
- [x] A-004 R4: `scripts/check-install.test.mjs` exists, `compose-install.test.mjs` does not, and the suite covers every case R4 enumerates
- [x] A-005 R5: `toolkit/install.md`'s opening block is one command, the `shll install` second step is gone, and `sh -s -- hexokit` appears once as the install-less form
- [x] A-006 R6: `InstallOneLiner.astro` has no `FULL_TOOLKIT` map, and no render emits a `shll install` follow-on line
- [x] A-007 R7: `landing-data.ts`'s `INSTALL_LINES` values are byte-unchanged and the comment above them describes shipped behaviour

### Behavioral Correctness

- [x] A-008 R1: `checkInstall` on the frozen fixture does not throw, and the fixture's last non-empty line is `main "$@"` — i.e. the served script would end in upstream's own anchor with no `hexokit_default`, `set -- hexokit`, subshell or hint
- [x] A-009 R2: running the CLI against a copy of the fixture leaves that copy byte-identical (`cmp` reports no difference)
- [x] A-010 R6: the `fab-kit` overview renders a single-line install block; the `idea`/`wt`/`tu`/`hop` overviews still render the `sh -s -- <tool>` subset form

### Removal Verification

- [x] A-011 R1: no file outside `fab/changes/` references `install-epilogue` or `composeInstall`
- [x] A-012 R2: no **site-authored** file references `compose-install` (script path, step name, test import, or prose), and `grep -rn "product-first\|two-step"` across site-authored sources returns nothing describing current behaviour. Scope: everything except `fab/changes/`, `docs/memory/` (hydrate's), `docs/findings/` (dated records), and the mechanically-synced pulled trees `content/**` and `help/**` (R9's non-goal — upstream's words, rendered verbatim by constitutional rule)
- [x] A-013 R4: no test in the suite exercises a composed epilogue, the `hexokit` default, or the post-install hint

### Scenario Coverage

- [x] A-014 R2: a test asserts a changed anchor throws with the offending line quoted verbatim
- [x] A-015 R2: tests assert an HTML body and an empty/whitespace-only input each throw the not-a-script error
- [x] A-016 R4: tests assert the CLI's three exit codes — 0 on the fixture, 1 with a `check-install:` stderr line on an HTML body (file unchanged), 2 with usage on a missing argument
- [x] A-017 R4: `just test` passes, with the `sh -n` fixture test either passing or skipping cleanly when `sh` is unavailable

### Edge Cases & Error Handling

- [x] A-018 R3: the deploy fails rather than publishing when the fetched file is missing (`curl -f`), an HTML 404 body, or no longer ends in `main "$@"`
- [x] A-019 R6: `InstallOneLiner` still fails the build on a missing `tool` prop and on a slug absent from the roster, with its existing messages
- [x] A-020 R5: every command and flag named in the rewritten `toolkit/install.md` resolves in `help/shll.json` or `help/hexokit.json` (the `vn39` hard rule)

### Code Quality

- [x] A-021 Pattern consistency: `check-install.mjs` keeps the repo's `scripts/*.mjs` shape — pure exported function plus a CLI behind the module-is-main guard, prefixed stderr messages — matching `check-shll-ai-redirects.mjs` and its siblings
- [x] A-022 No unnecessary duplication: `BOOTSTRAP_ONE_LINER` remains the single source of the one-liner in `InstallOneLiner.astro`; no install command is hand-copied into a new place
- [x] A-023 Readability over cleverness: `checkInstall` reads as a validator — no vestigial composition parameters, return values, or dead branches left behind
- [x] A-024 No magic strings: the anchor and the log prefix stay named constants (`ANCHOR`, `LOG_PREFIX`), not inline literals
- [x] A-025 Minimal dependencies (Constitution VI): no runtime or build dependency is added; `check-install.mjs` stays dependency-free ESM and the site's static output (Constitution I) is unaffected

### Rework Cycle 1

<!-- Added with R7's revision and R8. -->

- [x] A-026 R7: the landing page's `#install` note no longer says the install leaves the reader with shll and HexoKit, "Nothing else", or that the companions are one more command away; it distinguishes the whole-toolkit `curl` line from the HexoKit-only `brew` line
- [x] A-027 R7: `src/pages/index.astro` is otherwise unchanged — the heading, the `INSTALL_LINES` render loop, the tmux-version note, and every other section are byte-identical to before the rework
- [x] A-028 R8: no comment in `.gitignore` describes the install script as composed, and `sites/*/public/install` is still ignored
- [x] A-029 R6: `InstallOneLiner.astro` has no unused `isProduct` binding, and `isFullInstall` is a single non-redundant expression; the four render classes still resolve exactly as before (bare line for `hexokit`/`fab-kit`, bare line + `exec $SHELL` for `shll`, subset form for `idea`/`wt`/`tu`/`hop`)

### Rework Cycle 2

<!-- Added with R9. -->

- [x] A-030 R9: `git diff --name-only $(git merge-base HEAD origin/main)` lists no path under `content/` or `help/` — the mechanically-synced trees are byte-unmodified by this change
- [x] A-031 R9: the plan records, as an explicit non-goal with its cross-repo sequencing, that `/shll/readme/`, `/shll/install/` and `/shll/workflows/` keep rendering the two-step install until X1 merges upstream and the next `refresh-readme.yml` run pulls it

## Notes

- Check items as you review: `- [x]`
- All acceptance items must pass before `/fab-continue` (hydrate)
- If an item is not applicable, mark checked and prefix with **N/A**: `- [x] A-NNN **N/A**: {reason}`
- Memory updates (`build-deploy/install-endpoint`, `build-deploy/deployment`, `conventions/tool-page-rubric`) are the hydrate stage's work, listed in the intake's Affected Memory — they are deliberately not tasks here.
- PR evidence (plan Rule 7): `No recording: no UI surface — installer script, site docs and build-time validation only`.

## Deletion Candidates

- None — the installer epilogue, `FULL_TOOLKIT` lookup, composed-behaviour tests, and redundant `isProduct` binding were removed; no remaining deletion candidates found.

## Assumptions

| # | Grade | Decision | Rationale | Scores |
|---|-------|----------|-----------|--------|
| 1 | Certain | Memory edits are hydrate's work, not apply tasks | The pipeline's hydrate stage owns `docs/memory/`, driven by the intake's Affected Memory list; adding them as apply tasks would double-write them | S:85 R:85 A:95 D:90 |
| 2 | Certain | Use `git mv` for both renames so history follows the files | Standard practice and the reviewer reads a rename, not a delete+add | S:70 R:95 A:95 D:95 |
| 3 | Confident | `checkInstall` returns nothing (throw-only) rather than a boolean or the validated source | A validator with a return value invites a caller to write it back — the read-only guarantee is clearer when there is nothing to write. The CLI's exit code is the only signal a caller needs | S:60 R:90 A:80 D:70 |
| 4 | Confident | Keep `ANCHOR` and `LOG_PREFIX` as module constants and keep the error-message wording, changing only the prefix to `check-install:` | The messages already name the anchor and quote the offending line, which is what makes a failed deploy diagnosable; rewording them would churn the tests for nothing | S:65 R:90 A:85 D:80 |
| 5 | Confident | Reduce the `shll` class's follow-on block to `exec $SHELL` rather than deleting the block entirely | `shll install` wires the rc file but cannot reload the running shell, so the reload is the one genuine follow-up; dropping it would leave a visitor with a wired shell that has not picked the wiring up | S:60 R:85 A:85 D:75 |
| 6 | Confident | Keep `## Per-tool install` as the single home for `sh -s -- hexokit`, rather than mentioning it beside the main one-liner | The Decisions table says it is documented once as the way to install less; putting it next to the headline command reintroduces the choice that made people miss a step | S:65 R:90 A:75 D:75 |
| 7 | Confident | `fab-kit` joins the plain bare-line class rather than keeping a tool-specific note | Its two-line block existed because `sh -s -- fab-kit` left siblings uninstalled; the bare line now installs those siblings, so the reason clause has no subject left | S:70 R:85 A:80 D:70 |

7 assumptions (2 certain, 5 confident, 0 tentative).
