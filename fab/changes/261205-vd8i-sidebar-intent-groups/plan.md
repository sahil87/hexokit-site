# Plan: Sidebar intent groups

**Change**: 261205-vd8i-sidebar-intent-groups
**Intake**: `intake.md`

## Requirements

### Sidebar placement

#### R1: A site-authored map places every tool's sidebar pages
`sites/astro-starlight-terminal1/src/lib/sidebar-map.mjs` SHALL export `SIDEBAR_MAP` with one entry per `TOOL_ROSTER` slug. Each entry SHALL declare ordered `sections` (`label: null` renders inline; a labelled section renders as a nested group, `collapsed` when set) and ordered `pages` `{ path, section, label }`. `path` is a docs/site route path or one of `@overview`, `@readme`, `@commands`. The module SHALL be dependency-free ESM, loadable at config-eval time.

- **GIVEN** the HexoKit entry
- **WHEN** the sidebar is built from the committed tree
- **THEN** the Docs group shows Get started · Guides · Concepts · For agents (collapsed) · Reference, with the pages and labels listed in the intake

#### R2: Companions share one fixed order
Every companion entry SHALL order its inline pages Overview · Install · Workflows · tool-specific pages · Agent skill · Commands · README. fab-kit SHALL add Merge topologies and FKF format; shll SHALL add a collapsed Standards subgroup with its nine standards.

#### R3: Unmapped and stale pages are report-only
A committed page absent from the map SHALL be listed in a trailing "More" group under `shortLabel(H1)` (text before ` — `, backticks removed). A mapped path with no committed page SHALL be skipped. Each case SHALL print one `::warning::sidebar-map:` line per build and SHALL NOT fail the build.

#### R4: The config uses the map; nothing else changes
`astro.config.mjs` SHALL build the Docs group from `toolSidebarItems('hexokit')` and each companion group from `toolSidebarItems(slug)`. `docsSiteSidebarItems` SHALL be removed. URLs, redirects, the header nav, the Toolkit and Reference groups, and page titles SHALL be unchanged.

## Tasks

### Phase 1: Map and builder

- [x] T001 Create `src/lib/sidebar-map.mjs` with `SITE_PAGES`, `MORE_LABEL`, `SIDEBAR_MAP`, `shortLabel` and the pure `buildToolSidebar(entry, mount, pages)` <!-- R1 R2 R3 -->
- [x] T002 Replace `docsSiteSidebarItems` with `toolSidebarItems(slug)` in `src/lib/docs-site-sidebar.mjs` (reads the tree, calls the builder, prints deduped `::warning::` lines); update its header and the redirect-collector comment <!-- R3 R4 -->
- [x] T003 Point the Docs and Tools groups in `astro.config.mjs` at `toolSidebarItems` <!-- R4 -->

### Phase 2: Tests and verification

- [x] T004 Add `scripts/sidebar-map.test.mjs`: map self-checks (roster coverage, unique paths, declared sections, label ≤ 24 chars, site pages placed, companion order) and builder cases (HexoKit sections, collapsed flag, empty-section drop, inline vs nested, unmapped → More, stale skipped, no map entry) <!-- R1 R2 R3 -->
- [x] T005 Run `just test` and `just build` (no `sidebar-map` warnings, 81 pages); screenshot `/docs/boards/` and `/shll/standards/help-dump/` to confirm grouping, collapsed-group expansion on the current page, and prev/next order <!-- R1 R2 R4 -->

## Acceptance

### Functional Completeness

- [x] A-001 R1: `SIDEBAR_MAP` has exactly the seven roster slugs and every page names a declared section
- [x] A-002 R2: every companion's inline labels start Overview · Install · Workflows and end Agent skill · Commands · README
- [x] A-003 R4: `grep docsSiteSidebarItems` outside `fab/changes/` returns nothing

### Behavioral Correctness

- [x] A-004 R1: on `/docs/boards/` the sidebar shows the five HexoKit sections with Boards highlighted under Guides, and prev/next reads Spawn workspaces ← Boards → Notifications
- [x] A-005 R2: on `/shll/standards/help-dump/` the collapsed Standards subgroup is expanded with help-dump highlighted
- [x] A-006 R3: a fixture page missing from the map is listed under More with its short label, and the live build prints no `sidebar-map` warning

### Removal Verification

- [x] A-007 R4: the built page count is unchanged (81) and no redirect or URL changed
