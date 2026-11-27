<div align="center">

<img src="assets/logo.svg" width="84" height="84" alt="Elemental Picker Logo" />

# Elemental Picker

**Minimalist 118-Element Periodic Table Model Selector & Live Quota Viewer for Antigravity Desktop**

<p>
  <a href="https://github.com/Yanren1225/agy-elemental-picker/actions/workflows/ci.yml"><img src="https://github.com/Yanren1225/agy-elemental-picker/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-MIT-10b981?style=flat-square" alt="MIT License" /></a>
  <img src="https://img.shields.io/badge/Zero_Deps-Node_22%2B-3b82f6?style=flat-square" alt="Zero Dependencies (Node 22+)" />
  <img src="https://img.shields.io/badge/Platform-macOS%20%7C%20Windows%20%7C%20Linux-1e293b?style=flat-square" alt="Platform" />
  <img src="https://img.shields.io/badge/i18n-4_Languages-8b5cf6?style=flat-square" alt="4 Languages" />
</p>

<p>
  <b>English</b> &nbsp;·&nbsp; <a href="./README.zh-CN.md">简体中文</a>
</p>

[Preview](#preview) · [Features](#features) · [Quick Install](#quick-install) · [Shortcuts](#shortcuts) · [Development](#development--tests) · [Disclaimer](#disclaimer)

</div>

---

## Preview

### Dark Mode & Light Mode (Auto-Syncs with Host Theme)

| Dark Mode | Light Mode |
| :---: | :---: |
| ![Elemental Picker Dark Mode](docs/preview-dark.png) | ![Elemental Picker Light Mode](docs/preview-light.png) |

### Built-in Live Quota & Usage Dashboard

<div align="center">
  <img src="docs/preview-usage.png" alt="Elemental Picker Live Quota & Usage Dashboard" width="820" />
</div>

---

## Features

- **118-Element Minimalist Periodic Table**: Centered Shadow DOM modal with **0fps at rest** — never cramps the bottom dropdown or takes over the auxiliary sidebar. Automatically lights up all element-named models (`H`, `C`, `Ne`, `Ar`, and future element releases), includes the playful `19 K · Nano Banana` easter egg, and displays trivia for all 118 IUPAC elements.
- **Instant Reasoning Effort Switching**: Reads Antigravity's live model context directly (0ms, zero flicker) and surfaces one-click **`Low` / `Medium` / `High` / `XHigh`** effort buttons right inside the bottom detail card.
- **Built-in Live Quota & Usage Dashboard**: Shows a live status pill in the top bar (e.g. `● 92% Usage`); click it to switch in-place to a clean quota dashboard displaying **5-hour rolling windows, weekly allowances, reset countdowns**, and included models — plus a direct button to open the official Usage page.
- **External Models with Clear Roles**: Automatically filters out non-model menu actions (`View Usage`, `Best of N`, etc.) and presents `Orchestrator`, `Gemini Flash`, `Claude Opus / Sonnet`, and `GPT-OSS` below the table with clean role tags and descriptions.
- **Clean Ring Indicators**: Solid ring with inner breathing gap marks the **currently active model**; dashed accent ring marks the **selected preview tile**, with zero overlap between adjacent elements.
- **Auto Dark / Light Theme & 4-Language i18n**: Automatically follows Antigravity's light/dark appearance and supports **English, 简体中文, 繁體中文, and 日本語** with a 1-click switcher in the header.
- **Zero Native Feature Loss**: Right-click the model button, `Shift + Left-Click`, or click **Native menu** in the top-right corner anytime to open Antigravity's stock menu.

---

## Quick Install

### Requirements
- **Antigravity Desktop** (macOS / Windows / Linux)
- **Node.js `>= 22`** (zero third-party npm dependencies; uses built-in `WebSocket` and `fetch`)

### macOS / Linux (Recommended)

Download and extract the latest `elemental-picker-v1.0.1.zip` from [GitHub Releases](https://github.com/Yanren1225/agy-elemental-picker/releases) (or clone this repo: `git clone https://github.com/Yanren1225/agy-elemental-picker.git`), then run:

```bash
chmod +x install-mac.sh
./install-mac.sh
```

The script automatically detects your Node.js installation (Homebrew / nvm / Volta), installs the plugin to `~/.gemini/config/plugins/elemental-picker/`, and configures the absolute Node path in `sidecar.json` so macOS GUI launches always find Node 22+.

Then fully quit Antigravity Desktop (`Cmd + Q`) and launch with local loopback debugging enabled:

```bash
open -a "Antigravity" --args --remote-debugging-port=0 --remote-debugging-address=127.0.0.1
```

### Windows (PowerShell)

```powershell
powershell -ExecutionPolicy Bypass -File .\install-windows.ps1
```

The script installs the plugin to `%USERPROFILE%\.gemini\config\plugins\elemental-picker\` and adds `--remote-debugging-port=0 --remote-debugging-address=127.0.0.1` to your Antigravity Desktop / Start Menu shortcuts (pass `-SkipShortcuts` to skip shortcut updates). Fully quit and reopen Antigravity from your shortcut.

### Manual Install

Copy the `elemental-picker` folder directly to:
- **macOS / Linux**: `~/.gemini/config/plugins/elemental-picker`
- **Windows**: `%USERPROFILE%\.gemini\config\plugins\elemental-picker`

*(Also supports `--remote-debugging-port=9222` if you prefer a fixed local debugging port.)*

### Uninstall

Open **Customizations → Plugins** in Antigravity and uninstall **Elemental Picker**, or delete `~/.gemini/config/plugins/elemental-picker`. No host files are modified.

---

## Shortcuts

| Action | Shortcut / Gesture |
| :--- | :--- |
| Open Elemental Picker | **Left-click** model selector button |
| Inspect element / pick effort tier | **Hover** or **single-click** element tile |
| Quick-switch (preserving nearest effort) | **Double-click** an active element tile |
| Switch effort tier directly | Press **`1`–`4`** while modal is open |
| Confirm focused model | Press **`Enter`** |
| Back to table / close modal | Press **`Esc`** or click backdrop |
| Open Antigravity native menu | **Right-click** / **`Shift + Left-Click`** trigger, or click **Native menu** |

---

## Development & Tests

```bash
# Run zero-dependency unit tests (Node 22+ built-in test runner)
node --test tests/elements.test.mjs tests/sidecar.test.mjs

# Start local interactive preview (Dark / Light / Usage Dashboard)
python3 -m http.server 8765
# Visit http://127.0.0.1:8765/preview.html (or ?theme=light)
```

---

## Disclaimer

> **Unofficial Community Project**  
> **Elemental Picker** is an independent open-source community plugin and is **not** affiliated with, endorsed by, sponsored by, or officially supported by Google LLC.  
> - Connects strictly to local loopback (`127.0.0.1`) Chrome DevTools Protocol and Language Server endpoints.  
> - Never modifies Antigravity binaries (`app.asar`), never bypasses quotas or entitlements, and sends zero telemetry.

## License

[MIT License](./LICENSE)
