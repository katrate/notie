# Notie

Notie is a **local-first notes app** built with Electron + React.
There is **no login, no account** — every note, project, image and file lives on
your device inside a single folder named **`notie`**. It works fully offline;
the only thing that goes online is checking for app updates.

## About Notie

Notie is an all-in-one personal workspace: write notes, plan with boards and
checklists, crunch data in tables and charts, collect images in galleries, draw
on an infinite canvas, record audio/video, and organize everything into projects
and folders — without ever signing up for anything.

The core idea is that **your data is just files and folders**. The on-disk
structure under `~/notie` mirrors exactly what you see in the app, in plain JSON
and your original media files. That makes it transparent, portable (copy the
folder to another machine and import it), and safe: nothing is locked into a
database or a cloud account you can lose.

### Page types

Every project and standalone space can contain 14 kinds of pages:

| Page | What it does |
|---|---|
| **Text** | Rich-text document editor with font/color controls, headings, lists and more |
| **Table** | Spreadsheet-like grid with typed columns (including attachment cells) |
| **Board** | Kanban-style columns for drag-and-drop workflow tracking |
| **Chart** | Data visualization — bar, line, pie, area and radar charts |
| **Gallery** | Image gallery layout for visual collections |
| **Dashboard** | Project overview with live stats (pages, checklists, pending tasks…) |
| **Folder** | Groups child pages — this is how the nested folder hierarchy works |
| **Checklist** | To-do and task lists with progress tracking |
| **Audio** | Record and manage audio notes right in the page |
| **Video** | Record and manage video notes |
| **Files** | Attach and manage files, with search and open-in-system actions |
| **PDF** | PDF viewer with OCR text layer — text in scanned pages is searchable and selectable |
| **Timeline** | Chronological view for plans and history |
| **Canvas** | Free-form drawing / whiteboard canvas |

### Organization

- **Projects** with custom icons and colors, drag-to-reorder in the sidebar,
  and **nested sub-projects**.
- **Folder pages** nest arbitrarily deep — the disk hierarchy follows along
  live as you rename or move things.
- **Standalone pages** live outside any project, always visible at the top of
  the sidebar.
- Drag & drop to reorder pages and move them between projects.
- Multi-select pages (Ctrl/Cmd-click) for bulk actions, and right-click
  context menus everywhere.
- Your **last session is restored** on every launch — same project, same page.

### Views

A project can be shown as **Editor**, **Both** (editor + graph), or **Graph** —
an interactive node graph of your pages that persists per project
(`graph.json`). Nodes and edges are part of the data folder like everything else.

### Search & command palette

- Sidebar search and a full **search modal** across all your pages.
- **Command palette** (Ctrl/Cmd+P) with fuzzy search: jump to any page or
  project, create any page type, open settings, switch themes or view modes.

### Templates

Save any page structure as a **template** and reuse it when creating new pages.
Manage templates in Settings → Templates.

### Themes

Eight built-in themes — Akai, Sumi, Copper Vine, Zoku, Atelier Noir,
Eighth Garden, Obscura, Viola — plus light/dark mode and accent color
customization in Settings → Appearance. Preferences are stored locally and
survive restarts and device moves.

### Keyboard shortcuts

Every shortcut is **remappable** in Settings → Shortcuts (capture a new key
combination, reset individual shortcuts or all at once). Defaults cover page
creation, sidebar toggle, view modes, the command palette and more.

### Attachments & documents

- Images and files you attach are stored **inside their own page's folder**
  (`attachments/`), so they move and travel with the page.
- **Convert anything to PDF**: images (with OCR text layer), text/code files,
  and Office documents (DOCX, XLSX, PPTX, RTF, ODT…) — converted PDFs land in
  the same page folder.
- Open attachments with the system viewer, resolve them in Explorer, or delete
  them — all from the app.

### Local storage & privacy

- Everything lives under one root folder (`~/notie` by default) — see the
  layout below.
- **Collision-safe writes**: atomic file writes with retries and deferred
  reconciliation, so having a file open in Explorer (or syncing on another
  platform) never corrupts your data.
- **Import folder** for device migration: copy your `notie` folder anywhere,
  import it from Settings → Account, and all notes, images and files come back.
- **One-time setup**: the welcome page asks your name once (shown in the
  sidebar and Settings → Account) — that's the entire "account".

### Updates

Notie checks GitHub releases for new versions and installs them from the
update banner or Settings → Updates.

## Screenshots

**Main workspace:**

![Main workspace](docs/screenshots/main-workspace.png)

**Page types:**

| | |
|---|---|
| ![Text editor](docs/screenshots/text-editor-page.png) | ![Table page](docs/screenshots/table-page.png) |
| ![Board page](docs/screenshots/board-page.png) | ![Chart page](docs/screenshots/chart-page.png) |
| ![Gallery page](docs/screenshots/gallery-page.png) | ![Dashboard page](docs/screenshots/dashboard-page.png) |
| ![Folder page](docs/screenshots/folder-page.png) | ![Checklist page](docs/screenshots/checklist-page.png) |
| ![Audio page](docs/screenshots/audio-page.png) | ![Video page](docs/screenshots/video-page.png) |
| ![File page](docs/screenshots/file-page.png) | ![Canvas page](docs/screenshots/canvas-page.png) |

## Running

```bash
npm install
npm run build     # type-check + vite build
npm start         # launch the app  (or: npx electron .)
```

Development:

```bash
npm run dev       # vite dev server + electron
```

Tests:

```bash
npm test          # vitest unit tests (local storage engine)
```

## Data folder layout

Everything is stored under the data root (default `~/notie`, overridable via
`notie-config.json` in the Electron userData directory):

```
~/notie/
├── manifest.json                 # marks this as a Notie folder (used by import)
├── settings.json                 # name, theme, last session, onboarding state…
├── attachments/                  # legacy/orphan attachments
├── templates/
│   └── <template-id>.json
├── standalone/
│   └── pages/
│       └── <page-name>/
│           ├── _page.json        # the page record (id, title, content…)
│           ├── attachments/      # images/files added into this page
│           └── <child-page>/     # nested sub-pages, recursively
└── projects/
    └── <project-name>/
        ├── project.json          # project record
        ├── graph.json            # canvas graph nodes/edges
        ├── attachments/
        ├── pages/
        │   └── <page-name>/
        │       ├── _page.json
        │       ├── attachments/
        │       └── <child-page>/ # folder-page hierarchy
        └── subprojects/          # nested projects
```

Notes:

- **Every page is a folder** — uniform layout means renames and moves are simple,
  atomic folder renames that keep children and attachments attached.
- Folder names are cosmetic (sanitized, de-duplicated); `_page.json` / `project.json`
  carry the authoritative `id`, so renaming folders outside the app is safe —
  the app re-adopts them on the next launch.
- The in-memory database is authoritative; disk paths are re-derived and
  reconciled after every change (with retries if the OS reports a lock).

## Moving to a new device

1. Copy the whole `notie` folder from the old device (USB stick, cloud drive, etc.).
2. On the new device, install and open Notie.
3. **Settings → Account → Import Notie folder…** → select the copied folder.
4. The import is additive and id-aware: it never deletes existing local data,
   skips anything that already exists, and copies in missing attachment files.
   A toast reports how many projects, pages and files were imported.

## Configuration

| File | Location | Purpose |
|---|---|---|
| `notie-config.json` | Electron userData dir | `{ "dataRoot": "D:\\my-notie" }` overrides the default `~/notie` location |

## Design notes

The storage engine lives in `electron/localStore.ts`; the full design is
documented in `docs/offline-local-storage.plan.md`.

## Note for Devs
-if you liked this project and wants some improvements or new new features consider contributing
