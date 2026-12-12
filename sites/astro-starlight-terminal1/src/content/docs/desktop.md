---
title: Desktop app
description: The HexoKit desktop app for macOS and Linux — a native shell around the dashboard.
---

The HexoKit desktop app (macOS and Linux) is a native Electron shell around the dashboard — it wraps the same console in its own window and frees the browser-reserved `⌘` / `Ctrl+Shift` keyboard tier for your terminals. Install and update it with the CLI:

```sh
xk desktop install    # fetch the latest release and install it
xk desktop update     # same, but a no-op when already current
xk desktop status     # report the installed app and its version
```

Builds land on [GitHub Releases](https://github.com/sahil87/hexokit/releases); prerequisites and troubleshooting live in the [install guide](/docs/install/#desktop-app).
