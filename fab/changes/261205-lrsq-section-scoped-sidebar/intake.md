# Intake: Section-scoped sidebar

**Change**: 261205-lrsq-section-scoped-sidebar
**Created**: 2026-12-05

## Origin

> Implement PR 2 of the hexokit.com page-structure proposal
> (https://claude.ai/artifact/LCWfFgDneDFaXriBZBpDX1). PR 1 (`vd8i`, #18) shipped the grouped sidebar.

Decisions made by the user in the `/fab-discuss` session (bind this change):

| Decision | Choice |
|---|---|
| Desktop in the header nav | Removed; `/desktop/` moves into Docs › Get started |
| Header Install link | Points at `/toolkit/install/` (the whole-toolkit install page) |
| Agent skill pages | Stay in the collapsed "For agents" group (unchanged here) |
| Who owns sidebar placement | The site (`sidebar-map.mjs`) |

Also found while starting: `main` is red. #17 (add gig to the roster) was branched before #18 merged, so
`gig` has no `SIDEBAR_MAP` entry and two `sidebar-map.test.mjs` self-checks fail. This change adds it.

## Why

Starlight renders the whole sidebar tree on every page: a HexoKit page scrolls past the Toolkit, every tool
and Reference; a tool page scrolls past HexoKit's 25 entries; prev/next runs from the last HexoKit page into
the Toolkit. The toolkit-wide standards hide inside shll's group, Reference is a group of one, and Desktop
(a 14-line HexoKit page) holds a header slot.

## What Changes

Paths relative to `sites/astro-starlight-terminal1/`.

1. **Two site sections.** `SITE_SECTIONS` + `sectionForPath(pathname)` in `src/lib/sidebar-map.mjs`:
   Docs (`/docs/*`, `/desktop/`) and Toolkit (everything else). The config's `sidebar:` becomes exactly two
   top-level groups with those labels:
   - **Docs** — `toolSidebarItems('hexokit')`, whose Get started now also lists Desktop app (a new
     `{ slug, section, label }` map entry form).
   - **Toolkit** — Start here (Overview · Install everything · Philosophy) · Workflows (Daily flow · Start a
     new change) · Tools (HexoKit → `/docs/`, then each companion collapsed) · Reference (Command index) ·
     For tool authors (collapsed; shll's standards).
2. **Detached map sections.** A map section may be `detached`: left out of the tool's items and returned
   separately. shll's standards become a detached section read by `toolSidebarSection('shll', 'standards')`.
   URLs stay `/shll/standards/*`. The per-tool build is cached per config evaluation.
3. **Route middleware** `src/routeData.ts` (`routeMiddleware` in the config): replace the route's sidebar with
   the current section's group, unwrapped, and re-derive prev/next inside it (pure helpers in
   `src/lib/scope-sidebar.ts`). Pages with `prev`/`next` frontmatter keep Starlight's pagination (none today).
4. **Section switcher** — `Sidebar` override `src/components/Sidebar.astro`: Docs | Toolkit tabs above
   Starlight's `<Default />`, shown below 50rem only (the header nav is hidden there).
5. **Header nav** — `HeaderNav.astro`: Docs · Toolkit · Install · GitHub; the current section is
   `aria-current` (on `/toolkit/install/`, Install instead).
6. **gig** — `SIDEBAR_MAP.gig` with the companion order and no Workflows entry (gig publishes none).
7. **Tests** — `sidebar-map.test.mjs` (gig, slug entries, detached section, `sectionForPath`, relaxed
   companion order for tools without Workflows) and new `scope-sidebar.test.mjs`.

## Affected Memory

- `conventions/tool-page-rubric`: (modify) header nav links; Sidebar Coupling gains the section-scoped
  sidebar; Tools group placement; new design decision.
- `conventions/docs-site-tree`: (modify) map `slug` entries, detached sections, cached build, gig.

## Impact

**New**: `src/routeData.ts`, `src/lib/scope-sidebar.ts`, `src/components/Sidebar.astro`,
`scripts/scope-sidebar.test.mjs`.
**Modified**: `src/lib/sidebar-map.mjs`, `src/lib/docs-site-sidebar.mjs`, `src/components/HeaderNav.astro`,
`astro.config.mjs`, `scripts/sidebar-map.test.mjs`, the site README tree, two memory files.
**Untouched**: every URL and redirect; page bodies; `content/**`; dependencies (Constitution VI).
**Live effect**: on deploy every page shows only its section's sidebar; the header loses Desktop and gains
Install.

## Open Questions

None.

## Assumptions

| # | Grade | Decision | Rationale | Scores |
|---|-------|----------|-----------|--------|
| 1 | Confident | Section membership by pathname, not by which sidebar entry is current | Two entries link `/docs/` (Docs › Overview and Toolkit › Tools › HexoKit), so a current-entry rule would depend on Starlight's first-match order; the pathname rule also decides which prev/next links are same-section | S:80 R:90 A:85 D:80 |
| 2 | Confident | Route middleware + a thin `Sidebar` override, not the `starlight-sidebar-topics` plugin | Same result with no new dependency (Constitution VI); middleware is Starlight's documented route-data seam | S:80 R:85 A:85 D:80 |
| 3 | Confident | Switcher shown only below 50rem | Desktop already shows the sections in the header nav; duplicating them in the sidebar adds noise | S:75 R:95 A:80 D:75 |
| 4 | Certain | Fix the gig map entry here rather than in a separate PR | It is a one-entry fix to a file this change already edits, and main's tests are red until it lands | S:90 R:95 A:90 D:90 |
