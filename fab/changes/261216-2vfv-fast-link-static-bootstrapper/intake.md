# Intake: Fast Link Static Bootstrapper (L1)

**Change**: 261216-2vfv-fast-link-static-bootstrapper
**Created**: 2026-12-16

## Origin

> Execute step L1 (Update https://hexokit.com/link in sites/astro-starlight-terminal1/public/link to thin SHA256-verified static hexokit bootstrapper calling exec "$xk_bin" hosts link --bootstrap "$@", plus unit tests) of the plan at /home/sahil/code/sahil87/hexokit/fab/plans/sahil/26-12-16-fast-host-link-and-direct-install.md. Read the whole plan first (Decisions and Rules bind you), then implement only the L1 Brief.

Initiated via `/fab-new` (one-shot plan-driven brief) as Wave 3 step **L1** of the cross-repo plan `/home/sahil/code/sahil87/hexokit/fab/plans/sahil/26-12-16-fast-host-link-and-direct-install.md`. Upstream `hexokit` changes H1, H2, H3, and release gate RH1 establish `xk hosts link --bootstrap`, `HEXOKIT_BOOTSTRAP_TMP` temp-dir cleanup, and GitHub Release `checksums.txt` alongside `hexokit-{os}-{arch}.tar.gz`.

## Why

1. **Tailscale login arrives 5–10 minutes too late during host linking.** Today `sites/astro-starlight-terminal1/public/link` downloads and runs `https://hexokit.com/install` (`sh -s -- hexokit`) *before* invoking `xk hosts link "$@"`. On a fresh machine, the user waits through preflight, Homebrew bootstrap, and toolkit installation before seeing the Tailscale login prompt — the only human-blocked step in the entire flow.
2. **Go orchestration (`xk hosts link --bootstrap`) solves the overlap cleanly, but only if `/link` hands off quickly.** By fetching just the static `hexokit` binary directly from GitHub Releases (~0–4s) and `exec`ing `hexokit hosts link --bootstrap "$@"`, Go immediately prints the Tailscale login URL + terminal QR code (~5s) while running `https://hexokit.com/install` in a background goroutine.
3. **Decoupling `/link` from install strategy.** `/link` must never hardcode Homebrew or `shll`. Delegating full toolkit installation to `xk hosts link --bootstrap` (which calls `https://hexokit.com/install`) keeps `https://hexokit.com/install` as the single source of truth when `shll` Option 2 direct downloads ship later, with zero further changes to `/link` or `xk`.
4. **Supply-chain safety.** Downloading a bare binary over the network requires strict fail-closed SHA256 verification against the release's `checksums.txt` before extraction or execution, plus truncated-download protection (`main "$@"` as the final line).

## What Changes

### 1. Static `/link` bootstrap script (`sites/astro-starlight-terminal1/public/link`)

Replace the current install-first script in `sites/astro-starlight-terminal1/public/link` with a thin, POSIX-compliant `#!/bin/sh` (`set -eu`) bootstrapper wrapped entirely inside `main()` with `main "$@"` as the last non-empty line:

1. **Missing-argument guard (first, before PATH/network work):**
   - When `$# -eq 0`, print `usage: curl -fsSL https://hexokit.com/link | sh -s -- <peer-url> [flags...]` to stderr and `exit 2`.
2. **PATH augmentation:**
   - Prepend standard user bin directories when `HOME` is non-empty (`$HOME/.local/share/shll/bin:$HOME/.local/bin`), and append standard Homebrew/system prefixes (`HEXOKIT_EXTRA_PATH`, defaulting to `/opt/homebrew/bin:/usr/local/bin:/home/linuxbrew/.linuxbrew/bin`) when non-empty, then `export PATH`.
   - With default env (`HOME` set, `HEXOKIT_EXTRA_PATH` unset), `PATH` becomes:
     `"$HOME/.local/share/shll/bin:$HOME/.local/bin:$PATH:/opt/homebrew/bin:/usr/local/bin:/home/linuxbrew/.linuxbrew/bin"`.
3. **Already-installed fast path:**
   - If `command -v xk >/dev/null 2>&1`, immediately run `exec xk hosts link "$@"` (no `--bootstrap`, no network calls, all arguments forwarded verbatim).
4. **OS / architecture mapping (when `xk` is absent):**
   - Map `uname -s`:
     - `Darwin` → `darwin`
     - `Linux` → `linux`
     - Any other value → print `hexokit-link: unsupported OS: <raw>` to stderr and `exit 1`.
   - Map `uname -m`:
     - `x86_64|amd64` → `amd64`
     - `arm64|aarch64` → `arm64`
     - Any other value → print `hexokit-link: unsupported architecture: <raw>` to stderr and `exit 1`.
5. **Temp directory and cleanup trap:**
   - Create `tmp=$(mktemp -d)` and install a cleanup trap (`trap 'rm -rf "$tmp"' EXIT INT TERM`, using a script-level variable so `set -u` never errors) so any failure or interrupt prior to `exec` removes the temporary directory.
   - Because `exec` replaces the shell process and does not trigger the `EXIT` trap, pass the directory to `xk` via `HEXOKIT_BOOTSTRAP_TMP="$tmp"` (`export HEXOKIT_BOOTSTRAP_TMP`). This matches `hexokit`'s `app/backend/cmd/xk/hosts_link_bootstrap.go` (`bootstrapEnvTmpDir = "HEXOKIT_BOOTSTRAP_TMP"`), which verifies the path is absolute and contains the running executable, refuses to resolve back to it as the installed `xk`, and removes it via `cleanupBootstrapTmp()` on exit.
6. **Release download (no Homebrew, no `shll`, no `hexokit.com/install`):**
   - Asset name: `asset="hexokit-${os}-${arch}.tar.gz"`.
   - Download both files from `https://github.com/sahil87/hexokit/releases/latest/download/`:
     - `curl -fsSL "https://github.com/sahil87/hexokit/releases/latest/download/${asset}" -o "$tmp/$asset"`
     - `curl -fsSL "https://github.com/sahil87/hexokit/releases/latest/download/checksums.txt" -o "$tmp/checksums.txt"`
   - If either `curl` fails, `set -e` aborts with `curl`'s exit status and the `EXIT` trap cleans up `"$tmp"`.
7. **Fail-closed SHA256 verification:**
   - Compute the actual SHA256 of `"$tmp/$asset"` using `sha256sum` if available, falling back to `shasum -a 256`. If neither tool is present on `PATH`, print a `hexokit-link:` error to stderr and `exit 1`.
   - Parse `"$tmp/checksums.txt"` (GNU `sha256sum` format `<hex>  <filename>`, also tolerating single space or leading `*` binary marker) to find the expected hash for `"$asset"`.
   - Fail closed (`exit 1` with clear `hexokit-link:` stderr message, without extracting or executing anything) when:
     - `checksums.txt` has no entry matching `"$asset"` (or empty hash), OR
     - the computed SHA256 does not equal the expected SHA256.
8. **Extract and `exec`:**
   - Extract `hexokit` from `"$tmp/$asset"` into `"$tmp"` via `tar -xzf "$tmp/$asset" -C "$tmp" hexokit` (matching `hexokit`'s `.github/workflows/release.yml`, which packs `hexokit` at archive root).
   - Verify `"$tmp/hexokit"` exists (and `chmod +x "$tmp/hexokit"`), failing cleanly with `hexokit-link:` error if missing.
   - Export `HEXOKIT_BOOTSTRAP_TMP="$tmp"` and run:
     ```sh
     HEXOKIT_BOOTSTRAP_TMP="$tmp"
     export HEXOKIT_BOOTSTRAP_TMP
     exec "$tmp/hexokit" hosts link --bootstrap "$@"
     ```

### 2. Offline Unit Tests (`sites/astro-starlight-terminal1/scripts/link-endpoint.test.mjs`)

Update `sites/astro-starlight-terminal1/scripts/link-endpoint.test.mjs` (native `node --test`, zero network access, discovered by `just test` / CI `node --test scripts/*.test.mjs`) to isolate `HOME` (temp dir) and `HEXOKIT_EXTRA_PATH`, stubbing `curl`, `uname`, `xk`, and hash utilities as needed to cover:

- **Script structure & syntax**: `public/link` exists, starts with `#!/bin/sh`, parses cleanly with `sh -n`, ends with `main "$@"`, and does not reference `hexokit.com/install` or `brew`.
- **Missing args**: exits `2` with usage on stderr without calling `curl` or `xk`.
- **Already-installed `xk` fast paths**:
  - `xk` on `PATH` skips `curl` and invokes `xk hosts link "$@"` (without `--bootstrap`) with all flags forwarded verbatim.
  - `xk` in `$HOME/.local/share/shll/bin`, `$HOME/.local/bin`, or `HEXOKIT_EXTRA_PATH` skips `curl` and invokes `xk hosts link "$@"`.
- **Bootstrap happy path**:
  - When `xk` is absent, stubs `curl` to serve a real `.tar.gz` containing a stub `hexokit` script and a matching `checksums.txt`.
  - Verifies exact release download URLs (`https://github.com/sahil87/hexokit/releases/latest/download/hexokit-{os}-{arch}.tar.gz` and `checksums.txt`).
  - Verifies `HEXOKIT_BOOTSTRAP_TMP` is exported, points to an existing absolute directory containing the executed `hexokit` binary, and that `hexokit` receives `hosts link --bootstrap <peer> [flags...]` verbatim.
- **OS & architecture mapping**:
  - Covers `Darwin`/`Linux` × `x86_64`/`amd64`/`arm64`/`aarch64` mapping to `darwin`/`linux` × `amd64`/`arm64`.
  - Unsupported OS and unsupported arch fail with exit `1`, clear `hexokit-link:` message on stderr, and no `curl` calls.
- **Fail-closed SHA256 verification**:
  - Checksum mismatch exits `1`, prints mismatch error on stderr, cleans up the temp directory, and never executes `hexokit`.
  - Missing entry in `checksums.txt` exits `1`, prints clear error, cleans up temp directory, and never executes `hexokit`.
  - Missing both `sha256sum` and `shasum` exits `1`, prints clear error, cleans up temp directory, and never executes `hexokit`.
  - `shasum -a 256` fallback succeeds when `sha256sum` is absent (macOS path).
- **Network error**: failing `curl` propagates `curl`'s exit code and cleans up the temp directory.

### 3. Memory Documentation (`docs/memory/build-deploy/install-endpoint.md`)

During hydrate, update the `Static /link host-link bootstrap endpoint` requirement in `docs/memory/build-deploy/install-endpoint.md` to match the new SHA256-verified static `hexokit` bootstrapper contract.

## Affected Memory

- `build-deploy/install-endpoint`: (modify) Update `Static /link host-link bootstrap endpoint` requirement to document the thin SHA256-verified static `hexokit` binary bootstrapper (`HEXOKIT_BOOTSTRAP_TMP`, `exec "$tmp/hexokit" hosts link --bootstrap "$@"`, prepended `~/.local/share/shll/bin` and `~/.local/bin` PATH lookup, fail-closed SHA256 check, and updated offline test coverage).

## Impact

- `sites/astro-starlight-terminal1/public/link` — rewritten POSIX `sh` bootstrapper served statically at `https://hexokit.com/link`.
- `sites/astro-starlight-terminal1/scripts/link-endpoint.test.mjs` — expanded offline `node --test` unit test suite.
- `docs/memory/build-deploy/install-endpoint.md` — memory updated at hydrate.
- Static-only change; zero new runtime/build dependencies (Constitution I, VI). Verified via `just verify` (`validate`, `test`, `build`).

## Open Questions

*(None — all decisions are settled by the cross-repo plan and verified against `hexokit`'s `hosts_link_bootstrap.go` and `.github/workflows/release.yml`.)*

## Assumptions

| # | Grade | Decision | Rationale | Scores |
|---|-------|----------|-----------|--------|
| 1 | Certain | Export `HEXOKIT_BOOTSTRAP_TMP="$tmp"` before `exec "$tmp/hexokit" hosts link --bootstrap "$@"` | Plan L1 specifies this env var and `hexokit/app/backend/cmd/xk/hosts_link_bootstrap.go` defines `bootstrapEnvTmpDir = "HEXOKIT_BOOTSTRAP_TMP"` for both installed-`xk` exclusion and exit cleanup | S:95 R:95 A:100 D:100 |
| 2 | Certain | Download `hexokit-${os}-${arch}.tar.gz` (containing top-level `hexokit`) and `checksums.txt` from `https://github.com/sahil87/hexokit/releases/latest/download/` | Verified directly against `hexokit/.github/workflows/release.yml` (`tar -czf ... hexokit` and `sha256sum hexokit-*.tar.gz > checksums.txt`) and Plan L1 | S:95 R:95 A:100 D:100 |
| 3 | Certain | Prepend `$HOME/.local/share/shll/bin:$HOME/.local/bin` and retain `HEXOKIT_EXTRA_PATH` defaulting to `/opt/homebrew/bin:/usr/local/bin:/home/linuxbrew/.linuxbrew/bin` | Matches Plan L1's exact PATH order while preserving existing `HEXOKIT_EXTRA_PATH` offline test isolation alongside temp `HOME` | S:85 R:95 A:90 D:90 |
| 4 | Certain | Fail closed on missing `sha256sum`/`shasum`, missing checksum entry, or hash mismatch; clean up `$tmp` via `trap` on failure/signal prior to `exec` | Required by Plan L1 ("Verify SHA256 using `sha256sum` or `shasum -a 256` (fail closed on mismatch or missing tool)") and standard POSIX shell hygiene | S:90 R:95 A:95 D:95 |

4 assumptions (4 certain, 0 confident, 0 tentative, 0 unresolved).
