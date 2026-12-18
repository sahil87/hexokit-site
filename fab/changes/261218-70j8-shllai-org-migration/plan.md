# Plan: Migrate hexokit-website to `shllai` GitHub Org (Plan Step M1)

**Change**: 261218-70j8-shllai-org-migration
**Intake**: `intake.md`

## Requirements

### Workflows: Scheduled README & `docs/site` Puller

#### R1: `refresh-readme.yml` fetches from `shllai/*` with `shll:shll-cli`
`.github/workflows/refresh-readme.yml` MUST fetch raw `README.md` files from `https://raw.githubusercontent.com/shllai/$repo/$branch/README.md` and `docs/site` tarballs from `https://codeload.github.com/shllai/$repo/tar.gz/$branch`, and both lockstep `tools=(...)` arrays MUST map `shll` to `"shll:shll-cli"`.

- **GIVEN** `.github/workflows/refresh-readme.yml` runs either the README pull step or the `docs/site` pull step
- **WHEN** it iterates over the `tools` array
- **THEN** every tool resolves under `shllai/$repo` (never `sahil87/$repo`)
- **AND** the `shll` entry fetches from `shllai/shll-cli` while continuing to write to `content/shll/`

### Site Data & Roster: Org Migration and `shll-cli` Mapping

#### R2: Tool roster maps `shll` to `shll-cli` and libraries target `shllai/*`
`sites/astro-starlight-terminal1/src/lib/tool-roster.mjs` MUST set the `shll` entry's `repo` field to `'shll-cli'` (keeping `slug`, `label`, `mount`, `formula`, `binary` as `'shll'`). `src/lib/github-stars.ts` MUST set `GITHUB_API_REPOS = 'https://api.github.com/repos/shllai'`, and `src/lib/landing-data.ts` MUST export `GITHUB_URL = \`https://github.com/shllai/${hexokitRepo}\``.

- **GIVEN** the site library modules are imported during build or unit tests
- **WHEN** `repoFor('shll')`, `getStarCount('shll')`, and `GITHUB_URL` are evaluated
- **THEN** `repoFor('shll')` returns `'shll-cli'`
- **AND** `getStarCount('shll')` queries `https://api.github.com/repos/shllai/shll-cli`
- **AND** `GITHUB_URL` equals `'https://github.com/shllai/hexokit'`

### Site Components & Endpoints: Outbound Links, JSON-LD, and Security Policy

#### R3: Astro components and `security.txt` emit `shllai/*` URLs
`GithubButton.astro`, `HeaderNav.astro`, `Head.astro` (homepage and per-tool JSON-LD), `CommandReference.astro`, `VersionTable.astro`, and `ReadmeSlice.astro` MUST emit `https://github.com/shllai/<repo>` (and `github.com/shllai/<repo>` display slug in `GithubButton.astro`). `Footer.astro` MUST link MIT license to `https://github.com/shllai/hexokit-website/blob/main/LICENSE`. `src/pages/.well-known/security.txt.ts` MUST point `Policy` to `https://github.com/shllai/.github/blob/main/SECURITY.md` and `Contact` to `https://github.com/shllai/.github/security/advisories/new`.

- **GIVEN** `pnpm build` renders all static pages and endpoints under `sites/astro-starlight-terminal1/dist/`
- **WHEN** built HTML pages and `dist/.well-known/security.txt` are inspected
- **THEN** every tool GitHub link, JSON-LD `SoftwareApplication.url`, header GitHub CTA, version-table `[git]` link, footer license link, and `security.txt` URL targets `github.com/shllai/...` (with `shllai/shll-cli` for `shll` and `shllai/hexokit-website` for the license)

### Site-Authored Docs & Repo Metadata: Present-Truth Org Links

#### R4: Site docs and repo metadata reference `shllai/*` and `https://shll.ai/{install,link}`
`src/content/docs/desktop.md` MUST link releases to `https://github.com/shllai/hexokit/releases`, and `src/content/docs/toolkit/install.md` MUST link `scripts/install.sh` to `https://github.com/shllai/shll-cli/blob/main/scripts/install.sh` (describing it as published from `shllai/shll-cli`). Repo metadata docs (`README.md`, `justfile`, `src/assets/logo.svg`, `fab/project/constitution.md` § External Links, `fab/project/context.md`, `sites/astro-starlight-terminal1/docs/memory/site/landing-page.md`, and `scripts/check-shll-ai-redirects.mjs` comments) MUST reference `shllai/*` and `hexokit-website` for present-truth links/identities. All site-authored install/link URLs MUST use `https://shll.ai/install` and `https://shll.ai/link`.

- **GIVEN** the site-authored documentation and repo metadata files are audited
- **WHEN** searching for `github.com/sahil87/<repo>` or `hexokit.com/(install|link)`
- **THEN** zero stale toolkit repo links or `hexokit.com/{install,link}` doc copy remain

### Guardrails: Preserved Legacy and Personal Surfaces

#### R5: Frozen legacy forwarders, personal author links, legacy tap references, and pulled content remain untouched
The change MUST NOT modify:
- `sites/astro-starlight-terminal1/src/components/TerminalPrompt.astro` (`https://github.com/sahil87`) or the personal `[@sahil87](https://github.com/sahil87)` author link in `README.md`
- `sites/astro-starlight-terminal1/public/install`, `sites/astro-starlight-terminal1/public/link`, and `sites/astro-starlight-terminal1/scripts/link-endpoint.test.mjs`
- Legacy `sahil87/tap` / `sahil87/homebrew-tap` explanations and test fixtures
- Pulled `content/*/README.md`, `content/*/site/*.md`, and `help/*.json` files

- **GIVEN** `git diff` is inspected against the merge base
- **WHEN** checking modified paths and diffs
- **THEN** `public/install`, `public/link`, `scripts/link-endpoint.test.mjs`, `TerminalPrompt.astro`, `content/**`, and `help/**` have zero modifications
- **AND** `shllai/tap` or `shllai/homebrew-tap` appears nowhere in the repository

### Non-Goals

- Hand-editing pulled `content/*/README.md`, `content/*/site/*.md`, or `help/*.json` — refreshed post-merge by user action `RW` (`Refresh: Help` & `Refresh: README`).
- Changing `fab/project/config.yaml` `project.name` (`hexokit-site`) — internal Fab identifier, not a GitHub URL.
- Rewriting historical changelog entries (e.g., `fab/project/constitution.md` changelog 2.1.4) or historical `docs/findings/` memos.

## Tasks

### Phase 1: Workflows & Site Libraries

- [x] T001 Update `.github/workflows/refresh-readme.yml` so both lockstep `tools=(...)` arrays map `shll` to `"shll:shll-cli"`, replace `sahil87/$repo` with `shllai/$repo` for `raw.githubusercontent.com`, `codeload.github.com`, and group labels, and update adjacent comments <!-- R1 -->
- [x] T002 [P] Update `sites/astro-starlight-terminal1/src/lib/tool-roster.mjs` (`shll` `repo: 'shll-cli'`), `src/lib/tool-slugs.ts`, `src/lib/github-stars.ts` (`GITHUB_API_REPOS`), and `src/lib/landing-data.ts` (`GITHUB_URL`), along with unit tests in `scripts/tool-roster.test.mjs`, `scripts/github-stars.test.mjs` (adding `shll` → `shll-cli` test), `scripts/landing-data.test.mjs`, and comments in `scripts/check-shll-ai-redirects.mjs` <!-- R2 -->

### Phase 2: Components, Endpoint, Docs & Repo Metadata

- [x] T003 [P] Update `github.com/sahil87/...` → `github.com/shllai/...` across `sites/astro-starlight-terminal1/src/components/{GithubButton,HeaderNav,Head,CommandReference,VersionTable,ReadmeSlice}.astro`, update `src/components/Footer.astro` license link to `https://github.com/shllai/hexokit-website/blob/main/LICENSE`, and update `src/pages/.well-known/security.txt.ts` to `https://github.com/shllai/.github/...` <!-- R3 -->
- [x] T004 [P] Update `sites/astro-starlight-terminal1/src/content/docs/desktop.md`, `sites/astro-starlight-terminal1/src/content/docs/toolkit/install.md`, `README.md`, `justfile`, `sites/astro-starlight-terminal1/src/assets/logo.svg`, `fab/project/constitution.md` § External Links, `fab/project/context.md`, and `sites/astro-starlight-terminal1/docs/memory/site/landing-page.md` while keeping personal `github.com/sahil87` author links and legacy `sahil87/tap` explanations intact <!-- R4 -->

### Phase 3: Verification & Guardrail Audit

- [x] T005 Run full verification (`just setup` if `node_modules` absent, `just verify`, `node scripts/check-shll-ai-redirects.mjs` inside `sites/astro-starlight-terminal1/`) and verify via diff/grep that all R5 guardrails hold and no stale `github.com/sahil87/<repo>` or `api.github.com/repos/sahil87` URLs remain in `src/` or `dist/` (excluding personal `https://github.com/sahil87` and pulled `content/` slices) <!-- R5 -->

## Acceptance

### Functional Completeness

- [x] A-001 R1: `.github/workflows/refresh-readme.yml` fetches raw READMEs from `https://raw.githubusercontent.com/shllai/$repo/$branch/README.md` and tarballs from `https://codeload.github.com/shllai/$repo/tar.gz/$branch`, and both `tools=(...)` arrays contain `"shll:shll-cli"` *(verified at `.github/workflows/refresh-readme.yml:139,154,222,240`)*
- [x] A-002 R2: `src/lib/tool-roster.mjs` sets `shll`'s `repo` to `'shll-cli'`, `src/lib/github-stars.ts` sets `GITHUB_API_REPOS = 'https://api.github.com/repos/shllai'`, and `src/lib/landing-data.ts` exports `GITHUB_URL = 'https://github.com/shllai/hexokit'` *(verified at `tool-roster.mjs:60`, `github-stars.ts:34`, `landing-data.ts:94`)*
- [x] A-003 R3: All seven Astro components (`GithubButton`, `HeaderNav`, `Head`, `CommandReference`, `VersionTable`, `ReadmeSlice`, `Footer`) and `src/pages/.well-known/security.txt.ts` emit `https://github.com/shllai/...` URLs (with `shllai/hexokit-website/blob/main/LICENSE` in `Footer.astro` and `shllai/.github/...` in `security.txt.ts`) *(verified in source and built `dist/`)*
- [x] A-004 R4: `src/content/docs/desktop.md`, `src/content/docs/toolkit/install.md`, and repo metadata docs (`README.md`, `justfile`, `src/assets/logo.svg`, `fab/project/constitution.md`, `fab/project/context.md`, `sites/astro-starlight-terminal1/docs/memory/site/landing-page.md`) reference `shllai/*` and `hexokit-website` with `https://shll.ai/install` *(verified via diff and repo-wide grep)*

### Behavioral Correctness

- [x] A-005 R2: `just test` passes with updated assertions in `github-stars.test.mjs`, `landing-data.test.mjs`, and `tool-roster.test.mjs`, including a test confirming `getStarCount('shll')` requests `https://api.github.com/repos/shllai/shll-cli` *(verified via `just verify`: 332/332 tests pass)*
- [x] A-006 R3: `just build` and `node scripts/check-shll-ai-redirects.mjs` succeed cleanly, and built output (`dist/.well-known/security.txt`, `dist/index.html`, `dist/shll/index.html`) emits the migrated `shllai/*` URLs *(verified: 90 pages built, 149 fixture paths / 242 map entries checked, `dist/` URLs inspected)*

### Scenario Coverage

- [x] A-007 R5: `git diff --name-only` confirms `public/install`, `public/link`, `scripts/link-endpoint.test.mjs`, `TerminalPrompt.astro`, `content/**`, and `help/**` are untouched, personal `https://github.com/sahil87` author links remain intact, and zero occurrences of `shllai/tap` or `shllai/homebrew-tap` exist *(verified via `git diff --name-only` and `rg`)*

### Edge Cases & Error Handling

- [x] A-008 R1: `refresh-readme.yml` preserves `shll`'s local output slug (`content/shll/README.md` and `content/shll/site/`) while pulling from upstream repo `shllai/shll-cli`, matching `tool-roster.mjs` (`slug: 'shll'`, `repo: 'shll-cli'`) *(verified in both workflow pull steps)*

### Code Quality

- [x] A-009 Pattern consistency: Edits follow existing project conventions (comments, formatting, roster-derived URLs via `repoFor` / `TOOL_ROSTER`, zero new dependencies) *(verified across all 25 non-change-artifact files)*
- [x] A-010 No unnecessary duplication: Existing roster helpers (`repoFor`, `TOOL_ROSTER`) continue to single-source repo slugs without introducing redundant constants or parallel lists *(verified)*

## Notes

- Check items as you review: `- [x]`
- All acceptance items must pass before `/fab-continue` (hydrate)
- If an item is not applicable, mark checked and prefix with **N/A**: `- [x] A-NNN **N/A**: {reason}`

## Deletion Candidates

None — this change migrates existing org/repo URLs and roster metadata without making existing code redundant.

## Assumptions

| # | Grade | Decision | Rationale | Scores |
|---|-------|----------|-----------|--------|
| 1 | Certain | Group M1 edits into 5 cohesive tasks (workflow, libs+tests, components+security.txt, docs+metadata, verification) | Directly mirrors the M1 Brief's logical boundaries and keeps each task focused and independently verifiable | S:95 R:95 A:95 D:95 |

1 assumptions (1 certain, 0 confident, 0 tentative).
