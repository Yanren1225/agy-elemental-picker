<div align="center">

<img src="assets/logo.svg" width="84" height="84" alt="Elemental Picker Logo" />

# Elemental Picker

**为 Antigravity Desktop 打造的极简 118 号元素周期表模型选择器与内置实时用量看板**

<p>
  <a href="https://github.com/Yanren1225/agy-elemental-picker/actions/workflows/ci.yml"><img src="https://github.com/Yanren1225/agy-elemental-picker/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-MIT-10b981?style=flat-square" alt="MIT License" /></a>
  <img src="https://img.shields.io/badge/Zero_Deps-Node_22%2B-3b82f6?style=flat-square" alt="Zero Dependencies (Node 22+)" />
  <img src="https://img.shields.io/badge/Platform-macOS%20%7C%20Windows%20%7C%20Linux-1e293b?style=flat-square" alt="Platform" />
  <img src="https://img.shields.io/badge/i18n-4_Languages-8b5cf6?style=flat-square" alt="4 Languages" />
</p>

<p>
  <a href="./README.md">English</a> &nbsp;·&nbsp; <b>简体中文</b>
</p>

[实机预览](#实机预览) · [核心特性](#核心特性) · [快速安装](#快速安装) · [交互与快捷键](#交互与快捷键) · [本地开发与测试](#本地开发与测试) · [免责声明](#免责声明)

</div>

---

## 实机预览

### 深色模式 & 浅色模式（自动跟随宿主外观）

| 深色模式 | 浅色模式 |
| :---: | :---: |
| ![Elemental Picker 深色模式预览](docs/preview-dark.png) | ![Elemental Picker 浅色模式预览](docs/preview-light.png) |

### 内置实时配额与用量看板

<div align="center">
  <img src="docs/preview-usage.png" alt="Elemental Picker 实时配额与用量看板" width="820" />
</div>

---

## 核心特性

- **118 号极简元素周期表**：居中 Shadow DOM 浮窗，静止时 **0fps 零动画开销**，不挤占底部菜单栏，也不占用右侧辅助面板。自动点亮所有元素命名模型（`H`、`C`、`Ne`、`Ar` 及未来新元素模型），保留 `19 K · Nano Banana` 官方彩蛋与全 118 号元素冷知识。
- **零闪烁直切思考程度**：直读 Antigravity 模型上下文（0ms 无闪烁），底部详情条右侧直接展示完整的 **`Low` / `Medium` / `High` / `XHigh`** 思考强度按钮，一击即切。
- **内置实时配额与用量看板**：顶栏实时显示配额状态点与剩余百分比（如 `● 92% 用量`）；点击即可原地切换至**实时用量看板**，查看各额度池的 **5 小时滚动额度、周额度健康度、重置倒计时** 与包含的模型列表，并支持一键打开官方用量页。
- **清晰的外部模型分类**：自动过滤 `View Usage`、`Best of N` 等非模型操作项；`Orchestrator`、`Gemini Flash`、`Claude Opus / Sonnet`、`GPT-OSS` 收纳在周期表下方，自带定位副标、品牌徽章与说明。
- **纯粹极简双环标识**：**实线圈**表示当前正在使用的模型，**虚线蓝圈**表示刚点开查看/准备切换的模型，相邻格子间距舒展、互不重叠。
- **深浅色自适应 & 四语种支持**：实时自动跟随 Antigravity 宿主深/浅主题；内置 **简体中文 / 繁體中文 / English / 日本語**，首次打开自动匹配，右上角随时一键切换。
- **原生菜单零损失**：右键模型按钮、`Shift + 左键` 或点击弹窗右上角 **「原生菜单」**，随时呼出 Antigravity 原生下拉菜单。

---

## 快速安装

### 环境要求
- **Antigravity Desktop**（macOS / Windows / Linux）
- **Node.js `>= 22`**（零第三方 npm 依赖，使用内置 `WebSocket` 与 `fetch`）

### macOS / Linux（推荐一键脚本）

从 [GitHub Releases](https://github.com/Yanren1225/agy-elemental-picker/releases) 下载并解压最新的 `elemental-picker-v1.0.2.zip`（或克隆仓库：`git clone https://github.com/Yanren1225/agy-elemental-picker.git`），进入目录运行：

```bash
chmod +x install-mac.sh
./install-mac.sh
```

脚本会自动识别本机 Node.js（兼容 Homebrew / nvm / Volta），把插件安装到 `~/.gemini/config/plugins/elemental-picker/` 并自动写入 `sidecar.json` 的 Node 绝对路径，避免 macOS 桌面端启动找不到 `node`。

安装完成后，请完全退出 Antigravity Desktop（`Cmd + Q`）并在终端用本地回环调试参数启动一次：

```bash
open -a "Antigravity" --args --remote-debugging-port=0 --remote-debugging-address=127.0.0.1
```

### Windows（PowerShell 一键脚本）

```powershell
powershell -ExecutionPolicy Bypass -File .\install-windows.ps1
```

脚本会自动安装到 `%USERPROFILE%\.gemini\config\plugins\elemental-picker\`，并为桌面与开始菜单的 Antigravity 快捷方式自动补全 `--remote-debugging-port=0 --remote-debugging-address=127.0.0.1`（如需跳过快捷方式修改，可加 `-SkipShortcuts`）。完成后完全退出并从快捷方式重开 Antigravity 即可。

### 手动安装

也可以直接将 `elemental-picker` 整个目录复制到：
- **macOS / Linux**：`~/.gemini/config/plugins/elemental-picker`
- **Windows**：`%USERPROFILE%\.gemini\config\plugins\elemental-picker`

*（同时兼容 `--remote-debugging-port=9222` 固定本地调试端口。）*

### 卸载方式

在 Antigravity 的 **Customizations → Plugins** 中卸载 **Elemental Picker**，或直接删除 `~/.gemini/config/plugins/elemental-picker` 目录即可完全无痕还原。

---

## 交互与快捷键

| 操作 | 触发方式 / 快捷键 |
| :--- | :--- |
| 打开 Elemental Picker | **左键点击**底部模型选择按钮 |
| 预览元素 / 选择思考程度 | **悬停**或**单击**元素格子 |
| 快速切换（保持相近思考强度） | **双击**可用元素格子 |
| 一键切换思考程度档位 | 弹窗打开时按数字键 **`1`–`4`** |
| 确认切换到当前聚焦模型 | 按 **`Enter`** |
| 从用量页返回 / 关闭弹窗 | 按 **`Esc`** 或点击遮罩空白处 |
| 打开 Antigravity 原生菜单 | **右键** / **`Shift + 左键`** 点击模型按钮，或点击右上角 **「原生菜单」** |

---

## 本地开发与测试

```bash
# 运行零依赖单元测试（Node 22+ 内置 test runner）
node --test tests/elements.test.mjs tests/sidecar.test.mjs

# 启动本地静态服务体验深/浅色与用量看板交互预览
python3 -m http.server 8765
# 浏览器访问 http://127.0.0.1:8765/preview.html（浅色模式可访问 ?theme=light）
```

---

## 免责声明

> **非官方开源社区项目**  
> **Elemental Picker** 为独立开源社区插件，与 Google LLC 无任何隶属、赞助或官方背书关系。  
> - 仅通过本机回环地址（`127.0.0.1`）连接 Chrome DevTools Protocol 与本地 Language Server 只读接口；  
> - 不修改任何 Antigravity 安装包二进制文件（`app.asar`），不绕过配额或订阅权限，零遥测、零数据外传。

## 开源协议

[MIT License](./LICENSE)
