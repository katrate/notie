# Notie — Fully Offline, Local-First Storage Plan

## Goal

Convert Notie from a Supabase-backed (auth + cloud DB) Electron app into a **100% local, offline,
login-free** app where:

1. **No auth required** — app opens straight into the workspace, no network calls.
2. **Everything lives under one root folder named `notie`** (default `~/notie`, i.e.
   `C:\Users\HP\notie` on this machine), including images/files attached to pages.
3. **On-disk hierarchy mirrors the in-app hierarchy** — projects are folders, folder pages are
   nested folders, and the disk structure **updates dynamically** when things are renamed, moved
   or deleted in the app.
4. **Collision-safe writes** — no data loss or crashes when a file/folder is open in Explorer,
   another app, or synced on another platform (locked-file retries, atomic writes, deferred
   reconciliation, id-based dedupe).
5. **Import folder feature** — copy your `notie` folder to a new device, open Notie, import the
   folder, and everything (notes + media) comes back.

## Current architecture (read from code)

- Renderer talks only to `window.electronAPI` (preload → IPC → `electron/main.ts` → Supabase).
- IPC surface: `data:fetchProjects/fetchPages/fetchStandalonePages/getProfileSettings/
  mergeProfileSettings/checkNeedsOnboarding/createProject/createPage/updatePage/updateProject/
  deleteProject/deletePages/fetchTemplates/createTemplate/updateTemplate/deleteTemplate/
  fetchGraphData/addGraphNode`, auth handlers, file handlers (`file:attach`, `file:convertToPdf`,
  `file:resolveAttachmentPath`, `file:deleteAttachment`), `notie-attachment://` protocol.
- Hierarchy in app: `projects.parent_id` (schema only, renderer keeps projects flat) and
  `pages.metadata.parentId` (folder pages containing child pages — the real "subfolders").
- Attachments currently go to `userData/attachments/` (device-bound, not portable).
- Renderer `src/lib/supabase.ts` is dead code (nothing imports it).

## Target disk layout

```
~/notie/                                 ← data root (the "notie root folder")
├── manifest.json                        { app:"notie", version:1, createdAt, updatedAt }
├── settings.json                        profile settings (theme, lastSession, expandedProjects, onboarding…)
├── attachments/                         legacy/orphan attachments (back-compat fallback)
├── templates/
│   └── <slug>.json
├── standalone/
│   └── pages/
│       └── <slug>/                      ← every page is a folder (uniform, so renames/moves
│           ├── _page.json                  are folder renames; children nest inside)
│           └── attachments/             ← images/files added into this page live here
└── projects/
    └── <slug>/
        ├── project.json                 project record (id, name, icon, color, layout, settings…)
        ├── graph.json                   { nodes:[], edges:[] } per project
        ├── attachments/                 project-level attachments (fallback)
        └── pages/
            └── <slug>/
                ├── _page.json
                ├── attachments/         media added into the page
                └── <child-slug>/        sub-page (folder) hierarchy, recursively
                    └── _page.json (+ attachments/ + children…)
```

- Slug = sanitized title/name (invalid Windows chars, reserved names, trailing dots stripped);
  uniqueness guaranteed by checking the on-disk owner id and appending ` (2)`, ` (3)`…
- `_page.json` / `project.json` carry the authoritative `id` — disk names are cosmetic, the
  in-memory DB (loaded once at startup) is authoritative.

## Dynamic hierarchy + collision safety (key requirements)

- **Mirror on every change**: after any create/rename/move/delete the store computes the
  *desired path* from the parent chain + current name, and reconciles disk:
  - rename/move = `renameSync` of the page/project directory (same volume → atomic),
  - children path indexes updated by prefix rewrite,
  - delete = recursive `rmSync` of the directory.
- **Locked-file resilience** (Explorer/other platform holding handles):
  - all JSON writes are **atomic** (write `*.tmp` → rename over target) with bounded retries,
  - directory renames retry a few times on `EPERM/EBUSY`; on persistent failure the operation
    **still succeeds in-app** — the path is queued for deferred reconciliation (retried on a
    timer and on the next mutation), never surfacing as data loss,
  - deletes that fail on locks are queued the same way (row removed immediately, disk cleanup
    retried later).
- **Import is additive and id-aware**: never deletes local data; rows whose `id` already exists
  are skipped; missing attachment files are copied in; settings merge with local winning.

## Changes by file

### New
| File | Purpose |
|---|---|
| `electron/localStore.ts` | Pure storage engine (no `electron` import — root path injected): load/persist, hierarchy reconcile, atomic writes + retries, attachments index, import/merge. |
| `electron/localStore.test.ts` | Vitest unit tests (TDD: written first, RED → GREEN). |
| `docs/offline-local-storage.plan.md` | This plan. |

### Rewritten / edited
| File | Change |
|---|---|
| `electron/main.ts` | Drop Supabase/WebSocket/auth-session/auto-updater network calls. All `data:*` IPC → `LocalStore`. Local session (`id:"local"`) returned from `auth:getSession` so no login screen ever appears. Attachments read/write under data root. New IPC: `data:importFolder`, `data:getDataRoot`. |
| `electron/preload.ts` | Expose `importFolder`, `getDataRoot`; `attachFile`/`convertToPdf` accept optional `{ pageId, projectId }` context. |
| `src/App.tsx` | Remove `AuthScreen` branch — app always renders workspace (session guaranteed local). |
| `src/components/settings/SettingsModal.tsx` | Account tab → "Local storage" card: data-folder path, **Open folder**, **Import Notie folder…**, remove Sign Out. |
| `src/electron.d.ts` | Types for new/changed APIs. |
| `src/components/workspace/FileView.tsx`, `EditableTable.tsx`, `PdfView.tsx` | Pass page/project context when attaching so media lands in the page's folder. |
| `src/lib/supabase.ts` | Delete (dead code). |
| `package.json` | Remove `@supabase/supabase-js`; add `vitest` + `test` script. |
| `README.md` | Document offline mode, folder layout, import/migration. |

### Untouched
All views/stores (their `electronAPI` contract is preserved) and `schema.sql`
(kept as historical reference of the cloud schema).

## Import-folder flow (device migration)

1. Settings → Account (Local storage) → **Import Notie folder…**
2. Native directory picker → validate (`manifest.json` with `app:"notie"` or `projects/` present).
3. Walk source tree: merge projects/pages/templates/graphs/settings rows (id-aware, additive),
   copy missing attachment files.
4. Reload store → reload window → toast "Imported N projects, M pages, K files".

## Verification

1. RED: `npx vitest run` fails (module missing) after tests are written.
2. GREEN: tests pass after `localStore` implementation (hierarchy, rename/move/delete mirror,
   collision naming, import merge, settings, locked-write retry).
3. `npx tsc --noEmit` — no type errors.
4. `npm run build` — tsc + vite build succeed.
5. Smoke run: launch app, confirm `~/notie` is created with expected structure, no console
   errors, no network calls to Supabase.

## Explicitly out of scope

- Migrating existing cloud (Supabase) data — credentials are not available in the repo
  (`.env.lock` is encrypted, code has placeholders); noted for the user as follow-up.
- `schema.sql` and the CI workflow's build/release steps.
