# Intake: Migrate hexokit-website to `shllai` GitHub Org (Plan Step M1)

**Change**: 261218-70j8-shllai-org-migration
**Created**: 2026-12-18

## Origin

> Execute step M1 (Migrate refresh-readme.yml, tool-roster.mjs (shll-cli), github-stars.ts, Astro components & site docs to shllai/*) of the plan at /home/sahil/code/shllai/hexokit/fab/plans/sahil/26-12-18-shllai-org-migration.md. Read the whole plan first (Decisions and Rules bind you), then implement only the M1 Brief.

One-shot invocation derived from the cross-repo migration plan `/home/sahil/code/shllai/hexokit/fab/plans/sahil/26-12-18-shllai-org-migration.md` (written 2026-12-18 from a `/fab-discuss` audit in `hexokit`). This change implements **only Step M1** (`hexokit-website`) while adhering to all binding Decisions and Guardrails in the plan.

Key binding decisions from the plan (do not reopen):
- All toolkit repos moved from `github.com/sahil87/*` to `github.com/shllai/*`, with `sahil87/shll` renamed to `shllai/shll-cli` and `sahil87/hexokit-site` renamed to `shllai/hexokit-website`.
- Canonical install & link URLs are `https://shll.ai/install` and `https://shll.ai/link` everywhere — never `hexokit.com/install` or `hexokit.com/link`.
- `sahil87/homebrew-tap` is deprecated and stays under `sahil87` (`github.com/shllai/homebrew-tap` is 404). Keep any legacy-bridge explanation naming `sahil87/homebrew-tap` or `sahil87/tap` untouched.
- Keep personal author link `https://github.com/sahil87` (`TerminalPrompt.astro`, `README.md`), the frozen 4-line legacy forwarders in `sites/astro-starlight-terminal1/public/{install,link}` (plus `scripts/link-endpoint.test.mjs`), and generated `content/*/README.md` / `content/*/site/*.md` untouched (generated content is refreshed post-merge by user action `RW`).

## Why

All toolkit repositories have transferred from `github.com/sahil87/*` to `github.com/shllai/*` (with `shll` renamed to `shll-cli` and this repo renamed from `hexokit-site` to `hexokit-website`). Leaving `hexokit-website` pointing at `sahil87/*` causes:

1. **Fragile `301` redirect dependency in scheduled CI and build-time fetches**: `.github/workflows/refresh-readme.yml` fetches raw READMEs (`raw.githubusercontent.com/sahil87/$repo/...`) and docs/site tarballs (`codeload.github.com/sahil87/$repo/tar.gz/...`) using the old org and the old `shll` repo name, and `src/lib/github-stars.ts` queries `https://api.github.com/repos/sahil87/<repo>` at build time.
2. **Stale outbound links, JSON-LD metadata, and security policy links**: Every tool page's `GithubButton`, `HeaderNav`, `Footer` license link, `VersionTable`, `CommandReference`, `ReadmeSlice`, `Head.astro` JSON-LD `SoftwareApplication.url`, `landing-data.ts`, `/.well-known/security.txt`, and hand-authored docs (`desktop.md`, `toolkit/install.md`) still link to `github.com/sahil87/*` (including `sahil87/shll` and `sahil87/hexokit-site`). Constitution § External Links mandates keeping outbound toolkit links accurate.
3. **Roster mismatch for `shll`**: `src/lib/tool-roster.mjs` still maps `shll`'s `repo` field to `'shll'` instead of `'shll-cli'`, so every roster-driven consumer (`GithubButton`, `github-stars.ts`, `Head.astro`, `VersionTable`, `CommandReference`, `ReadmeSlice`) points at the renamed slug.

Migrating all site-owned workflow URLs, roster metadata, components, endpoints, docs, and unit tests directly to `shllai/*` (with `shll-cli` for `shll` and `hexokit-website` for this repo) eliminates redirect fragility and aligns `hexokit.com` with the rest of the Wave 1 migration before user action `RW` refreshes the pulled `content/` and `help/` mirrors.

## What Changes

### 1. Scheduled README & `docs/site` Pull Workflow (`.github/workflows/refresh-readme.yml`)

Update both `Pull + extract each tool README` (lines ~106–160) and `Pull + mount each tool docs/site tree` (lines ~210–245), keeping the two `tools=(...)` arrays in lockstep:

- Change `"shll:shll"` → `"shll:shll-cli"` in both `tools=(...)` arrays.
- Replace `sahil87/$repo` with `shllai/$repo` in:
  - `url="https://raw.githubusercontent.com/shllai/$repo/$branch/README.md"`
  - `url="https://codeload.github.com/shllai/$repo/tar.gz/$branch"`
  - `echo "::group::$slug (repo: shllai/$repo)"` and `echo "::group::$slug docs/site (repo: shllai/$repo)"`
- Update adjacent workflow comments referencing `github.com/sahil87/<repo>` and `sahil87/hexokit` to `github.com/shllai/<repo>` and `shllai/hexokit` (noting `shll` now has slug `shll` ≠ repo `shll-cli`).

### 2. Site Library Modules (`sites/astro-starlight-terminal1/src/lib/`)

- **`src/lib/tool-roster.mjs`**:
  - Line 60: update the `shll` record's `repo` from `'shll'` to `'shll-cli'`:
    ```js
    { slug: 'shll',    label: 'shll',    mount: 'shll',    repo: 'shll-cli', formula: 'shll',    binary: 'shll' },
    ```
  - Update JSDoc comments referencing `under sahil87/` and `sahil87/hexokit` → `under shllai/` and `shllai/hexokit` (preserving legacy `sahil87/tap` context without renaming it to `shllai/tap`).
- **`src/lib/tool-slugs.ts`**:
  - Line 38: update `ToolRecord['repo']` JSDoc comment from `under sahil87/` to `under shllai/`.
- **`src/lib/github-stars.ts`**:
  - Line 34: change `const GITHUB_API_REPOS = 'https://api.github.com/repos/sahil87';` → `const GITHUB_API_REPOS = 'https://api.github.com/repos/shllai';`.
  - Lines 5, 44: update JSDoc comments to reference `shllai`.
- **`src/lib/landing-data.ts`**:
  - Line 94: change `export const GITHUB_URL = \`https://github.com/sahil87/${hexokitRepo}\`;` → `export const GITHUB_URL = \`https://github.com/shllai/${hexokitRepo}\`;`.
- **`src/lib/shll-ai-redirects.ts` & `src/pages/shll-ai-redirects.json.ts`**:
  - Verified clean of runtime `sahil87/` URLs and `hexokit.com/{install,link}` URLs (`SHLL_AI_ORIGIN` is `'https://shll.ai'`; `KEEP_ON_SHLL_AI` is `['/install', '/versions.json']`). Leave historical X2 `sahil87/shll.ai` cutover comments untouched or clarify only if non-historical.

### 3. Astro Components (`sites/astro-starlight-terminal1/src/components/`)

Update `github.com/sahil87/...` → `github.com/shllai/...` across all roster-driven and site-link components:

- **`src/components/GithubButton.astro`**:
  - Line 46: `const href = \`https://github.com/shllai/${repo}\`;`
  - Line 53: `<span class="gh-slug">github.com/shllai/{repo}</span>`
  - Update comments (lines 5, 28, 35) from `sahil87` → `shllai`.
- **`src/components/HeaderNav.astro`**:
  - Line 49: `{ label: 'GitHub', href: \`https://github.com/shllai/${hexokitRepo}\`, current: undefined },`
  - Line 16: update comment `sahil87/hexokit` → `shllai/hexokit`.
- **`src/components/Head.astro`**:
  - Line 105 (homepage JSON-LD): `url: \`https://github.com/shllai/${repoFor('hexokit')}\`,`
  - Line 149 (per-tool JSON-LD): `url: \`https://github.com/shllai/${repoFor(slug)}\`,`
- **`src/components/CommandReference.astro`**:
  - Line 109: `githubUrl = \`https://github.com/shllai/${repo}\`;`
  - Lines 96, 104: update comments `sahil87/` → `shllai/`.
- **`src/components/VersionTable.astro`**:
  - Line 50: `repo: \`https://github.com/shllai/${t.repo}\`,`
- **`src/components/ReadmeSlice.astro`**:
  - Line 106: `const githubUrl = \`https://github.com/shllai/${repoFor(tool) ?? tool}\`;`
- **`src/components/Footer.astro`**:
  - Line 31: change `href="https://github.com/sahil87/hexokit-site/blob/main/LICENSE"` → `href="https://github.com/shllai/hexokit-website/blob/main/LICENSE"`.
  - Keep the line 22 comment about LinkedIn handle `ahujasahil` vs personal GitHub username `sahil87` unchanged.
- **`src/components/InstallOneLiner.astro`**:
  - Already uses `https://shll.ai/install` (line 78) — no change needed.

### 4. Security Endpoint (`sites/astro-starlight-terminal1/src/pages/.well-known/security.txt.ts`)

- Line 29: `const SECURITY_POLICY_URL = 'https://github.com/shllai/.github/blob/main/SECURITY.md';`
- Line 30: `const ADVISORY_URL = 'https://github.com/shllai/.github/security/advisories/new';`
- Line 7: update comment `@sahil87/.github` → `shllai/.github`.
- Aligns with plan Step S1 (`shll.ai`'s `renderSecurityTxt()`) and Step K1 (retiring `sahil87/.github/SECURITY.md` for moved toolkit repos).

### 5. Site-Authored Docs (`sites/astro-starlight-terminal1/src/content/docs/`)

- **`src/content/docs/desktop.md:14`**:
  - `https://github.com/sahil87/hexokit/releases` → `https://github.com/shllai/hexokit/releases`
- **`src/content/docs/toolkit/install.md:20`**:
  - `[a few dozen auditable lines](https://github.com/sahil87/shll/blob/main/scripts/install.sh), published directly from \`sahil87/shll\`` → `[a few dozen auditable lines](https://github.com/shllai/shll-cli/blob/main/scripts/install.sh), published directly from \`shllai/shll-cli\``
- Audit confirmed no `hexokit.com/{install,link}` copy exists in `src/content/docs/` (all install commands already use `https://shll.ai/install`).

### 6. Unit Tests & Checker Scripts (`sites/astro-starlight-terminal1/scripts/`)

- **`scripts/github-stars.test.mjs`**:
  - Line 67: expect `'https://api.github.com/repos/shllai/d9qb-success'`.
  - Line 113: update mock body `{ full_name: 'shllai/x' }`.
  - Add a test verifying `getStarCount('shll')` queries `'https://api.github.com/repos/shllai/shll-cli'` via `repoFor('shll')`.
- **`scripts/landing-data.test.mjs`**:
  - Line 173: `assert.match(GITHUB_URL, /^https:\/\/github\.com\/shllai\/[\w.-]+$/);`
  - Line 174: `assert.equal(GITHUB_URL, 'https://github.com/shllai/hexokit');`
- **`scripts/tool-roster.test.mjs`**:
  - Add assertion verifying `repoFor('shll') === 'shll-cli'` while `shll`'s `slug` and `mount` remain `'shll'`.
- **`scripts/check-shll-ai-redirects.mjs`**:
  - Update comments on lines 24, 118, 127 from `sahil87/shll` → `shllai/shll-cli` and `hexokit-site` → `hexokit-website`.

### 7. Repo Metadata & Project Files

- **`README.md`**: update heading `# hexokit-site` → `# hexokit-website` and `[sahil87/hexokit](https://github.com/sahil87/hexokit)` → `[shllai/hexokit](https://github.com/shllai/hexokit)` (keep personal author link `[@sahil87](https://github.com/sahil87)` unchanged).
- **`justfile`**: update line 1 comment `# hexokit-site task runner` → `# hexokit-website task runner`.
- **`sites/astro-starlight-terminal1/src/assets/logo.svg`**: update line 2 provenance comment `sahil87/hexokit` → `shllai/hexokit`.
- **`fab/project/constitution.md`**: update line 29 External Links (`sahil87/*` → `shllai/*`); leave historical changelog entry 2.1.4 unchanged.
- **`fab/project/context.md`**: update lines 3, 11, 40 (`sahil87/hexokit` → `shllai/hexokit`, `sahil87/hexokit-site` → `shllai/hexokit-website`, `sahil87/<slug>` → `shllai/<slug>`).
- **`sites/astro-starlight-terminal1/docs/memory/site/landing-page.md`**: update line 134 `sahil87/<slug>` → `shllai/<slug>`.

### 8. Explicitly Unchanged (Guardrails)

- `sites/astro-starlight-terminal1/src/components/TerminalPrompt.astro` (`https://github.com/sahil87` personal author link) — MUST stay unchanged.
- `sites/astro-starlight-terminal1/public/install`, `sites/astro-starlight-terminal1/public/link`, and `sites/astro-starlight-terminal1/scripts/link-endpoint.test.mjs` — frozen 4-line legacy forwarders, MUST stay unchanged.
- Legacy `sahil87/homebrew-tap` / `sahil87/tap` explanations and parser test fixtures (`scripts/extract-readme.test.mjs`, `scripts/parse-help.test.mjs`) — MUST NOT be renamed to `shllai/tap`.
- Generated/pulled `content/*/README.md`, `content/*/site/*.md`, and `help/*.json` — MUST NOT be hand-edited (refreshed post-merge via `RW`).

## Affected Memory

- `build-deploy/deployment`: (modify) Update repo references (`shllai/hexokit-website`, `shllai/shll-cli`), `github-stars.ts` API base (`api.github.com/repos/shllai/<repo>`), and `refresh-readme.yml` `slug:repo` (`shll:shll-cli`, `shllai/<repo>`).
- `conventions/tool-roster`: (modify) Document `shll` as a `slug ≠ repo` entry (`repo: 'shll-cli'`) and update `github.com/sahil87/<repo>` → `github.com/shllai/<repo>`.
- `conventions/tool-page-rubric`: (modify) Update `GithubButton`, `HeaderNav`, `Footer` (`shllai/hexokit-website/blob/main/LICENSE`), `VersionTable`, and `github-stars.ts` URLs to `shllai/*`; align `InstallOneLiner` / landing install URL prose with `https://shll.ai/install`.
- `conventions/seo-social-meta`: (modify) Update homepage and per-tool JSON-LD `SoftwareApplication.url` from `github.com/sahil87/...` to `github.com/shllai/...`.
- `conventions/readme-extraction`: (modify) Update `refresh-readme.yml` `slug:repo` documentation (`shll:shll-cli` is now a `slug ≠ repo` pair alongside `hexokit:hexokit`) and `shllai/<repo>` fetch URLs.
- `conventions/docs-site-tree`: (modify) Update tarball URL to `https://codeload.github.com/shllai/<repo>/tar.gz/<branch>`.
- `conventions/redirect-map`: (modify) Update present-truth references to `shllai/shll-cli` and `hexokit-website`.

## Impact

- **CI workflow**: `.github/workflows/refresh-readme.yml` (daily README & `docs/site` puller).
- **Build-time data & endpoints**: `src/lib/tool-roster.mjs`, `src/lib/tool-slugs.ts`, `src/lib/github-stars.ts`, `src/lib/landing-data.ts`, `src/pages/.well-known/security.txt.ts`.
- **UI components**: `GithubButton.astro`, `HeaderNav.astro`, `Head.astro`, `CommandReference.astro`, `VersionTable.astro`, `ReadmeSlice.astro`, `Footer.astro`.
- **Site-authored docs**: `src/content/docs/desktop.md`, `src/content/docs/toolkit/install.md`.
- **Tests & verification**: `just setup` (if needed in fresh worktree), `just verify` (`validate` + `test` + `build`), and `node scripts/check-shll-ai-redirects.mjs` (full CI parity).
- **No new dependencies** (Constitution VI); static-first output preserved (Constitution I); no visual layout changes.

## Open Questions

None — all scope, target names, and guardrails are explicitly settled in `/home/sahil/code/shllai/hexokit/fab/plans/sahil/26-12-18-shllai-org-migration.md`.

## Assumptions

| # | Grade | Decision | Rationale | Scores |
|---|-------|----------|-----------|--------|
| 1 | Certain | Update `.well-known/security.txt.ts` `SECURITY_POLICY_URL` and `ADVISORY_URL` from `github.com/sahil87/.github` to `github.com/shllai/.github` | Directly matches plan S1 (`shll.ai` `renderSecurityTxt()`) and K1 (retiring `sahil87/.github/SECURITY.md` for moved toolkit repos), and sits inside `sites/astro-starlight-terminal1/src/` under M1's site-source audit | S:90 R:95 A:95 D:95 |
| 2 | Certain | Update `shll` repo to `shll-cli` in both `tool-roster.mjs` and both `tools=(...)` arrays in `refresh-readme.yml` while keeping `slug`/`mount`/`formula`/`binary` as `shll` | Explicitly specified in M1 Brief items 1 & 2 and plan Decisions table | S:100 R:95 A:100 D:100 |
| 3 | Certain | Leave `public/{install,link}`, `scripts/link-endpoint.test.mjs`, personal `github.com/sahil87` author links, `sahil87/tap` legacy references, and pulled `content/`/`help/` files unchanged | Explicitly bound by plan Decisions, Rules §7, and M1 Brief keep-unchanged list | S:100 R:95 A:100 D:100 |
| 4 | Certain | Update repo-level docs (`README.md`, `justfile`, `fab/project/{constitution,context}.md`, `src/assets/logo.svg`, `sites/astro-starlight-terminal1/docs/memory/site/landing-page.md`) and `check-shll-ai-redirects.mjs` comments to `shllai/*` and `hexokit-website` while keeping historical changelog/cutover entries intact | Present-truth consistency across site repo docs and Constitution § External Links; non-destructive and easily reversible | S:80 R:95 A:90 D:85 |
| 5 | Certain | Leave `fab/project/config.yaml` `project.name` (`hexokit-site`) unchanged | Internal Fab project identifier rather than a GitHub URL; avoids unnecessary config churn outside M1 Brief scope | S:85 R:95 A:90 D:85 |

5 assumptions (5 certain, 0 confident, 0 tentative, 0 unresolved).
