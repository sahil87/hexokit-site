---
type: memory
description: "The `/install` and `/link` shell endpoints: frozen 4-line static POSIX forwarding shims committed under `public/{install,link}` that forward legacy `hexokit.com/{install,link}` callers verbatim to `https://shll.ai/{install,link}` with zero deploy-time fetch or validation CI."
---
# Install Endpoint

**Domain**: build-deploy

## Overview

`https://hexokit.com/install` and `https://hexokit.com/link` serve frozen 4-line static POSIX `sh` forwarding shims committed at `sites/astro-starlight-terminal1/public/install` and `sites/astro-starlight-terminal1/public/link`. Canonical distribution scripts (`scripts/install.sh` and `scripts/link.sh`) live in `shllai/shll-cli` and publish directly to `https://shll.ai/{install,link}`. `hexokit-website` carries no deploy-time fetch or validation workflow for either endpoint.

## Requirements

### Requirement: Committed frozen 4-line POSIX forwarding shims
`sites/astro-starlight-terminal1/public/install` and `sites/astro-starlight-terminal1/public/link` SHALL be committed static POSIX `sh` files (`#!/bin/sh`, `set -eu`) copied verbatim into `dist/` by Astro, forwarding all positional arguments (`"$@"`) to `https://shll.ai/install` and `https://shll.ai/link` respectively via `s=$(curl -fsSL <target>); printf '%s\n' "$s" | sh -s -- "$@"`. Both shims wrap execution inside `main()` with `main "$@"` as the final non-empty line for truncated-download safety.

#### Scenario: Legacy caller pipes `hexokit.com/install` or `hexokit.com/link` into `sh`
- **GIVEN** a caller running `curl -fsSL https://hexokit.com/install | sh -s -- hop wt` or `curl -fsSL https://hexokit.com/link | sh -s -- <peer> --name ws-04`
- **WHEN** the shim executes
- **THEN** it fetches the matching canonical script from `https://shll.ai/{install,link}` via `curl -fsSL` and passes all arguments verbatim to `sh -s -- "$@"`

#### Scenario: Upstream fetch fails
- **GIVEN** `curl -fsSL` exits non-zero (network error or non-2xx response)
- **WHEN** either shim executes
- **THEN** `set -eu` aborts immediately with `curl`'s exit status without piping or executing any payload

### Requirement: Offline unit coverage
`sites/astro-starlight-terminal1/scripts/link-endpoint.test.mjs` (native `node --test`, discovered by CI's `node --test scripts/*.test.mjs` glob) validates both `public/install` and `public/link` offline: verifying `#!/bin/sh`, `set -eu`, `main "$@"` anchor, POSIX `sh -n` parsing, stubbed `curl` target URL and verbatim argument passthrough (including zero arguments and arguments with spaces), and fail-closed behavior on non-zero `curl` exit.

## Site-authored install surfaces

The site's hand-authored install surfaces (`src/lib/landing-data.ts`, `src/components/InstallOneLiner.astro`, `src/content/docs/toolkit/install.md`, and `src/pages/llms.txt.ts`) advertise the canonical `curl -fsSL https://shll.ai/install | sh` one-liner and direct GitHub Releases installation (no Homebrew required). Pulled upstream trees (`content/**`, `help/**`) stay mechanically synced and are never hand-edited.

## Design Decisions

### Freeze `/install` and `/link` as static 4-line forwarding shims
**Decision**: Commit static 4-line POSIX forwarding shims at `public/install` and `public/link` pointing to `https://shll.ai/{install,link}` and remove deploy-time upstream fetching and validation (`check-install.mjs`) from `deploy.yml`.
**Why**: Keeps every legacy binary, README, and bookmark referencing `hexokit.com/{install,link}` working indefinitely while eliminating all cross-repo distribution CI plumbing from `hexokit-website` (59n6).
**Rejected**: Deleting `/install` and `/link` immediately (breaks legacy callers before client URL updates rotate out); keeping deploy-time upstream fetching (retains cross-repo CI coupling in a website-only repo).
*Introduced by*: 261217-59n6-hexokit-site-website-only
