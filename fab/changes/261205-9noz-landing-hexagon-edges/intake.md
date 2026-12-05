# Intake: Landing hexagon edges

**Change**: 261205-9noz-landing-hexagon-edges
**Created**: 2026-12-05

## Origin

> The landing page's toolkit hexagon is out of date — the family keeps growing. Put HexoKit on top, drop
> Desktop, then fab-kit, gig, wt, tu, hop; idea is the one not shown. Roster order is not hexagon order —
> the hexagon order is only for the website.

Discussed in a `/fab-discuss` session on 2026-12-05 (after PRs #18 and #19). Decisions:

| Decision | Choice |
|---|---|
| Edges | HexoKit, fab-kit, gig, wt, tu, hop |
| Order | Clockwise from the top edge, as listed (wt before tu: plan → who → where → cost) |
| Off the hexagon | `desktop` (an app page, not a tool) and `idea` |
| Roster order | Unchanged. The hexagon order is landing-only |

## Why

The `#toolkit` section shows fab-kit, wt, idea, tu, hop and desktop around the mark and says "HexoKit is the
cockpit. Six small tools sit on its six edges". gig (rostered in #17) is missing while desktop, HexoKit's own
Mac app, holds an edge. The roster comments and memory still describe a "hexagon order" that the roster
follows, coupling a marketing choice to every listing.

## What Changes

Paths relative to `sites/astro-starlight-terminal1/`.

1. `src/lib/landing-data.ts` — `TOOLKIT_EDGES` becomes hexokit, fab-kit, gig, wt, tu, hop, all via
   `mountHref`. New blurbs: HexoKit "every tmux pane, live in your browser.", gig "which agent and model plays
   each role." (6–7 words, the a9xx convention). `ToolkitEdge` drops the desktop case; the edge comment says
   the set and order are landing copy, independent of the roster.
2. `src/components/ToolkitHexagon.astro` — lead becomes "HexoKit and five small CLIs, one on each edge.
   `shll` installs them all."; header comment updated.
3. `src/lib/tool-roster.mjs`, `src/components/VersionTable.astro` — comments no longer describe the roster
   order as "the hexagon order". The roster array is unchanged.
4. `scripts/landing-data.test.mjs` — every edge is a roster tool linking its mount; the HexoKit edge links
   `/docs/`; order pinned to the new six. The desktop-edge test is removed.

## Affected Memory

- `site/landing-page` (site memory root): (modify) edge set, order rationale, blurbs, new design decision.
- `conventions/tool-roster`: (modify) display order decoupled from the hexagon; `mountFor` builds six edges.
- `conventions/tool-page-rubric`: (modify) the hexagon blurb list names the six edge tools.

## Impact

**Modified**: the four source files and the test above, three memory files. **Untouched**: roster order,
sidebar, `/toolkit/` page, URLs, dependencies. **Live effect**: the landing's hexagon and list change on deploy.

## Open Questions

None.

## Assumptions

| # | Grade | Decision | Rationale | Scores |
|---|-------|----------|-----------|--------|
| 1 | Confident | Lead copy "HexoKit and five small CLIs, one on each edge. `shll` installs them all." | The old line called HexoKit the centre; HexoKit now sits on an edge. Short, keeps the `shll` link | S:70 R:95 A:80 D:70 |
| 2 | Confident | HexoKit blurb "every tmux pane, live in your browser." | Fits the 6–7-word convention and the site tagline without naming commands (keeps the vn39 check trivially green) | S:70 R:95 A:80 D:75 |
