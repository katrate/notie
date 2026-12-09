# Notie — Offline Edition

Notie is a **local-first, offline notes app** built with Electron + React.
There is **no login, no account** — every note, project, image and file lives on
your device inside a single folder named **`notie`**. (The only thing that still
goes online is checking for app updates, exactly like the original.)

## Features

- 📁 **One root folder** — all data lives under `~/notie` (`C:\Users\HP\notie` on Windows).
- 🗂️ **Hierarchy on disk mirrors the app** — projects are folders, folder pages nest
  as subfolders, and renames/moves in the app rename/move folders on disk instantly.
- 🖼️ **Attachments live inside their page's folder** — images and files added to a page
  are stored in that page's `attachments/` subfolder, so they travel with the page.
- 🔄 **Collision-safe writes** — atomic writes (temp file + rename), retries, and
  deferred reconciliation mean a file/folder being open in Explorer, another app,
  or synced on another platform never corrupts your data.
- 📥 **Import folder (device migration)** — copy your `notie` folder to a new device,
  open Notie, then *Settings → Account → Import Notie folder…* and everything
  (notes + images + files) comes back automatically.
- 🔄 **Auto-updates** — update checks, downloads and installs from GitHub releases
  work exactly as in the original app.
- 🔌 **Works with zero configuration** — no `.env`, no API keys, no Supabase.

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
├── settings.json                 # theme, last session, onboarding state…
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

## Project status

This is an offline conversion of [katrate/notie](https://github.com/katrate/notie):
Supabase auth/cloud storage, WebSocket sync and the auto-updater were removed and
replaced by the local storage engine in `electron/localStore.ts`
(see `docs/offline-local-storage.plan.md` for the design).
