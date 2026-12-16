# Plan: Fast Link Static Bootstrapper (L1)

**Change**: 261216-2vfv-fast-link-static-bootstrapper
**Intake**: `intake.md`

## Requirements

### Build & Deploy: Static `/link` Bootstrap Endpoint

#### R1: POSIX Truncated-Download Guard and Missing-Argument Usage
`sites/astro-starlight-terminal1/public/link` MUST be a valid POSIX `#!/bin/sh` script running with `set -eu`, with all executable logic wrapped in functions and `main "$@"` as the final non-empty line. When invoked with zero arguments, it MUST print `usage: curl -fsSL https://hexokit.com/link | sh -s -- <peer-url> [flags...]` to stderr and exit `2` without invoking `curl`, `xk`, or creating a temporary directory.

- **GIVEN** `public/link` is checked with `sh -n` and inspected line-by-line
- **WHEN** `sh -n sites/astro-starlight-terminal1/public/link` runs
- **THEN** it exits `0` with no syntax errors and the final non-empty line is `main "$@"`
- **GIVEN** `public/link` is invoked with no arguments
- **WHEN** `sh public/link` runs
- **THEN** stderr matches `usage:.*hexokit\.com/link`, exit code is `2`, and neither `curl` nor `xk` is executed

#### R2: PATH Augmentation and Fast Path for Existing `xk`
Before checking for `xk`, `public/link` MUST prepend `$HOME/.local/share/shll/bin:$HOME/.local/bin` (when `HOME` is non-empty) and append `HEXOKIT_EXTRA_PATH` (defaulting to `/opt/homebrew/bin:/usr/local/bin:/home/linuxbrew/.linuxbrew/bin`, when non-empty) to `PATH` and export `PATH`. If `command -v xk >/dev/null 2>&1` succeeds, it MUST immediately `exec xk hosts link "$@"` without downloading anything or passing `--bootstrap`, forwarding all arguments verbatim.

- **GIVEN** `xk` is already installed on `PATH`, in `$HOME/.local/share/shll/bin`, in `$HOME/.local/bin`, or in `HEXOKIT_EXTRA_PATH`
- **WHEN** `sh public/link hk-peer.ts.net --name ws-04 --one-way` runs
- **THEN** `curl` is not called and `xk` is executed with exact arguments `hosts link hk-peer.ts.net --name ws-04 --one-way`

#### R3: OS and Architecture Detection
When `xk` is absent, `public/link` MUST map `uname -s` (`Darwin` → `darwin`, `Linux` → `linux`) and `uname -m` (`x86_64|amd64` → `amd64`, `arm64|aarch64` → `arm64`). On any unsupported OS or architecture, it MUST print a `hexokit-link:` error to stderr and exit `1` before calling `curl` or creating a temp directory.

- **GIVEN** `xk` is absent and `uname -s` / `uname -m` return `Darwin`/`arm64`, `Darwin`/`x86_64`, `Linux`/`aarch64`, `Linux`/`amd64`, or `Linux`/`x86_64`
- **WHEN** `public/link` resolves the asset name
- **THEN** it selects `hexokit-darwin-arm64.tar.gz`, `hexokit-darwin-amd64.tar.gz`, `hexokit-linux-arm64.tar.gz`, or `hexokit-linux-amd64.tar.gz` respectively
- **GIVEN** `uname -s` returns `FreeBSD` or `uname -m` returns `armv7l`
- **WHEN** `public/link` runs
- **THEN** it exits `1` with a `hexokit-link: unsupported ...` stderr message and does not invoke `curl`

#### R4: Trapped Temp Directory and Static Release Download
When `xk` is absent, `public/link` MUST create a temporary directory via `mktemp -d`, install an `EXIT INT TERM` cleanup trap removing that directory on any failure or signal prior to `exec`, and download both `hexokit-${os}-${arch}.tar.gz` and `checksums.txt` from `https://github.com/sahil87/hexokit/releases/latest/download/` using `curl -fsSL`. The script MUST NOT reference `https://hexokit.com/install`, `brew`, or `shll` commands.

- **GIVEN** `xk` is absent and `curl` fails with exit status `22`
- **WHEN** `public/link` downloads the release archive or checksums
- **THEN** the script exits `22` and the temporary directory created by `mktemp -d` is removed

#### R5: Fail-Closed SHA256 Verification
Before extracting the archive, `public/link` MUST verify the SHA256 digest of `hexokit-${os}-${arch}.tar.gz` against the matching entry in `checksums.txt` using `sha256sum`, falling back to `shasum -a 256`. It MUST fail closed (exit `1`, print a `hexokit-link:` error to stderr, clean up the temp directory, and never extract or execute `hexokit`) when neither hash tool exists, when `checksums.txt` has no entry for the asset, or when the computed digest does not match the expected digest.

- **GIVEN** the downloaded tarball's SHA256 does not match the entry in `checksums.txt`
- **WHEN** `public/link` verifies checksums
- **THEN** it exits `1`, prints a `hexokit-link:` mismatch error to stderr, removes the temp directory, and never executes `hexokit`
- **GIVEN** `sha256sum` is absent on `PATH` and `shasum` is available
- **WHEN** `public/link` verifies a valid tarball
- **THEN** it computes the SHA256 via `shasum -a 256` and proceeds to extraction

#### R6: Archive Extraction and Bootstrap Handoff
After SHA256 verification succeeds, `public/link` MUST extract `hexokit` into the temp directory (`tar -xzf "$tmp/$asset" -C "$tmp" hexokit`), verify `"$tmp/hexokit"` exists and is executable (`chmod +x`), export `HEXOKIT_BOOTSTRAP_TMP="$tmp"`, and run `exec "$tmp/hexokit" hosts link --bootstrap "$@"` forwarding all original arguments verbatim.

- **GIVEN** `xk` is absent and the downloaded tarball and `checksums.txt` match
- **WHEN** `sh public/link hk-peer.ts.net --json --name node-1` runs
- **THEN** `HEXOKIT_BOOTSTRAP_TMP` is exported in the environment pointing to the absolute temp directory containing the executed `hexokit`, and `"$tmp/hexokit"` is invoked with exact arguments `hosts link --bootstrap hk-peer.ts.net --json --name node-1`

### Deprecated Requirements

#### Install-First `/link` Flow (`curl https://hexokit.com/install | sh -s -- hexokit`)
**Reason**: Running the full installer before `xk hosts link` forced users to wait 5–10 minutes for Homebrew/toolkit setup before receiving the interactive Tailscale login URL.
**Migration**: Replaced by R4–R6 — `/link` downloads and verifies the static `hexokit` binary and hands off to `exec "$tmp/hexokit" hosts link --bootstrap "$@"`, which runs Tailscale enrollment and `https://hexokit.com/install` in parallel.

### Design Decisions

#### Thin Static Binary Bootstrapper Calling `xk hosts link --bootstrap`
**Decision**: Replace `/link`'s install-first `curl https://hexokit.com/install | sh -s -- hexokit` step with a direct SHA256-verified download of `hexokit-{os}-{arch}.tar.gz` + `checksums.txt` from GitHub Releases, exporting `HEXOKIT_BOOTSTRAP_TMP="$tmp"` and `exec`ing `"$tmp/hexokit" hosts link --bootstrap "$@"`.
**Why**: Delivers the Tailscale login URL and terminal QR code in ~5 seconds by moving parallel install orchestration into Go (`xk hosts link --bootstrap`), keeps `/link` decoupled from Homebrew/`shll` so `https://hexokit.com/install` remains the single install-strategy source of truth, and lets Go clean up `HEXOKIT_BOOTSTRAP_TMP` after `exec` replaces the shell process.
**Rejected**: Orchestrating background `curl .../install | sh &` and log-tailing in POSIX `sh` inside `/link` (brittle signal/trap/orphan-process handling and untestable shell concurrency); leaving install-first sequencing in place (5–10 minute delay before Tailscale login).
*Introduced by*: 261216-2vfv-fast-link-static-bootstrapper

## Tasks

### Phase 1: Core Implementation

- [x] T001 Rewrite `sites/astro-starlight-terminal1/public/link` as the POSIX `sh` thin SHA256-verified static `hexokit` bootstrapper with PATH augmentation, fast-path `exec xk hosts link "$@"`, OS/arch mapping, trapped `mktemp -d`, GitHub Release tarball + `checksums.txt` download, fail-closed SHA256 check (`sha256sum`/`shasum -a 256`), `tar` extraction, `HEXOKIT_BOOTSTRAP_TMP` export, and `exec "$tmp/hexokit" hosts link --bootstrap "$@"` <!-- R1, R2, R3, R4, R5, R6 -->

### Phase 2: Verification & Edge Cases

- [x] T002 Update `sites/astro-starlight-terminal1/scripts/link-endpoint.test.mjs` with offline `node --test` coverage for syntax/anchor/decoupling checks, missing args, fast-path `xk` lookup (`PATH`, `$HOME/.local/share/shll/bin`, `$HOME/.local/bin`, `HEXOKIT_EXTRA_PATH`), bootstrap happy path + `HEXOKIT_BOOTSTRAP_TMP`, OS/arch mapping & unsupported rejection, fail-closed SHA256 checks (mismatch, missing entry, missing tool, `shasum` fallback), and `curl` failure cleanup <!-- R1, R2, R3, R4, R5, R6 -->
- [x] T003 Run site test and validation checks (`node --test scripts/link-endpoint.test.mjs`, `just test`, `just validate`) to verify all tests pass with zero regressions <!-- R1, R2, R3, R4, R5, R6 -->

## Acceptance

### Functional Completeness

- [x] A-001 R1: `sites/astro-starlight-terminal1/public/link` starts with `#!/bin/sh`, uses `set -eu`, passes `sh -n`, ends with `main "$@"`, and exits `2` with usage on stderr when given no arguments
- [x] A-002 R2: `public/link` prepends `$HOME/.local/share/shll/bin:$HOME/.local/bin` and appends `HEXOKIT_EXTRA_PATH` (default `/opt/homebrew/bin:/usr/local/bin:/home/linuxbrew/.linuxbrew/bin`), and immediately runs `exec xk hosts link "$@"` (no `--bootstrap`, no `curl`) when `xk` is found
- [x] A-003 R3: `public/link` maps `Darwin`/`Linux` and `x86_64|amd64`/`arm64|aarch64` to release asset names and exits `1` with a `hexokit-link:` error on unsupported OS or architecture before calling `curl`
- [x] A-004 R4: `public/link` downloads `hexokit-${os}-${arch}.tar.gz` and `checksums.txt` from `https://github.com/sahil87/hexokit/releases/latest/download/` into a trapped `mktemp -d` directory without referencing `hexokit.com/install`, `brew`, or `shll`
- [x] A-005 R5: `public/link` verifies SHA256 via `sha256sum` or `shasum -a 256` and fails closed on mismatch, missing checksum entry, or missing hash tool without extracting or executing `hexokit`
- [x] A-006 R6: `public/link` extracts `hexokit` into `$tmp`, exports `HEXOKIT_BOOTSTRAP_TMP="$tmp"`, and executes `exec "$tmp/hexokit" hosts link --bootstrap "$@"` with all arguments preserved verbatim

### Behavioral Correctness

- [x] A-007 R4, R6: When `xk` is absent, `/link` no longer executes `https://hexokit.com/install`; it executes `"$tmp/hexokit" hosts link --bootstrap "$@"` with `HEXOKIT_BOOTSTRAP_TMP` set

### Removal Verification

- [x] A-008 R4: Old install-first code (`curl -fsSL https://hexokit.com/install` and `sh -s -- hexokit`) is completely removed from `sites/astro-starlight-terminal1/public/link`

### Scenario Coverage

- [x] A-009 R1, R2, R3, R4, R5, R6: Offline unit test suite in `sites/astro-starlight-terminal1/scripts/link-endpoint.test.mjs` covers all R1–R6 scenarios and passes under `node --test scripts/link-endpoint.test.mjs` and `just test`

### Edge Cases & Error Handling

- [x] A-010 R4, R5: Failing `curl`, checksum mismatch, missing checksum entry, missing hash tool, and missing extracted `hexokit` binary all exit non-zero, print actionable `hexokit-link:` errors, and leave no leaked temp directory behind

### Security

- [x] A-011 R5: Archive extraction (`tar`) and execution (`exec`) are strictly gated behind a verified SHA256 equality check against `checksums.txt` (fail closed; no unverified execution path)

### Code Quality

- [x] A-012 Pattern consistency: Shell script and Node test file match the repo's POSIX `sh` style and native `node:test` / `node:assert/strict` offline-stubbing conventions
- [x] A-013 No unnecessary duplication: Helper functions in `public/link` and `link-endpoint.test.mjs` are concise, focused (<50 lines per function), and avoid duplicated setup or verification logic

## Notes

- Check items as you review: `- [x]`
- All acceptance items must pass before `/fab-continue` (hydrate)
- If an item is not applicable, mark checked and prefix with **N/A**: `- [x] A-NNN **N/A**: {reason}`

## Deletion Candidates

- None — this change replaces the `/link` bootstrapper in place without making other existing code redundant

## Assumptions

| # | Grade | Decision | Rationale | Scores |
|---|-------|----------|-----------|--------|
| 1 | Certain | Export `HEXOKIT_BOOTSTRAP_TMP="$tmp"` on its own line before `exec "$tmp/hexokit" hosts link --bootstrap "$@"` | Guaranteed POSIX `sh` portability across `dash`/`ash`/macOS `/bin/sh` and matches `bootstrapEnvTmpDir = "HEXOKIT_BOOTSTRAP_TMP"` in `hexokit/app/backend/cmd/xk/hosts_link_bootstrap.go` | S:95 R:95 A:100 D:100 |
| 2 | Certain | Keep `HEXOKIT_EXTRA_PATH` defaulting to `/opt/homebrew/bin:/usr/local/bin:/home/linuxbrew/.linuxbrew/bin` while prepending `$HOME/.local/share/shll/bin:$HOME/.local/bin` | Matches Plan L1's exact PATH order and preserves offline test isolation alongside temp `HOME` | S:85 R:95 A:95 D:95 |
| 3 | Certain | Use `awk` to parse `checksums.txt` matching `$2 == file \|\| $2 == "*" file` and extract `hexokit` via `tar -xzf "$tmp/$asset" -C "$tmp" hexokit` | Matches GNU `sha256sum` output format (`<hex>  <filename>`) and `hexokit` release tarball layout (`tar -czf ... hexokit`) while tolerating binary-mode `*` prefix | S:90 R:95 A:95 D:95 |

3 assumptions (3 certain, 0 confident, 0 tentative).
