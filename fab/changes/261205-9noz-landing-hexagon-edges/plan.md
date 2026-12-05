# Plan: Landing hexagon edges

**Change**: 261205-9noz-landing-hexagon-edges
**Intake**: `intake.md`

## Requirements

#### R1: The hexagon shows the curated six, in landing order
`TOOLKIT_EDGES` SHALL be `hexokit, fab-kit, gig, wt, tu, hop`, clockwise from the top edge, each linking `/${mountFor(slug)}/`.

- **GIVEN** the landing page **THEN** HexoKit sits on the top edge and links `/docs/`, and neither desktop nor idea appears in the section

#### R2: The lead matches the new framing
The lead SHALL NOT call HexoKit the centre; it SHALL keep the `shll` link.

#### R3: Roster order stays independent
`TOOL_ROSTER` order SHALL be unchanged, and no comment or memory SHALL describe it as the hexagon order.

## Tasks

- [x] T001 Update `TOOLKIT_EDGES`, `ToolkitEdge` and the edge comment in `landing-data.ts` <!-- R1 -->
- [x] T002 Update the lead and header comment in `ToolkitHexagon.astro` <!-- R2 -->
- [x] T003 Decouple the roster comments in `tool-roster.mjs` and `VersionTable.astro` <!-- R3 -->
- [x] T004 Update `landing-data.test.mjs`; `just test`, `just build`; screenshot `#toolkit` at 1440px light and 400px dark <!-- R1 R2 -->

## Acceptance

- [x] A-001 R1: the edge-order test pins `hexokit, fab-kit, gig, wt, tu, hop` and every edge resolves through the roster
- [x] A-002 R1: the screenshot shows HexoKit on top and fab-kit, gig, wt, tu, hop clockwise; the phone grid lists the same six
- [x] A-003 R3: `git diff` shows no change to the `TOOL_ROSTER` array
