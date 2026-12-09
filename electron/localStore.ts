/**
 * LocalStore — fully local, offline storage engine for Notie.
 *
 * Design goals:
 *  - Everything lives under a single root folder ("notie") so the whole app
 *    data is portable: copy the folder to another device and import it.
 *  - The on-disk hierarchy mirrors the in-app hierarchy and updates
 *    dynamically when things are renamed / moved / deleted in the app.
 *  - Collision-safe: JSON writes are atomic (tmp + rename) with queued
 *    retries, directory renames that fail because a file is open in another
 *    program (Explorer, another platform, sync tool) are deferred instead of
 *    failing the user operation, and disk names are uniquified by inspecting
 *    the owning id.
 *
 * This module deliberately has no `electron` dependency — the root path is
 * injected so it stays unit-testable.
 */
import {
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
  renameSync,
  rmSync,
  unlinkSync,
  copyFileSync,
  readdirSync,
  statSync,
} from 'fs'
import { join, dirname, sep, extname } from 'path'
import { randomUUID } from 'crypto'

export interface AttachContext {
  pageId?: string | null
  projectId?: string | null
}

export interface ImportResult {
  projects: number
  pages: number
  templates: number
  attachments: number
  skipped: number
}

type Row = Record<string, any>

const MANIFEST = 'manifest.json'
const SETTINGS = 'settings.json'
const PAGE_MARKER = '_page.json'
const PROJECT_MARKER = 'project.json'
const ATTACHMENTS_DIR = 'attachments'
const GRAPH_FILE = 'graph.json'
const SUBPROJECTS_DIR = 'subprojects'
const FLUSH_INTERVAL_MS = 2000

/** Windows reserved device names cannot be folder names. */
const RESERVED = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i

/** Turn an arbitrary title/name into a safe cross-platform folder name. */
export function slugify(name: unknown): string {
  let s = String(name ?? '')
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[. ]+$/g, '')
    .slice(0, 60)
    .replace(/[. ]+$/g, '')
    .trim()
  if (!s) s = 'untitled'
  if (RESERVED.test(s)) s = `${s}_`
  return s
}

function readJsonSafe(path: string): Row | null {
  try {
    return JSON.parse(readFileSync(path, 'utf-8'))
  } catch {
    return null
  }
}

/** Atomic write of a pre-serialized payload: sibling .tmp file, then rename. */
function writeAtomicString(path: string, payload: string): boolean {
  const tmp = `${path}.tmp`
  try {
    writeFileSync(tmp, payload, 'utf-8')
    renameSync(tmp, path)
    return true
  } catch {
    try {
      unlinkSync(tmp)
    } catch {
      /* tmp may not exist — nothing to clean up */
    }
    return false
  }
}

/** Atomic write: serialize to a sibling .tmp file, then rename over target. */
function writeJsonAtomic(path: string, value: unknown): boolean {
  return writeAtomicString(path, JSON.stringify(value, null, 2))
}

/** Rename with a few immediate attempts (locks are usually transient). */
function tryRename(from: string, to: string): boolean {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      renameSync(from, to)
      return true
    } catch {
      /* locked by another program — retry */
    }
  }
  return false
}

function tryRemove(path: string, recursive: boolean): boolean {
  try {
    rmSync(path, { recursive, force: true })
    return true
  } catch {
    return false
  }
}

function isDir(path: string): boolean {
  try {
    return statSync(path).isDirectory()
  } catch {
    return false
  }
}

function listDirs(path: string): string[] {
  try {
    return readdirSync(path, { withFileTypes: true })
      .filter(e => e.isDirectory())
      .map(e => e.name)
  } catch {
    return []
  }
}

function listFiles(path: string): string[] {
  try {
    return readdirSync(path, { withFileTypes: true })
      .filter(e => e.isFile())
      .map(e => e.name)
  } catch {
    return []
  }
}

function now(): string {
  return new Date().toISOString()
}

interface LocalStoreOptions {
  /** Older builds stored attachments in the Electron userData dir. */
  legacyAttachmentsDir?: string
}

export class LocalStore {
  readonly root: string

  private projects = new Map<string, Row>()
  private projectDirs = new Map<string, string>()
  private pages = new Map<string, Row>()
  private pageDirs = new Map<string, string>()
  private templates = new Map<string, Row>()
  private graphs = new Map<string, { nodes: Row[]; edges: Row[] }>()
  private settings: Row = {}
  private attachIndex = new Map<string, string>()

  /** Deferred work for when the OS refuses an operation (file locked). */
  private pendingWrites = new Map<string, string>()
  private pendingDeletes = new Map<string, 'dir' | 'file'>()
  private pendingReconcilePages = new Set<string>()
  private pendingReconcileProjects = new Set<string>()

  private timer: ReturnType<typeof setInterval> | null = null
  private initialized = false
  private readonly options: LocalStoreOptions

  constructor(root: string, options: LocalStoreOptions = {}) {
    this.root = root
    this.options = options
  }

  /* ─────────────────────────── lifecycle ─────────────────────────── */

  init(): void {
    if (this.initialized) return
    this.initialized = true

    mkdirSync(this.root, { recursive: true })
    for (const dir of ['projects', 'templates', join('standalone', 'pages'), ATTACHMENTS_DIR]) {
      mkdirSync(join(this.root, dir), { recursive: true })
    }

    if (!existsSync(join(this.root, MANIFEST))) {
      writeJsonAtomic(join(this.root, MANIFEST), {
        app: 'notie',
        version: 1,
        createdAt: now(),
        updatedAt: now(),
      })
    }

    this.settings = readJsonSafe(join(this.root, SETTINGS)) ?? {}
    if (!existsSync(join(this.root, SETTINGS))) {
      writeJsonAtomic(join(this.root, SETTINGS), this.settings)
    }

    this.loadTemplates()
    this.loadProjectTree(join(this.root, 'projects'))
    this.loadPageTree(join(this.root, 'standalone', 'pages'))
    this.migrateLegacyAttachments()

    this.timer = setInterval(() => this.flushPending(), FLUSH_INTERVAL_MS)
    this.timer.unref?.()
  }

  dispose(): void {
    if (this.timer) {
      clearInterval(this.timer)
      this.timer = null
    }
  }

  getDataRoot(): string {
    return this.root
  }

  private loadTemplates(): void {
    for (const file of listFiles(join(this.root, 'templates'))) {
      if (!file.endsWith('.json')) continue
      const row = readJsonSafe(join(this.root, 'templates', file))
      if (row?.id) this.templates.set(row.id, row)
    }
  }

  /** Recursively load project folders (project.json + graph + pages). */
  private loadProjectTree(dir: string): void {
    for (const name of listDirs(dir)) {
      const projectDir = join(dir, name)
      const marker = join(projectDir, PROJECT_MARKER)
      const row = readJsonSafe(marker)
      if (row?.id) {
        this.projects.set(row.id, row)
        this.projectDirs.set(row.id, projectDir)
        const graph = readJsonSafe(join(projectDir, GRAPH_FILE))
        if (graph && Array.isArray(graph.nodes)) {
          this.graphs.set(row.id, {
            nodes: graph.nodes,
            edges: Array.isArray(graph.edges) ? graph.edges : [],
          })
        }
        this.indexAttachments(join(projectDir, ATTACHMENTS_DIR))
        this.loadPageTree(join(projectDir, 'pages'))
      }
      // Child projects nest in subprojects/, but tolerate any nested folder
      this.loadProjectTree(projectDir)
    }
  }

  /** Recursively load page folders: <slug>/_page.json + attachments + children. */
  private loadPageTree(dir: string): void {
    for (const name of listDirs(dir)) {
      if (name === ATTACHMENTS_DIR) continue
      const pageDir = join(dir, name)
      const row = readJsonSafe(join(pageDir, PAGE_MARKER))
      if (row?.id) {
        this.pages.set(row.id, row)
        this.pageDirs.set(row.id, pageDir)
        this.indexAttachments(join(pageDir, ATTACHMENTS_DIR))
        this.loadPageTree(pageDir)
      }
    }
  }

  private indexAttachments(dir: string): void {
    for (const file of listFiles(dir)) {
      if (!this.attachIndex.has(file)) this.attachIndex.set(file, join(dir, file))
    }
  }

  private migrateLegacyAttachments(): void {
    const legacy = this.options.legacyAttachmentsDir
    if (!legacy || !isDir(legacy)) return
    const dest = join(this.root, ATTACHMENTS_DIR)
    for (const file of listFiles(legacy)) {
      if (this.attachIndex.has(file)) continue
      try {
        const target = join(dest, file)
        if (!existsSync(target)) copyFileSync(join(legacy, file), target)
        this.attachIndex.set(file, target)
      } catch {
        /* best-effort migration */
      }
    }
  }

  /* ─────────────────────────── settings ─────────────────────────── */

  getSettings(): Row {
    return { ...this.settings }
  }

  mergeSettings(patch: Row): Row {
    this.settings = { ...this.settings, ...patch }
    this.writeOrQueue(join(this.root, SETTINGS), this.settings)
    return { ...this.settings }
  }

  needsOnboarding(): boolean {
    const s = this.settings
    if (s.onboardingCompleted) return false
    if (s.lastProjectId || s.lastPageId || s.expandedProjects) return false
    return true
  }

  /* ─────────────────────────── projects ─────────────────────────── */

  listProjects(): Row[] {
    return [...this.projects.values()].sort((a, b) => {
      const pos = (a.position ?? 0) - (b.position ?? 0)
      if (pos !== 0) return pos
      return String(b.created_at ?? '').localeCompare(String(a.created_at ?? ''))
    })
  }

  createProject(payload: { name: string; layout_type: string }): Row {
    const timestamp = now()
    const row: Row = {
      id: randomUUID(),
      user_id: 'local',
      name: payload.name,
      description: null,
      icon: 'folder',
      color: '#8B5CF6',
      layout_type: payload.layout_type || 'document',
      settings: {},
      is_favorite: false,
      is_archived: false,
      position: 0,
      parent_id: null,
      created_at: timestamp,
      updated_at: timestamp,
    }
    const dir = this.uniqueProjectDir(this.projectsRootDir(), slugify(row.name), row.id)
    mkdirSync(dir, { recursive: true })
    this.projects.set(row.id, row)
    this.projectDirs.set(row.id, dir)
    this.writeOrQueue(join(dir, PROJECT_MARKER), row)
    return { ...row }
  }

  updateProject(projectId: string, updates: Row): Row | null {
    const existing = this.projects.get(projectId)
    if (!existing) return null
    const { id: _ignoredId, ...safe } = updates
    const row: Row = { ...existing, ...safe, id: projectId, updated_at: now() }
    this.projects.set(projectId, row)

    const structural =
      row.name !== existing.name || (row.parent_id ?? null) !== (existing.parent_id ?? null)
    if (structural) this.reconcileProject(projectId)

    const dir = this.projectDirs.get(projectId)
    if (dir) this.writeOrQueue(join(dir, PROJECT_MARKER), row)
    return { ...row }
  }

  deleteProject(projectId: string): boolean {
    const doomed = this.collectProjectSubtree(projectId)
    if (!doomed.size) return false

    for (const id of doomed) {
      const dir = this.projectDirs.get(id)
      this.projects.delete(id)
      this.projectDirs.delete(id)
      this.pendingReconcileProjects.delete(id)
      for (const [pageId, page] of this.pages) {
        if (page.project_id && doomed.has(page.project_id)) {
          this.pages.delete(pageId)
          this.pageDirs.delete(pageId)
          this.pendingReconcilePages.delete(pageId)
        }
      }
      this.graphs.delete(id)
      if (dir) this.purgePathState(dir)
    }
    return true
  }

  private collectProjectSubtree(rootId: string): Set<string> {
    const out = new Set<string>()
    if (!this.projects.has(rootId)) return out
    out.add(rootId)
    let changed = true
    while (changed) {
      changed = false
      for (const [id, row] of this.projects) {
        if (!out.has(id) && row.parent_id && out.has(row.parent_id)) {
          out.add(id)
          changed = true
        }
      }
    }
    return out
  }

  /* ─────────────────────────── pages ─────────────────────────── */

  listPages(projectId: string | null): Row[] {
    return [...this.pages.values()]
      .filter(p => (p.project_id ?? null) === (projectId ?? null))
      .sort((a, b) => {
        const pos = (a.position ?? 0) - (b.position ?? 0)
        if (pos !== 0) return pos
        return String(a.created_at ?? '').localeCompare(String(b.created_at ?? ''))
      })
  }

  createPage(payload: {
    projectId: string | null
    title: string
    type: string
    metadata?: Row
    icon?: string | null
  }): Row {
    const projectId = payload.projectId ?? null
    if (projectId && !this.projects.has(projectId)) {
      throw new Error('Project not found')
    }
    const timestamp = now()
    const row: Row = {
      id: randomUUID(),
      project_id: projectId,
      user_id: 'local',
      title: payload.title || 'Untitled',
      content: {},
      icon: payload.icon ?? null,
      cover_url: null,
      position: 0,
      is_archived: false,
      type: payload.type || 'text',
      metadata: payload.metadata ?? {},
      created_at: timestamp,
      updated_at: timestamp,
    }

    const parentId = row.metadata?.parentId
    const parentDir =
      parentId && this.pageDirs.has(parentId) ? this.pageDirs.get(parentId)! : this.basePagesDir(row)
    const dir = this.uniquePageDir(parentDir, slugify(row.title), row.id)
    mkdirSync(join(dir, ATTACHMENTS_DIR), { recursive: true })
    this.pages.set(row.id, row)
    this.pageDirs.set(row.id, dir)
    this.writeOrQueue(join(dir, PAGE_MARKER), row)
    return { ...row }
  }

  updatePage(pageId: string, updates: Row): Row | null {
    const existing = this.pages.get(pageId)
    if (!existing) return null
    const { id: _ignoredId, ...safe } = updates
    const row: Row = { ...existing, ...safe, id: pageId, updated_at: now() }
    this.pages.set(pageId, row)

    const structural =
      row.title !== existing.title ||
      (row.project_id ?? null) !== (existing.project_id ?? null) ||
      (row.metadata?.parentId ?? null) !== (existing.metadata?.parentId ?? null)
    if (structural) this.reconcilePage(pageId)

    const dir = this.pageDirs.get(pageId)
    if (dir) this.writeOrQueue(join(dir, PAGE_MARKER), row)
    return { ...row }
  }

  /** Delete pages; cascades to child pages even if only ancestors are listed. */
  deletePages(pageIds: string[]): number {
    const doomed = new Set<string>()
    let changed = true
    for (const id of pageIds) if (this.pages.has(id)) doomed.add(id)
    while (changed) {
      changed = false
      for (const [id, row] of this.pages) {
        if (!doomed.has(id) && row.metadata?.parentId && doomed.has(row.metadata.parentId)) {
          doomed.add(id)
          changed = true
        }
      }
    }

    for (const id of doomed) {
      const dir = this.pageDirs.get(id)
      this.pages.delete(id)
      this.pageDirs.delete(id)
      this.pendingReconcilePages.delete(id)
      if (dir) this.purgePathState(dir)
    }
    return doomed.size
  }

  /* ─────────────────────────── templates ─────────────────────────── */

  listTemplates(): Row[] {
    return [...this.templates.values()].sort((a, b) =>
      String(b.created_at ?? '').localeCompare(String(a.created_at ?? '')),
    )
  }

  createTemplate(payload: Row): Row {
    const timestamp = now()
    const row: Row = {
      ...payload,
      id: payload.id || randomUUID(),
      user_id: 'local',
      created_at: timestamp,
      updated_at: timestamp,
    }
    this.templates.set(row.id, row)
    this.writeOrQueue(join(this.root, 'templates', `${row.id}.json`), row)
    return { ...row }
  }

  updateTemplate(templateId: string, updates: Row): Row | null {
    const existing = this.templates.get(templateId)
    if (!existing) return null
    const { id: _ignoredId, ...safe } = updates
    const row: Row = { ...existing, ...safe, id: templateId, updated_at: now() }
    this.templates.set(templateId, row)
    this.writeOrQueue(join(this.root, 'templates', `${templateId}.json`), row)
    return { ...row }
  }

  deleteTemplate(templateId: string): boolean {
    if (!this.templates.has(templateId)) return false
    this.templates.delete(templateId)
    const path = join(this.root, 'templates', `${templateId}.json`)
    this.pendingWrites.delete(path)
    if (!tryRemove(path, false)) this.pendingDeletes.set(path, 'file')
    return true
  }

  /* ─────────────────────────── graph ─────────────────────────── */

  getGraph(projectId: string): { nodes: Row[]; edges: Row[] } {
    const graph = this.graphs.get(projectId)
    if (graph) return { nodes: [...graph.nodes], edges: [...graph.edges] }
    return { nodes: [], edges: [] }
  }

  addGraphNode(node: Row): Row {
    const projectId = node.project_id
    if (!projectId || !this.projects.has(projectId)) {
      throw new Error('Project not found')
    }
    const row: Row = { ...node, id: node.id || randomUUID(), created_at: now() }
    const graph = this.graphs.get(projectId) ?? { nodes: [], edges: [] }
    graph.nodes.push(row)
    this.graphs.set(projectId, graph)
    const dir = this.projectDirs.get(projectId)
    if (dir) this.writeOrQueue(join(dir, GRAPH_FILE), graph)
    return { ...row }
  }

  /* ─────────────────────────── attachments ─────────────────────────── */

  /** Resolve where media for a given context should live on disk. */
  attachmentDir(ctx: AttachContext = {}): string {
    if (ctx.pageId) {
      const pageDir = this.pageDirs.get(ctx.pageId)
      if (pageDir) return join(pageDir, ATTACHMENTS_DIR)
    }
    if (ctx.projectId) {
      const projectDir = this.projectDirs.get(ctx.projectId)
      if (projectDir) return join(projectDir, ATTACHMENTS_DIR)
    }
    return join(this.root, ATTACHMENTS_DIR)
  }

  attach(sourcePath: string, ctx: AttachContext = {}): { name: string; size: number } {
    if (!existsSync(sourcePath)) {
      const original = sourcePath.split(/[\\/]/).pop() || sourcePath
      throw new Error(`File not found: ${original}. It may have been moved or deleted.`)
    }
    const dir = this.attachmentDir(ctx)
    mkdirSync(dir, { recursive: true })

    const original = sourcePath.split(/[\\/]/).pop() || 'file'
    const safe = original.replace(/[<>:"/\\|?*\x00-\x1f]/g, '_')
    const ext = extname(safe)
    const base = ext ? safe.slice(0, -ext.length) : safe
    let name = `${Date.now()}_${safe}`
    let n = 2
    while (this.attachIndex.has(name) || existsSync(join(dir, name))) {
      name = `${Date.now()}_${n}_${base}${ext}`
      n++
    }

    const target = join(dir, name)
    copyFileSync(sourcePath, target)
    this.attachIndex.set(name, target)
    return { name, size: statSync(target).size }
  }

  /** Register a file that was produced directly in an attachments dir. */
  registerAttachment(name: string, absPath: string): void {
    this.attachIndex.set(name, absPath)
  }

  resolveAttachment(name: string): string | null {
    return this.attachIndex.get(name) ?? null
  }

  deleteAttachment(name: string): boolean {
    const path = this.attachIndex.get(name)
    if (!path) return false
    if (tryRemove(path, false)) {
      this.attachIndex.delete(name)
      this.pendingWrites.delete(path)
      return true
    }
    // Locked by another program — defer, keep resolving until it is gone.
    this.pendingDeletes.set(path, 'file')
    return true
  }

  /* ─────────────────────────── import (device migration) ─────────────────────────── */

  /**
   * Merge another device's `notie` folder into this one. Additive and
   * id-aware: never deletes local data, skips rows that already exist,
   * copies any missing attachment files.
   */
  importFromFolder(srcRoot: string): ImportResult {
    const manifest = readJsonSafe(join(srcRoot, MANIFEST))
    const looksLikeNotie =
      (manifest && manifest.app === 'notie') ||
      isDir(join(srcRoot, 'projects')) ||
      isDir(join(srcRoot, 'standalone'))
    if (!looksLikeNotie) {
      throw new Error('Not a Notie folder — select the folder that contains manifest.json / projects.')
    }

    const result: ImportResult = { projects: 0, pages: 0, templates: 0, attachments: 0, skipped: 0 }

    // Templates
    for (const file of listFiles(join(srcRoot, 'templates'))) {
      if (!file.endsWith('.json')) continue
      const row = readJsonSafe(join(srcRoot, 'templates', file))
      if (!row?.id) continue
      if (this.templates.has(row.id)) {
        result.skipped++
        continue
      }
      const clean: Row = { ...row, user_id: row.user_id ?? 'local' }
      this.templates.set(clean.id, clean)
      this.writeOrQueue(join(this.root, 'templates', `${clean.id}.json`), clean)
      result.templates++
    }

    // Settings: imported values fill gaps, local values win on conflict
    const srcSettings = readJsonSafe(join(srcRoot, SETTINGS))
    if (srcSettings && Object.keys(srcSettings).length > 0) {
      const merged = { ...srcSettings, ...this.settings }
      const changed = JSON.stringify(merged) !== JSON.stringify(this.settings)
      this.settings = merged
      if (changed) this.writeOrQueue(join(this.root, SETTINGS), this.settings)
    }

    // Projects (parents are visited before their subprojects)
    this.importProjectTree(join(srcRoot, 'projects'), null, result)

    // Standalone pages
    this.importPageTree(join(srcRoot, 'standalone', 'pages'), join(this.root, 'standalone', 'pages'), result)

    // Root-level attachments + any leftovers
    result.attachments += this.copyMissingFiles(
      join(srcRoot, ATTACHMENTS_DIR),
      join(this.root, ATTACHMENTS_DIR),
    )

    const manifestPath = join(this.root, MANIFEST)
    const current = readJsonSafe(manifestPath) ?? { app: 'notie', version: 1, createdAt: now() }
    writeJsonAtomic(manifestPath, { ...current, updatedAt: now() })

    return result
  }

  private importProjectTree(srcDir: string, parentId: string | null, result: ImportResult): void {
    for (const name of listDirs(srcDir)) {
      const projectDir = join(srcDir, name)
      const row = readJsonSafe(join(projectDir, PROJECT_MARKER))
      if (!row?.id) {
        // Not a project marker folder — still scan it for nested content
        this.importProjectTree(projectDir, parentId, result)
        continue
      }

      let destDir: string | null = null
      if (this.projects.has(row.id)) {
        result.skipped++
        destDir = this.projectDirs.get(row.id) ?? null
      } else {
        const clean: Row = {
          ...row,
          user_id: 'local',
          parent_id: row.parent_id && this.projects.has(row.parent_id) ? row.parent_id : parentId,
        }
        const base = clean.parent_id
          ? join(this.projectDirs.get(clean.parent_id)!, SUBPROJECTS_DIR)
          : this.projectsRootDir()
        destDir = this.uniqueProjectDir(base, slugify(clean.name), clean.id)
        mkdirSync(destDir, { recursive: true })
        this.projects.set(clean.id, clean)
        this.projectDirs.set(clean.id, destDir)
        this.writeOrQueue(join(destDir, PROJECT_MARKER), clean)
        result.projects++
      }

      if (!destDir) continue

      // Graph data (only if the destination has none yet)
      const srcGraph = join(projectDir, GRAPH_FILE)
      if (existsSync(srcGraph) && !existsSync(join(destDir, GRAPH_FILE))) {
        const graph = readJsonSafe(srcGraph)
        if (graph && Array.isArray(graph.nodes)) {
          const value = { nodes: graph.nodes, edges: Array.isArray(graph.edges) ? graph.edges : [] }
          this.graphs.set(row.id, value)
          copyFileSync(srcGraph, join(destDir, GRAPH_FILE))
        }
      }

      result.attachments += this.copyMissingFiles(
        join(projectDir, ATTACHMENTS_DIR),
        join(destDir, ATTACHMENTS_DIR),
      )

      this.importPageTree(join(projectDir, 'pages'), join(destDir, 'pages'), result)

      // Child projects nest inside subprojects/ of this project
      this.importProjectTree(join(projectDir, SUBPROJECTS_DIR), row.id, result)
    }
  }

  private importPageTree(srcDir: string, destBase: string, result: ImportResult): void {
    for (const name of listDirs(srcDir)) {
      if (name === ATTACHMENTS_DIR) continue
      const srcPageDir = join(srcDir, name)
      const row = readJsonSafe(join(srcPageDir, PAGE_MARKER))
      if (!row?.id) continue

      let destPageDir: string
      if (this.pages.has(row.id)) {
        result.skipped++
        const existing = this.pageDirs.get(row.id)
        if (!existing) continue
        destPageDir = existing
      } else {
        const clean: Row = { ...row, user_id: 'local' }
        const parentDir =
          clean.metadata?.parentId && this.pageDirs.has(clean.metadata.parentId)
            ? this.pageDirs.get(clean.metadata.parentId)!
            : destBase
        destPageDir = this.uniquePageDir(parentDir, slugify(clean.title), clean.id)
        mkdirSync(join(destPageDir, ATTACHMENTS_DIR), { recursive: true })
        this.pages.set(clean.id, clean)
        this.pageDirs.set(clean.id, destPageDir)
        this.writeOrQueue(join(destPageDir, PAGE_MARKER), clean)
        result.pages++
      }

      result.attachments += this.copyMissingFiles(
        join(srcPageDir, ATTACHMENTS_DIR),
        join(destPageDir, ATTACHMENTS_DIR),
      )

      // Children nest inside the page folder
      this.importPageTree(srcPageDir, destPageDir, result)
    }
  }

  private copyMissingFiles(srcDir: string, destDir: string): number {
    if (!isDir(srcDir)) return 0
    mkdirSync(destDir, { recursive: true })
    let copied = 0
    for (const file of listFiles(srcDir)) {
      const target = join(destDir, file)
      try {
        if (!existsSync(target)) {
          copyFileSync(join(srcDir, file), target)
          copied++
        }
        if (!this.attachIndex.has(file)) this.attachIndex.set(file, target)
      } catch {
        /* skip unreadable files */
      }
    }
    return copied
  }

  /* ─────────────────────────── hierarchy reconciliation ─────────────────────────── */

  private projectsRootDir(): string {
    return join(this.root, 'projects')
  }

  /** Directory a page currently lives in (standalone vs inside a project). */
  private basePagesDir(row: Row): string {
    if (row.project_id) {
      const projectDir = this.projectDirs.get(row.project_id)
      if (projectDir) return join(projectDir, 'pages')
    }
    return join(this.root, 'standalone', 'pages')
  }

  /**
   * Move a project folder so disk matches the app: renames and re-parenting
   * are reflected immediately; failures (locked by another program) are
   * deferred and retried without failing the operation.
   */
  private reconcileProject(projectId: string): void {
    const row = this.projects.get(projectId)
    const current = this.projectDirs.get(projectId)
    if (!row || !current) return

    // Cycle guard: a project can never become its own ancestor
    if (row.parent_id) {
      let cursor = row.parent_id
      let guard = 0
      while (cursor && guard++ < 500) {
        if (cursor === projectId) {
          row.parent_id = null
          break
        }
        cursor = this.projects.get(cursor)?.parent_id ?? null
      }
    }

    let desired: string
    if (row.parent_id && this.projectDirs.has(row.parent_id)) {
      desired = join(this.projectDirs.get(row.parent_id)!, SUBPROJECTS_DIR, slugify(row.name))
    } else {
      desired = join(this.projectsRootDir(), slugify(row.name))
    }

    if (desired === current) return

    if (existsSync(desired)) {
      // A foreign folder (different id, or no marker at all) occupies the
      // desired name — pick a free sibling instead of touching foreign data.
      desired = this.uniqueProjectDir(dirname(desired), slugify(row.name), projectId, false)
    }

    mkdirSync(dirname(desired), { recursive: true })
    if (tryRename(current, desired)) {
      this.rewritePrefix(current, desired)
      this.projectDirs.set(projectId, desired)
      this.pendingReconcileProjects.delete(projectId)
    } else {
      // Another program has the folder open — retry later, keep working
      this.pendingReconcileProjects.add(projectId)
    }
  }

  /** Move a page folder so disk matches the app (rename / move / re-parent). */
  private reconcilePage(pageId: string): void {
    const row = this.pages.get(pageId)
    const current = this.pageDirs.get(pageId)
    if (!row || !current) return

    const parentId = row.metadata?.parentId
    const parentDir =
      parentId && this.pageDirs.has(parentId) ? this.pageDirs.get(parentId)! : this.basePagesDir(row)

    let desired = join(parentDir, slugify(row.title))
    if (desired === current) return

    if (existsSync(desired)) {
      // Foreign page folder occupies the name — pick a free sibling.
      desired = this.uniquePageDir(parentDir, slugify(row.title), pageId, false)
    }

    mkdirSync(dirname(desired), { recursive: true })
    if (tryRename(current, desired)) {
      this.rewritePrefix(current, desired)
      this.pageDirs.set(pageId, desired)
      this.pendingReconcilePages.delete(pageId)
    } else {
      this.pendingReconcilePages.add(pageId)
    }
  }

  /**
   * When a folder is renamed/moved, every recorded path inside it changes
   * too — page dirs, attachment paths and queued writes are rewritten.
   */
  private rewritePrefix(oldBase: string, newBase: string): void {
    if (oldBase === newBase) return
    const oldPrefix = oldBase + sep

    const rewrite = (value: string): string | null => {
      if (value === oldBase) return newBase
      if (value.startsWith(oldPrefix)) return newBase + value.slice(oldBase.length)
      return null
    }

    for (const [id, dir] of this.projectDirs) {
      const next = rewrite(dir)
      if (next) this.projectDirs.set(id, next)
    }
    for (const [id, dir] of this.pageDirs) {
      const next = rewrite(dir)
      if (next) this.pageDirs.set(id, next)
    }
    for (const [name, path] of this.attachIndex) {
      const next = rewrite(path)
      if (next) this.attachIndex.set(name, next)
    }
    const writeKeys = [...this.pendingWrites.keys()]
    for (const key of writeKeys) {
      const next = rewrite(key)
      if (next) {
        const payload = this.pendingWrites.get(key)!
        this.pendingWrites.delete(key)
        this.pendingWrites.set(next, payload)
      }
    }
    const deleteKeys = [...this.pendingDeletes.keys()]
    for (const key of deleteKeys) {
      const next = rewrite(key)
      if (next) {
        const kind = this.pendingDeletes.get(key)!
        this.pendingDeletes.delete(key)
        this.pendingDeletes.set(next, kind)
      }
    }
  }

  /** Drop queued state for a path that is about to be deleted. */
  private purgePathState(dir: string): void {
    const prefix = dir + sep
    for (const key of [...this.pendingWrites.keys()]) {
      if (key === dir || key.startsWith(prefix)) this.pendingWrites.delete(key)
    }
    for (const key of [...this.pendingDeletes.keys()]) {
      if (key === dir || key.startsWith(prefix)) this.pendingDeletes.delete(key)
    }
    for (const [name, path] of [...this.attachIndex]) {
      if (path === dir || path.startsWith(prefix)) this.attachIndex.delete(name)
    }
    // Deferred cleanup — may fail while another program holds the folder
    if (!tryRemove(dir, true)) this.pendingDeletes.set(dir, 'dir')
  }

  /* ─────────────────────────── unique naming ─────────────────────────── */

  private uniqueProjectDir(base: string, slug: string, id: string, allowSameId = true): string {
    let candidate = join(base, slug)
    let n = 2
    while (existsSync(candidate)) {
      const owner = readJsonSafe(join(candidate, PROJECT_MARKER))?.id
      if (allowSameId && owner === id) return candidate
      candidate = join(base, `${slug} (${n})`)
      n++
    }
    return candidate
  }

  private uniquePageDir(base: string, slug: string, id: string, allowSameId = true): string {
    let candidate = join(base, slug)
    let n = 2
    while (existsSync(candidate)) {
      const owner = readJsonSafe(join(candidate, PAGE_MARKER))?.id
      if (allowSameId && owner === id) return candidate
      candidate = join(base, `${slug} (${n})`)
      n++
    }
    return candidate
  }

  /* ─────────────────────────── deferred work ─────────────────────────── */

  private writeOrQueue(path: string, value: unknown): void {
    if (writeJsonAtomic(path, value)) {
      this.pendingWrites.delete(path)
      return
    }
    // Target is locked by another program — retry on the next flush with
    // the newest payload (last write wins, memory stays authoritative).
    this.pendingWrites.set(path, JSON.stringify(value, null, 2))
  }

  /** Retry every deferred rename / write / delete. Safe to call manually. */
  flushPending(): void {
    if (this.pendingReconcileProjects.size) {
      for (const id of [...this.pendingReconcileProjects]) this.reconcileProject(id)
    }
    if (this.pendingReconcilePages.size) {
      for (const id of [...this.pendingReconcilePages]) this.reconcilePage(id)
    }
    for (const [path, payload] of [...this.pendingWrites]) {
      if (writeAtomicString(path, payload)) this.pendingWrites.delete(path)
      /* still locked — keep queued */
    }
    for (const [path, kind] of [...this.pendingDeletes]) {
      if (kind === 'file') {
        if (tryRemove(path, false)) {
          for (const [name, indexed] of [...this.attachIndex]) {
            if (indexed === path) this.attachIndex.delete(name)
          }
          this.pendingDeletes.delete(path)
        }
        continue
      }
      // Directory: never remove a folder that now contains live data
      const hasLiveContent =
        [...this.pageDirs.values()].some(d => d === path || d.startsWith(path + sep)) ||
        [...this.projectDirs.values()].some(d => d === path || d.startsWith(path + sep))
      if (hasLiveContent) {
        this.pendingDeletes.delete(path)
        continue
      }
      if (tryRemove(path, true)) this.pendingDeletes.delete(path)
    }
  }
}
