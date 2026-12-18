---
title: Install everything
description: One command, the whole toolkit.
---

```bash
curl -fsSL https://shll.ai/install | sh
```

The one-liner bootstraps `shll`, downloads SHA256-verified release binaries for every roster tool (plus managed `tmux >= 3.8` when needed) into `~/.local/share/shll/` with no Homebrew or `sudo` required, and wires your shell and agent setup.

The install runs the equivalent of `shll setup shell` and `shll setup agent --yes` itself. If you manage your dotfiles or agent configuration separately, opt out with `--no-shell-setup` or `--no-agent-setup`. Then reload your shell:

```bash
exec $SHELL
```

## What the one-liner runs

The script is [a few dozen auditable lines](https://github.com/shllai/shll-cli/blob/main/scripts/install.sh), published directly from `shllai/shll-cli` at [shll.ai/install](https://shll.ai/install). Once `shll` is bootstrapped, it runs:

```bash
shll install                            # install the whole toolkit
shll update                             # bring it current
```

`shll install` is idempotent and safe to re-run: it installs only the roster tools you're missing and does **not** upgrade what's already there. To upgrade installed tools, use `shll update`. Pass tool names after `sh -s --` (for example `curl -fsSL https://shll.ai/install | sh -s -- hop wt`) to install a subset.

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

Installs any missing roster tools, upgrades every installed tool to the latest GitHub Release, and refreshes placed agent skills. Pass tool names (e.g. `shll update hop wt`) to update only those tools.

---

Next: head to a [tool overview](/idea/) or learn the [daily flow](/toolkit/daily-flow/).
