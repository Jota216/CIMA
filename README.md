<div align="center">

<h1>CIMA</h1>

<h3>Local command center for software development projects featuring a Liquid Glass aesthetic, interactive dependency graphs, and integrated version control.</h3>

<br/>

[![Releases](https://img.shields.io/github/v/release/Jota216/CIMA?style=for-the-badge&logo=github&label=Download&color=dc2626)](https://github.com/Jota216/CIMA/releases)
[![License: MIT](https://img.shields.io/badge/License-MIT-e11d48.svg?style=for-the-badge)](LICENSE)
[![Platform](https://img.shields.io/badge/Platform-Windows%2011%20%7C%20macOS-18181b?style=for-the-badge&logo=windows&logoColor=white)](#download--installation)

<br/>

[![Electron](https://img.shields.io/badge/Electron-2B2E3A?style=flat-square&logo=electron&logoColor=47848F)](https://www.electronjs.org/)
[![React](https://img.shields.io/badge/React-18181B?style=flat-square&logo=react&logoColor=61DAFB)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-18181B?style=flat-square&logo=typescript&logoColor=3178C6)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-18181B?style=flat-square&logo=tailwind-css&logoColor=06B6D4)](https://tailwindcss.com/)
[![Framer Motion](https://img.shields.io/badge/Framer_Motion-18181B?style=flat-square&logo=framer&logoColor=white)](https://www.framer.com/motion/)
[![SQLite](https://img.shields.io/badge/SQLite-18181B?style=flat-square&logo=sqlite&logoColor=38BDF8)](https://www.sqlite.org/)

<br/>

[Features](#-key-features) · [Preview](#-preview) · [Integrations](#-supported-editors--ai-agents) · [Installation](#-download--installation) · [Development](#-build-from-source) · [Shortcuts](#-keyboard-shortcuts)

</div>

---

> [!TIP]
> **100% Local & Private:** CIMA stores your SQLite database (`cima.db`), visual preferences (`settings.json`), and custom icon locally inside `%APPDATA%\CIMA\`. Your projects and notes never leave your machine and remain intact across updates.

## 🚀 Overview

**CIMA** is a desktop application built to centralize your software development lifecycle without relying on cloud boards. It combines a translucent **Liquid Glass** interface (powered by native *Acrylic* blur on Windows 11 and *Vibrancy* on macOS) with practical developer tools: hybrid code exploration (local & GitHub), interactive import dependency graphs, a milestone calendar, and release publishing with **Conventional Commits** and automated Git execution.

---

## ✨ Key Features

### 🪟 Liquid Glass Aesthetic & Full Customization
- **Native desktop translucency:** borderless translucent window with native `acrylic` blur on Windows 11 and `vibrancy` on macOS, paired with smooth micro-interactions powered by **Framer Motion**.
- **Persistent Settings Panel:**
  - **Bilingual Support (EN / ES):** switch live between English and Spanish across the entire UI.
  - **Live Themes & Opacity:** 5 built-in presets (*CIMA Crimson*, *Liquid Cyan*, *Emerald*, *Amethyst*, and *Amber*), a real-time custom accent color picker, and a background opacity slider (`0.20` to `0.90`).
  - **Custom Branding:** upload your own logo (`.png`, `.jpg`, `.webp`, `.ico`) to apply it across the UI header, dashboard emblem, and native window/taskbar icon.

### 📊 Home Dashboard (Editable Bento Grid)
- **Modular Widget Grid:** enable *Edit dashboard* mode to show, hide, or reorder widgets (*Clock & Global Progress*, *Project Pulse*, *Calendar & Agenda*, *Repository Status*, *Unreviewed Notes*, *Quick Capture*, and *Latest Updates*).
- **Smart Calendar:** automatically merges project and note deadlines with custom events organized by category (`Test`, `Task`, `Delivery`, `Reminder`, `Other`).
- **Backlog Radar:** highlights unreviewed notes older than 7 days alongside a global task completion ring.

### 🧩 3-Column Workspace
1. **Left Column — Navigation & Statuses:** quick filtering by project status (`Production`, `Testing`, `Maintenance`, `Finished`, `Cancelled`) with pending task counters.
2. **Center Column — Management & Code:**
   - **Typed Notes:** organize tasks by category (`Improvement`, `Bug`, `Update`, `General`) with optional deadlines.
   - **Local Files:** link local project directories (`local_path`), browse the file tree, and inspect code with syntax highlighting.
   - **GitHub Repository:** browse remote file trees and source code directly via the GitHub API (`owner/repo`) without cloning locally.
   - **AI Agent / Notebook:** one-click launch into the AI assistant assigned to the project or its documentation notebook.
3. **Right Column — Persistent Technical Context:**
   - **Dependency Graph:** interactive spider-web visualization of `import` / `require` connections across project files.
   - **Version & Commit History:** timeline of documented releases paired with real local or remote Git commit logs.

### 🏷️ "Document Update" Workflow & Git
- **One-Click Semantic Versioning:** `+Patch`, `+Minor`, and `+Major` quick-bump buttons that automatically bundle all completed, undocumented notes.
- **Conventional Commits Cheat Sheet:** built-in interactive reference to insert standard prefixes (`feat`, `fix`, `refactor`, `style`, `docs`, `chore`, `perf`, `test`, `build`, `ci`).
- **Optional Git Automation:** run `git commit` and `git push` directly on the project's local repository when publishing a release.

---

## 🛠️ Supported Editors & AI Agents

Configure your primary tools in **Settings** or assign a **project-specific AI Agent** to launch your workflow right from each project's header:

| Category | Supported Tools |
| :--- | :--- |
| **Code Editors (IDE)** | `Antigravity` · `Visual Studio Code` · `Cursor` · `Windsurf` · `Zed` · `Custom Command / Path` |
| **AI Agents** | `Gemini` · `Claude` · `ChatGPT` · `Cursor Agent` · `GitHub Copilot` · `Custom Agent / URL` |
| **Version Control** | `Local Git CLI` (commits, push & log) · `GitHub REST API` (public & private repositories) |

---

## 🖼️ Preview

<div align="center">
  <img src="assets/dashboard-preview.png" alt="CIMA Main Dashboard" width="100%">
  <p><em>Main Dashboard featuring Liquid Glass translucency, smart calendar, quick capture, and configurable Bento widgets.</em></p>
</div>

<details>
<summary><strong>View more interface screenshots (Workspace, Release Flow, Settings & Custom Themes)</strong></summary>
<br/>

| 3-Column Workspace & Dependency Graph | Document Update & Conventional Commits |
| :---: | :---: |
| ![Workspace](assets/workspace-preview.png) | ![Document Update](assets/release-preview.png) |
| *Project management, typed notes, AI agent launcher, interactive import graph, and release timeline.* | *Semantic version bumps, Conventional Commits cheat sheet, and automated Git commit/push.* |

| Settings — Language, Themes & Code Editors | Settings — Default AI Agent & Custom Branding |
| :---: | :---: |
| ![Settings Appearance](assets/settings-preview-1.png) | ![Settings AI & Branding](assets/settings-preview-2.png) |
| *Live EN/ES language toggle, 5 color presets, custom accent picker, background opacity, and IDE selector.* | *Global AI assistant selector (Gemini, Claude, ChatGPT, Cursor, Copilot) and custom app/taskbar icon uploader.* |

### 🎨 Live Theme & Icon Customization Examples

| Emerald Theme + Custom Icon | Amethyst Theme + Custom Icon | Monochrome Theme + Custom Icon |
| :---: | :---: | :---: |
| ![Emerald Theme](assets/custom-dashboard-1.png) | ![Amethyst Theme](assets/custom-dashboard-2.png) | ![Monochrome Theme](assets/custom-dashboard-3.png) |

</details>

---

## 📦 Download & Installation

### Option A — Windows Installer (Recommended)
1. Go to the **[Releases](https://github.com/Jota216/CIMA/releases)** section and download **`CIMA Setup x.x.x.exe`**.
2. Run the installer: it installs CIMA to a fixed user path (`%LOCALAPPDATA%\Programs\CIMA\`), creates **Start Menu** and **Desktop** shortcuts, and allows pinning CIMA permanently to your Windows taskbar.
3. When new versions are released, running the updated installer upgrades the app while keeping all your data in `%APPDATA%\CIMA\` intact.

---

## 💻 Build from Source

### Prerequisites
- **Node.js** `v18` or higher
- **Git**

### 1. Clone the repository & install dependencies
```bash
git clone [https://github.com/Jota216/CIMA.git](https://github.com/Jota216/CIMA.git)
cd CIMA
npm install
npm --prefix client install
npm --prefix server install
```

### 2. Environment Variables (Optional)
CIMA works out of the box without configuration. If you want to inspect private GitHub repositories or set an initial CLI editor command:

```bash
cp server/.env.example server/.env
```

<details>
<summary><strong>View available variables in <code>server/.env</code></strong></summary>
<br/>

| Variable | Description | Default |
| :--- | :--- | :--- |
| `GITHUB_TOKEN` | GitHub Personal Access Token (`repo` scope) to browse private repositories. | *(Empty)* |
| `IDE_COMMAND` | CLI command or executable path triggered by **Open in IDE** (also configurable in Settings). | `antigravity` |

*(In the packaged desktop app, this file is read from `%APPDATA%\CIMA\.env`.)*

</details>

### 3. Available Scripts

| Command | Action |
| :--- | :--- |
| `npm run dev:electron` | Starts the backend (`127.0.0.1:4711`), frontend (`localhost:4710`), and launches Electron in dev mode. |
| `npm run dev` | Runs only the frontend and backend development servers. |
| `npm run build:client` | Builds the React/Vite frontend into `client/dist`. |
| `npm run build:server` | Compiles the Node/TypeScript backend into `server/dist`. |
| `npm run build:exe` | Packages the full application and generates the Windows NSIS installer inside `release/`. |

---

## ⌨️ Keyboard Shortcuts

| Shortcut | Action |
| :---: | :--- |
| `Ctrl + K` | Open quick project & command palette |
| `N` | Create a new note in the active project |
| `F` | Toggle between **Notes** and **Local Files** |
| `?` | Open shortcuts guide & Conventional Commits Cheat Sheet |
| `Esc` | Close active modals and panels |

---

## 📄 License

Distributed under the **MIT** License. See [LICENSE](LICENSE) for more information.