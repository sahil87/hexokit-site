# Plan: Section-scoped sidebar

**Change**: 261205-lrsq-section-scoped-sidebar
**Intake**: `intake.md`

## Requirements

#### R1: Each page shows only its section's sidebar
The config SHALL have exactly two top-level sidebar groups, labelled as `SITE_SECTIONS` (Docs, Toolkit). A page SHALL show only the group of `sectionForPath(pathname)`, unwrapped; `/docs/*` and `/desktop/` are Docs, every other path Toolkit.

- **GIVEN** `/docs/boards/` **THEN** the sidebar is Get started · Guides · Concepts · For agents · Reference and nothing from Toolkit
- **GIVEN** `/shll/standards/help-dump/` **THEN** the sidebar is Start here · Workflows · Tools · Reference · For tool authors, with help-dump current

#### R2: Prev/next stays inside the section
Pagination SHALL be re-derived from the scoped sidebar unless the page sets `prev`/`next` frontmatter.

- **GIVEN** `/docs/telemetry/` (last Docs page) **THEN** there is no Next link

#### R3: Toolkit section layout and detached standards
Toolkit SHALL be Start here · Workflows · Tools (HexoKit link, then companions) · Reference · For tool authors (collapsed). The standards SHALL come from a `detached` shll map section and SHALL NOT appear inside shll's group.

#### R4: Header nav and phone switcher
The header SHALL link Docs · Toolkit · Install (`/toolkit/install/`) · GitHub with the current section marked. Below 50rem the sidebar SHALL show a Docs | Toolkit switcher. Desktop SHALL appear in Docs › Get started and not in the header.

#### R5: gig is mapped
`SIDEBAR_MAP.gig` SHALL exist with the companion order and no Workflows entry; the build SHALL print no `sidebar-map` warning.

## Tasks

- [x] T001 Map: `SITE_SECTIONS`/`sectionForPath`, `{ slug }` entries, `detached` sections, Desktop in Get started, gig entry, shll standards detached <!-- R1 R3 R4 R5 -->
- [x] T002 `docs-site-sidebar.mjs`: cached per-tool build, `toolSidebarSection` <!-- R3 -->
- [x] T003 `src/lib/scope-sidebar.ts` + `src/routeData.ts`; register `routeMiddleware` <!-- R1 R2 -->
- [x] T004 `Sidebar.astro` switcher override; `HeaderNav.astro` links + `aria-current`; config sidebar to two groups <!-- R1 R3 R4 -->
- [x] T005 Tests: update `sidebar-map.test.mjs`, add `scope-sidebar.test.mjs`; `just test`, `just build`; screenshots of `/docs/boards/`, `/shll/standards/help-dump/`, `/docs/telemetry/`, `/toolkit/install/`, `/wt/` at 400px with the menu open <!-- R1 R2 R3 R4 R5 -->

## Acceptance

- [x] A-001 R1: `/docs/boards/` shows only the five Docs groups; `/shll/standards/help-dump/` shows only the five Toolkit groups
- [x] A-002 R2: `/docs/telemetry/` has Previous (README) and no Next; `/docs/boards/` reads Desktop app ← Boards → Notifications
- [x] A-003 R3: shll's group has no standards; For tool authors lists all nine
- [x] A-004 R4: the header reads Docs · Toolkit · Install · GitHub with the section underlined; at 400px the menu opens on the switcher
- [x] A-005 R5: 343/343 tests pass; the build makes 86 pages with no `sidebar-map` warning
