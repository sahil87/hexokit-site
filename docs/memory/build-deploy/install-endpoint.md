---
type: memory
description: "The `/install` and `/link` shell endpoints: `/install` serves `sahil87/shll`'s `scripts/install.sh` verbatim (fetched and validated at deploy via `scripts/check-install.mjs`); `/link` is a committed thin POSIX bootstrapper that fast-paths existing `xk` or downloads a SHA256-verified static `hexokit` binary and execs `hexokit hosts link --bootstrap \"$@\"`."
---
# Install Endpoint

**Domain**: build-deploy

## Overview

`https://hexokit.com/install` serves the shell installer the site's one-liners pipe into `sh`. The canonical script lives upstream in `sahil87/shll` (`scripts/install.sh` on `main`, versioned next to the CLI it bootstraps). This repo fetches it at deploy time and serves it verbatim. No build step rewrites `public/install`; the upstream is not edited from this repo, and nothing generated is committed — `sites/*/public/install` is gitignored (d11j).

## Requirements

### Requirement: The canonical script is fetched at deploy, never committed
The deploy workflow's build job fetches `https://raw.githubusercontent.com/sahil87/shll/main/scripts/install.sh` with `curl -fsSL` into `public/install` inside the live site. The `-f` flag is deliberate: a missing script upstream fails the deploy rather than shipping a site whose documented one-liner 404s.

#### Scenario: The upstream script is missing
- **GIVEN** the fetch URL returns a non-2xx response
- **WHEN** the deploy build job runs the fetch step
- **THEN** `curl -f` exits non-zero and the deploy fails before any build

### Requirement: A read-only check validates the fetched script
Immediately after the fetch, the build job runs `node scripts/check-install.mjs public/install` (step order: fetch → check → build). The fetched file passes through the check unchanged and is the file served at `hexokit.com/install`.

`checkInstall(source)` — a pure exported function in `sites/astro-starlight-terminal1/scripts/check-install.mjs`, dependency-free (Constitution VI) — validates its input and returns nothing. The CLI reads the target path and never writes it, prints `check-install:`-prefixed errors to stderr (exit 1), prints usage on a missing argument (exit 2), exits silently on success, and runs nothing when imported (the module-is-main guard, so the test suite can import `checkInstall`).

The anchor is the upstream's last non-empty line, exactly `main "$@"` after trimming trailing whitespace. Upstream's truncated-download safety design puts the body in functions and the single `main` call last, so a truncated download defines nothing runnable. The strict anchor match makes an upstream shape change or partial fetch stop the deploy for a human re-check.

### Requirement: The bare invocation installs everything; arguments select a subset
With no arguments, the upstream script runs `shll install` with no arguments, installing the whole roster — `hexokit`, `rk-desktop`, `fab-kit`, `gig`, `wt`, `idea`, `tu`, and `hop` — plus the shell-setup and agent-setup steps at the end of every install. Arguments after `sh -s --` pass through to select a subset. The served script prints no post-install hint on any path.

#### Scenario: Served behaviour

| Invocation | `shll install` receives | `shll update` receives |
|------------|-------------------------|------------------------|
| `curl -fsSL https://hexokit.com/install \| sh` | *(no args — whole roster, plus shell + agent setup)* | *(no args)* |
| `curl … \| sh -s -- hexokit` | `hexokit` | `hexokit` |
| `curl … \| sh -s -- hop wt` | `hop wt` | `hop wt` |
| `curl … \| sh -s -- hexokit --no-agent-setup` | `hexokit --no-agent-setup` | `hexokit` (upstream strips `-*` flags) |

### Requirement: Fail-loud validation
`checkInstall` throws — failing the deploy — when the fetched file is empty/whitespace-only or its first non-whitespace character is `<` (a Pages 404 HTML body saved by a mis-fetch), or when the last non-empty line is not exactly `main "$@"`. The anchor error names the expected anchor and quotes the line found. The CLI leaves the target file unchanged on success and failure.

### Requirement: A frozen fixture pins the upstream; CI stays offline
`scripts/check-install.test.mjs` (native `node --test`, no network, discovered by CI's existing `node --test scripts/*.test.mjs` glob) uses `scripts/fixtures/install-upstream.sh` — a byte-for-byte copy of `sahil87/shll/scripts/install.sh` at shll commit `a8f11e2` (2026-09-29). The suite covers the fixture passing validation, POSIX parsing with `sh -n` (`t.skip()` when `sh` is absent), a changed anchor, HTML and empty bodies, all three CLI exit codes, and byte-identical files after CLI checks. No test fetches the live upstream: the deploy fetch and validator are the drift gates (d11j).

### Requirement: Static `/link` host-link bootstrap endpoint
`sites/astro-starlight-terminal1/public/link` is a committed static POSIX `sh` script (`set -eu`) served verbatim at `https://hexokit.com/link` (backing HexoKit's short Link New Host one-liner: `curl -fsSL https://hexokit.com/link | sh -s -- <peer> [flags...]`). All logic runs inside functions invoked by `main "$@"` as the final line (same truncated-download safety posture as `/install`):
- Exits `2` with a usage line on stderr when invoked with no arguments (before augmenting `PATH`, calling `curl`, or creating a temp directory).
- Prepends `$HOME/.local/share/shll/bin:$HOME/.local/bin` (when `HOME` is non-empty) and appends standard Homebrew prefixes (`/opt/homebrew/bin:/usr/local/bin:/home/linuxbrew/.linuxbrew/bin`, overridable via `HEXOKIT_EXTRA_PATH` for offline test isolation) to `PATH` before checking `command -v xk`.
- Fast-paths to `exec xk hosts link "$@"` (no `--bootstrap`, no downloads) when `xk` is already installed, forwarding all arguments verbatim.
- When `xk` is absent, maps `uname -s` (`Darwin` → `darwin`, `Linux` → `linux`) and `uname -m` (`x86_64|amd64` → `amd64`, `arm64|aarch64` → `arm64`), exiting `1` with a `hexokit-link:` message on unsupported platforms before any network calls.
- Creates a temporary directory via `mktemp -d` with `EXIT`/`INT`/`TERM` cleanup traps, downloads `hexokit-${os}-${arch}.tar.gz` and `checksums.txt` from `https://github.com/sahil87/hexokit/releases/latest/download/` via `curl -fsSL`, and verifies SHA256 using `sha256sum` or `shasum -a 256` (failing closed on missing hash tool, missing checksum entry, or digest mismatch without extracting or executing anything).
- Extracts `hexokit` into the temp directory (`tar -xzf ... hexokit`), marks it executable, exports `HEXOKIT_BOOTSTRAP_TMP` pointing to the temp directory (so `xk hosts link --bootstrap` excludes it from installed-`xk` discovery and removes it on exit after `exec` replaces the shell), and runs `exec "$tmp/hexokit" hosts link --bootstrap "$@"`. Does not invoke `https://hexokit.com/install`, `brew`, or `shll` directly.
- Covered offline by `scripts/link-endpoint.test.mjs` (native `node --test`, stubbed `curl`, `uname`, `xk`, and hash utilities with isolated `HOME`, `TMPDIR`, and `HEXOKIT_EXTRA_PATH`).

## The two-domain window and downstream consumers

The two-domain window is closed at the source: `shll.ai/install` and `hexokit.com/install` serve the same bytes because hexokit.com applies no override to the upstream default. X2's shll.ai byte-copy stub serves the identical file without needing a convergence rewrite.

The site's hand-authored install surfaces describe the whole-toolkit default: `InstallOneLiner.astro` (see [tool-page-rubric](/conventions/tool-page-rubric.md)) and `src/content/docs/toolkit/install.md` both quote `https://hexokit.com/install`.

The pulled shll tree (`content/shll/README.md`, `content/shll/site/*.md`) teaches the two-step install and renders at `/shll/readme/`, `/shll/install/`, and `/shll/workflows/`. Those files are canonical upstream prose owned by plan step X1 in `sahil87/shll`; the next `refresh-readme.yml` run pulls that correction automatically. The site does not hand-edit the pulled tree.

## Design Decisions

### Serve the canonical installer verbatim instead of composing a product-first default
**Decision**: Delete `install-epilogue.sh` and the composition step; `hexokit.com/install` serves the fetched `sahil87/shll` `scripts/install.sh` unchanged, so a bare one-liner installs the whole roster plus shell and agent setup.
**Why**: The two-step install people kept failing was a site-owned override, not upstream behaviour — upstream's no-arg path already converges the whole roster and runs `shll setup shell` / `shll setup agent --yes` at the end of `shll install`. Machines set up with the bare one-liner were left without `wt`, so `rk riff` failed on a box that looked fully installed. Removing the override is the entire fix, and it closes the hexokit.com/shll.ai divergence at the source.
**Rejected**: Keeping the epilogue with an everything-default (leaves a composition step whose only remaining job is a hint that is pointless once everything is installed, plus the subshell that existed only so the hint could print after `main`'s `exec shll update`).
*Introduced by*: 261202-yzp0-bare-one-liner-full-toolkit

### Keep the anchor and body checks as a read-only deploy guard
**Decision**: Rename `compose-install.mjs` → `check-install.mjs` with `checkInstall(source)`; it validates and never writes.
**Why**: The checks still earn their place once the composition they protected is gone — the anchor proves the fetched file is the complete upstream script (upstream puts its single `main` call last precisely so a truncated download defines nothing runnable), and the `<` check catches a Pages 404 body. A failed deploy still beats serving a broken installer. The rename follows `scripts/check-shll-ai-redirects.mjs`, the repo's existing check-only build script, and keeps the test file inside CI's `node --test scripts/*.test.mjs` glob.
**Rejected**: Keeping the `compose-install` name (a composer that composes nothing misleads the next reader); inlining a `tail -1` grep into the workflow (loses the unit tests the brief requires keeping, and the HTML-body check).
*Introduced by*: 261202-yzp0-bare-one-liner-full-toolkit

### Thin static binary bootstrapper calling `xk hosts link --bootstrap`
**Decision**: `/link` downloads and SHA256-verifies the static `hexokit` binary from GitHub Releases, exports `HEXOKIT_BOOTSTRAP_TMP="$tmp"`, and runs `exec "$tmp/hexokit" hosts link --bootstrap "$@"` rather than running `https://hexokit.com/install` up front.
**Why**: Surfaces the interactive Tailscale login URL and terminal QR code in ~5 seconds by letting Go run Tailscale enrollment and `https://hexokit.com/install` in parallel, decouples `/link` from Homebrew and `shll` so `/install` stays the single install-strategy source of truth, and delegates temp-directory cleanup to Go after `exec` replaces the shell.
**Rejected**: Running `curl https://hexokit.com/install | sh -s -- hexokit` before `xk hosts link` (5–10 minute delay before Tailscale login); orchestrating background installation and log tailing in POSIX `sh` inside `/link` (brittle signal/trap/orphan-process handling).
*Introduced by*: 261216-2vfv-fast-link-static-bootstrapper
