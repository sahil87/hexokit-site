# Intake: Sidebar intent groups

**Change**: 261205-vd8i-sidebar-intent-groups
**Created**: 2026-12-05

## Origin

> Implement PR 1 ("Groups, order and labels") of the hexokit.com page-structure proposal
> (https://claude.ai/artifact/LCWfFgDneDFaXriBZBpDX1), agreed in a `/fab-discuss` session started
> from the shll repo on 2026-12-05.

The proposal splits the restructure into three PRs. This change is only PR 1. The decisions the user
made in that session bind this change and later ones:

| Decision | Choice |
|---|---|
| Desktop in the header nav | Removed; Desktop moves into Docs › Get started (**PR 2**, not here) |
| Header Install link | Points at `/toolkit/install/` (**PR 2/3**, not here) |
| Agent skill pages | Kept in the sidebar, in a **collapsed** "For agents" group |
| Who owns sidebar labels and grouping | **The site** — a site-authored map now; producer frontmatter only if the map later drifts often |

## Why

**The problem.** The sidebar lists each tool's pulled `docs/site` pages in filename order, labelled with
the page's full first H1 (`docsSiteSidebarItems` in `src/lib/docs-site-sidebar.mjs`). For HexoKit that is
one flat list of 25 entries:

- Install & access is 9th, after "GUI"; `rk riff` — the page HexoKit calls "the primary way to start agent
  work" — is last because its file is `workflows.md`. Prev/next pagination follows the same order.
- Labels wrap over two or three lines ("Cron Schedule Kinds — Four Ways a Clock Can Wake an Agent"), and
  the same kind of page is named differently per tool (`Install` / `Install guide` / `Installing wt` /
  `Install & shell wiring`; `fab skill bundle` / `hop — agent skill bundle` / `tu — agent usage bundle`).
- 12 of the 25 HexoKit entries are agent skill pages (`HexoKit skill: …`) at the same level as human
  guides, and the skill bundle's index sorts after its 11 subpages (`skill/` before `skill.md`).
- shll's 9 toolkit standards sit flat inside the shll group, making it 15 entries long.

**If we don't.** Every new page a producer repo publishes lands at an arbitrary alphabetical position with
whatever H1 it has, so the sidebar keeps getting harder to scan.

**Why this shape.** A site-authored map decides group, order and label per page. Producer repos keep
owning their H1 (it stays the page title); the site owns navigation — the same split `tool-roster.mjs`
already states ("the producer repos do not dictate the site's route map"). Alternatives rejected in the
proposal: producer frontmatter (7 repos + a standard change), and grouping by producer folders (moves URLs,
needs redirects everywhere).

## What Changes

All paths are relative to `sites/astro-starlight-terminal1/`.

### 1. `src/lib/sidebar-map.mjs` (new) — the site-authored map

Plain dependency-free ESM (loads at config-eval time like `tool-roster.mjs`). Per tool slug, an ordered
list of **sections** (a section with no label renders its pages inline; a labelled one renders as a nested
Starlight group, optionally `collapsed`) and an ordered list of **pages**, each `{ path, section, label }`.
Paths are `docs/site` route paths (`install`, `skill/mux`), plus three site-owned pseudo-paths for the
hand-authored pages: `@overview`, `@readme`, `@commands`.

HexoKit (`/docs/`):

| Section | Pages (label ← path) |
|---|---|
| Get started | Overview ← `@overview` · Install & access ← `install` · Spawn workspaces ← `workflows` |
| Guides | Boards · Notifications · Host desktop (GUI) ← `gui` · Agent hooks · Customizing tmux |
| Concepts | Status dots ← `status-dot` · Cron schedule kinds |
| For agents (collapsed) | Skill bundle ← `skill` · Guided tour ← `skill/tutorial` · Visual display · Agent messaging · mux verbs · Scheduling ← `skill/cron` · Restore sessions · Context handoff · Code editor · Host GUI ← `skill/gui` · Operator · Large changes ← `skill/change` |
| Reference | Commands ← `@commands` · README ← `@readme` · Telemetry & privacy ← `telemetry` |

Companions share one fixed order — Overview · Install · Workflows · *tool-specific pages* · Agent skill ·
Commands · README — with these tool-specific pages:

- fab-kit: Merge topologies ← `merge-topologies`, FKF format ← `fkf`
- shll: a collapsed **Standards** subgroup after README — CLI principles ← `standards/principles`,
  README & docs/site ← `standards/readme-extraction`, then help-dump, skill, shell-init, update, version,
  config-home, install-composition

### 2. `src/lib/docs-site-sidebar.mjs` — build each tool's items from the map

New export `toolSidebarItems(slug)` returns the tool's complete Starlight items (hand-authored pages as
`{ label, slug }`, pulled pages as `{ label, link }`, sections as nested groups; empty sections dropped).
Two report-only drift signals, printed once per build as `::warning::` lines (the same report-only stance
as the closure and help-dump lints — they never fail the build):

- **Unmapped page** — a committed `content/<slug>/site/**` page not in the map is still listed, in a
  trailing **More** group, labelled from its H1 with the short-label rule (text before ` — `, backticks
  removed). New producer pages therefore never disappear.
- **Stale entry** — a mapped path with no committed page is skipped.

`docsSiteSidebarItems` (flat H1 list) is removed — `toolSidebarItems` replaces its only caller.
`docsSiteRedirectEntries` is unchanged.

### 3. `astro.config.mjs` — use the map

The **Docs** group's items become `toolSidebarItems('hexokit')`; each companion under **Tools** becomes
`{ label, collapsed: true, items: toolSidebarItems(slug) }`. The Toolkit and Reference groups, the header
nav, and every URL are unchanged.

### 4. Tests — `scripts/sidebar-map.test.mjs` (new)

Pure-function tests over the map/builder with a fixture page list (no disk dependency in the core
builder): section order, collapsed flag, empty-section drop, `@` pseudo-path mapping, unmapped → More with
short label, stale entry skipped, and a map self-check (no duplicate paths per tool, every page names a
declared section, every tool in `TOOL_ROSTER` has an entry). No test asserts the live tree is fully
mapped: that would turn a new producer page into a red build, against the report-only stance.

### 5. Verification

`just test`, `just build`; screenshot `/docs/boards/` and `/wt/` at desktop and phone width to confirm the
grouped sidebar renders and the current page highlights inside a nested/collapsed group.

## Affected Memory

- `conventions/docs-site-tree`: (modify) the sidebar section — pulled pages are now placed by the
  site-authored `sidebar-map.mjs` (group, order, short label), with the unmapped → More and stale-entry
  `::warning::` signals; `docsSiteSidebarItems` replaced by `toolSidebarItems`.
- `conventions/tool-page-rubric`: (modify) per-tool sidebar order (Overview · Install · Workflows · … ·
  Agent skill · Commands · README) and the "README" label.

## Impact

**New**: `src/lib/sidebar-map.mjs`, `scripts/sidebar-map.test.mjs`.
**Modified**: `src/lib/docs-site-sidebar.mjs`, `astro.config.mjs`, the two memory files and generated indexes, and `docs/specs/readme-extraction-contract.md` §9 (its sidebar paragraph described the old flat list; found in review).
**Untouched**: every URL and redirect; `content/**` (producer-owned); `HeaderNav.astro`; page bodies.
**Dependencies**: none (Constitution VI). Output stays fully static.
**Live effect on merge**: the sidebar and prev/next order change on every page at the next deploy.

## Open Questions

None — grouping, labels and ownership were settled in the discussion.

## Assumptions

| # | Grade | Decision | Rationale | Scores |
|---|-------|----------|-----------|--------|
| 1 | Certain | Ship "README" (not "Readme") as the label in this PR rather than waiting for PR 3 | The proposal's per-tool template for PR 1 already shows "README"; splitting a one-word label across PRs adds churn | S:85 R:95 A:90 D:85 |
| 2 | Confident | Keep shll's standards inside shll (as a collapsed Standards subgroup) until PR 2 moves them to "For tool authors" | PR 2 introduces the section-scoped sidebar and the Toolkit groups; nesting them now already cuts the shll group from 15 to 7 rows | S:75 R:90 A:85 D:80 |
| 3 | Confident | Unmapped/stale signals are `::warning::` at config-eval, not a failing test or lint | Matches the repo's report-only lint stance; the daily pull must never be blocked by a new producer page | S:80 R:90 A:85 D:80 |
