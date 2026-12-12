---
title: Install everything
description: One command, the whole toolkit.
---

```bash
curl -fsSL https://hexokit.com/install | sh
```

The one-liner bootstraps `shll` (trusts + brew-installs its formula), installs every roster tool, and wires your shell and agent setup. Requires [Homebrew](https://brew.sh) — the script bootstraps it headlessly when it's absent.

The install runs the equivalent of `shll setup shell` and `shll setup agent --yes` itself. If you manage your dotfiles or agent configuration separately, opt out with `--no-shell-setup` or `--no-agent-setup`. Then reload your shell:

```bash
exec $SHELL
```

## What the one-liner runs

The script is [a few dozen auditable lines](https://github.com/sahil87/shll/blob/main/scripts/install.sh); hexokit.com serves [an unmodified copy](https://hexokit.com/install) at deploy time. Together they are equivalent to:

```bash
brew trust --formula sahil87/tap/shll   # bootstrap: trust shll's formula
brew install sahil87/tap/shll           # bootstrap: install shll itself
shll install                            # install the whole toolkit
shll update                             # bring it current
```

The first two lines are a one-time **bootstrap**: shll can't trust its own formula before it exists, so you trust-and-install `shll` directly with brew. From there, `shll install` owns trust for the other tools — it runs `brew trust --formula sahil87/tap/<formula>` before each install (drop it with `--no-trust` if you manage trust yourself).

That's it. `shll install` is idempotent and safe to re-run: it installs only the roster tools you're missing and does **not** upgrade what's already there. To upgrade installed tools, use `shll update`.

> **Why `brew trust` first?** Homebrew 6.0 made tap-trust a hard install requirement (it defaults `HOMEBREW_REQUIRE_TAP_TRUST=1`). shll's formulae download a binary and run a sandboxed install that re-checks trust against a persisted record, so naming the formula on the CLI isn't enough — you must trust it first. Requires Homebrew ≥ 6.0.4; on 6.0.0–6.0.3, run `brew update` first.

## Verify

```bash
shll version
```

`version` prints a paste-friendly dump of every installed tool and its version — handy for confirming the install worked and for bug reports.

## Optional: HexoKit agent state

Agent setup runs by default. It places the `shll-toolkit` Agent Skill into your global skill paths (`~/.agents/skills/` always, plus `~/.claude/skills/` when `claude` is on `PATH`), teaching agents how to load guidance with `shll skill`. It also **delegates** HexoKit's hook installation to `xk agent setup` (which wires hooks via `gig` for every installed agent CLI), lighting up live agent state in [HexoKit](/docs/)'s dashboard: **active** / **waiting** / **idle** for every pane running a coding agent. Details on the dashboard and the hooks it installs are in the [install guide](/docs/install/). Use `--no-agent-setup` if you prefer to configure this yourself.

## Update

```bash
shll update
```

Installs any missing roster tools, upgrades every installed tool to the latest tap version, and refreshes placed agent skills. Pass tool names (e.g. `shll update hop wt`) to update only those tools.

---

Next: head to a [tool overview](/idea/) or learn the [daily flow](/toolkit/daily-flow/).
