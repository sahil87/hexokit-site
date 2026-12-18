---
type: memory
description: "Single site-authored tool roster (`src/lib/tool-roster.mjs`, plain ESM for config-eval; typed re-export `tool-slugs.ts`): four-name records (`slug`, `mount`, `repo` under `shllai/`, `formula`/`binary`) plus `legacyMounts` and lookup helpers (`mountFor`, `slugForMount`, `repoFor`, `labelFor`, `isToolSlug`, `isToolMount`). HexoKit mounts at `docs` (`run-kit` in `legacyMounts`) and `shll` maps to repo `shll-cli`; no consumer hardcodes `/<slug>/` or `shllai/<slug>`."
---
# Tool Roster

**Domain**: conventions

## Overview

`src/lib/tool-roster.mjs` is the **one** site-authored roster of the toolkit's tools. Every consumer that needs a tool's URL, repo, or label resolves it through this module — no consumer hardcodes `/<slug>/`, `shllai/<slug>`, or a private roster array. The roster is deliberately site-authored (the `VersionTable` precedent: the producer repos do not dictate the site's route map), fixed, and dependency-free — no disk read (Constitution VI).

It exists because "slug" previously did five jobs at once (help file, content collector, URL segment, brew formula, GitHub repo) and the roster was copied across ~8 places (`tool-slugs.ts`, a config-eval copy in `astro.config.mjs`, `llms.ts`, private `ROSTER` arrays in `ToolsIndex`/`VersionTable`, the bash tables in both cron workflows). HexoKit is the first tool whose slug ≠ URL mount ≠ repo, so the implicit equalities are now explicit fields on one shared record (it5d).

## The four-name rule

Each `ToolRecord` carries:

| Field | Names | Used by |
|-------|-------|---------|
| `slug` | `help/<slug>.json`, `content/<slug>/README.md`, `content/<slug>/site/**`, the `docs`-collection overview entry's owning tool | every consumer that reads pulled data |
| `label` | the display name (`HexoKit`, `fab-kit`, …) | JSON-LD `SoftwareApplication.name`, sidebar/llms headings, directory listings |
| `mount` | the URL segment: `/<mount>/`, `/<mount>/readme/`, `/<mount>/commands/`, `/<mount>/<docs-site-path>/` | routes, sidebar, redirects, breadcrumbs, llms bullets, route-id gates |
| `repo` | `github.com/shllai/<repo>` | README/tarball pull source, GithubButton, star count, JSON-LD `url` |
| `formula` / `binary` | legacy `sahil87/tap/<formula>` / `<binary> help-dump` | `refresh-help.yml` (carried in the roster for the one-table-of-truth reading) |
| `legacyMounts` | former URL segments that redirect to `mount` | the in-site redirect enumeration (`site-redirects.mjs`) and the cross-site map's `rules` (`run-kit` → `docs`; see [redirect-map](/conventions/redirect-map.md)) |

HexoKit's record is `{ slug: 'hexokit', label: 'HexoKit', mount: 'docs', repo: 'hexokit', formula: 'hexokit', binary: 'hexokit', legacyMounts: ['run-kit'] }` — the product's pulled data is keyed `hexokit`, its source repo is `shllai/hexokit`, its formula/binary are `hexokit`, and its pages mount at `/docs/`; `run-kit` survives only as the legacy mount. `shll`'s record is `{ slug: 'shll', label: 'shll', mount: 'shll', repo: 'shll-cli', formula: 'shll', binary: 'shll' }` (`slug` ≠ `repo`, resolving to `shllai/shll-cli`, 70j8). For the other companions `slug == mount == repo`; `fab-kit`'s binary is `fab`. Substrate identifiers (`rk`, `RK_*`, …) are never part of this table.

## Helpers and display order

Exports: `TOOL_ROSTER` (the records), `TOOL_SLUGS` (derived — never a second list), and the helpers `mountFor(slug)`, `slugForMount(segment)` (**null** when the segment is not a tool mount — `toolkit`, `reference`, `desktop`), `repoFor(slug)`, `labelFor(slug)`, `isToolSlug(slug)`, `isToolMount(segment)`.

Display order is **the product first, then the companions, then shll**: `hexokit, fab-kit, wt, idea, tu, hop, gig, shll`. Every iterating surface (the sidebar Tools group, `ToolsIndex`, `VersionTable`, the llms endpoints) follows the roster order. The landing hexagon does **not**: its six edges (`hexokit, fab-kit, gig, wt, tu, hop`, change `9noz`) are a curated landing set in their own order, held in `TOOLKIT_EDGES` — the roster order is never re-derived from it.

`tool-slugs.ts` is the typed re-export for the TS graph: it keeps its pre-roster export names (`TOOL_SLUGS`, `ToolSlug`, `isToolSlug`) so existing imports compile unchanged, adds the `ToolRecord` type, and re-exports the helpers. `astro.config.mjs` and `docs-site-sidebar.mjs` import the `.mjs` directly.

Consumers routed through the roster include: `astro.config.mjs` (redirects + sidebar), `[mount]/[...path].astro` (the dynamic docs/site route), `docs-site-sidebar.mjs` (sidebar links + redirect enumeration), `commands-toc.ts` / `readme-toc.ts` (route-id gates return the slug via `slugForMount`), `Head.astro` (the mount-gated JSON-LD dispatcher), `GithubButton.astro` / `github-stars.ts` / `CommandReference.astro` (GitHub URLs via `repoFor`), `ToolsIndex.astro` / `VersionTable.astro` (shared roster, build-stop posture), `CommandIndex.astro`, `InstallOneLiner.astro`, `llms.ts` (`TOOLS` derived), the terminal island's serialized slug→mount map, and `src/lib/landing-data.ts`.

**The landing page is a roster consumer.** [`/`](../../../sites/astro-starlight-terminal1/docs/memory/site/landing-page.md) resolves through `src/lib/tool-slugs.ts` rather than hardcoding any path:

- **`mountFor(slug)`** builds all six tool hrefs on the toolkit hexagon (the HexoKit edge resolves to `/docs/`), wrapped in a `mountHref` helper that **throws naming the slug** when it is not in the roster, so an unrostered edge fails the build instead of emitting `/null/` (the `HeaderNav`/`GithubButton` guard idiom).
- **`labelFor`**-shaped display: each edge carries its own visible `label` alongside the roster `slug`, so the mark's labels stay short without the roster owning presentation.
- **`repoFor('hexokit')`** builds the hero's GitHub CTA and the footer's GitHub link as `https://github.com/shllai/${repo}` — the same idiom `HeaderNav.astro` uses, so the URL follows the roster through any future repo rename.
- **`isToolSlug`** gates the contract test (`scripts/landing-data.test.mjs`), which asserts every tool edge is a real roster slug and links `` `/${mountFor(slug)}/` ``. HexoKit's mount already differs from its slug, so a hardcoded `/<slug>/` is a live bug class on this page, not a hypothetical one — the test is what keeps it from reappearing.

## Design Decisions

### One roster module, plain ESM
**Decision**: `tool-roster.mjs` is the single source of every tool's slug/label/mount/repo/formula/binary; `tool-slugs.ts` is a typed re-export; `astro.config.mjs` and `docs-site-sidebar.mjs` import the `.mjs` directly.
**Why**: HexoKit is the first tool whose slug ≠ URL segment ≠ repo, so the implicit equalities eight consumers assumed must become explicit in one place; `.mjs` is what loads at Astro config-eval time (the `docs-site-sidebar.mjs` precedent).
**Rejected**: keeping `tool-slugs.ts` as the roster plus a hand-synced config-eval copy — the copy is exactly the drift this removes.
*Introduced by*: 260910-it5d-hexokit-site-structure
