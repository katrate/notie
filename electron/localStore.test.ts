import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mkdtempSync, rmSync, existsSync, readFileSync, writeFileSync, mkdirSync, openSync, closeSync, readdirSync } from 'fs'
import { join } from 'path'
import { tmpdir } from 'os'
import { LocalStore } from './localStore'

let root: string
let store: LocalStore

function readJson(p: string) {
  return JSON.parse(readFileSync(p, 'utf-8'))
}

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'notie-test-'))
  store = new LocalStore(root)
  store.init()
})

afterEach(() => {
  store.dispose()
  rmSync(root, { recursive: true, force: true })
})

describe('init', () => {
  it('creates the notie root structure with a manifest', () => {
    expect(existsSync(join(root, 'manifest.json'))).toBe(true)
    expect(existsSync(join(root, 'settings.json'))).toBe(true)
    expect(existsSync(join(root, 'projects'))).toBe(true)
    expect(existsSync(join(root, 'templates'))).toBe(true)
    expect(existsSync(join(root, 'standalone', 'pages'))).toBe(true)
    expect(existsSync(join(root, 'attachments'))).toBe(true)
    const manifest = readJson(join(root, 'manifest.json'))
    expect(manifest.app).toBe('notie')
    expect(manifest.version).toBe(1)
  })

  it('reloads existing data from disk on a fresh instance', () => {
    const p = store.createProject({ name: 'Work', layout_type: 'document' })
    store.createPage({ projectId: p.id, title: 'Notes', type: 'text', metadata: {} })
    const reloaded = new LocalStore(root)
    reloaded.init()
    expect(reloaded.listProjects()).toHaveLength(1)
    expect(reloaded.listPages(p.id)).toHaveLength(1)
  })
})

describe('projects hierarchy on disk', () => {
  it('stores a project as a folder containing project.json', () => {
    const p = store.createProject({ name: 'My Project', layout_type: 'board' })
    const dir = join(root, 'projects', 'My Project')
    expect(existsSync(join(dir, 'project.json'))).toBe(true)
    const onDisk = readJson(join(dir, 'project.json'))
    expect(onDisk.id).toBe(p.id)
    expect(onDisk.name).toBe('My Project')
    expect(p.layout_type).toBe('board')
    expect(p.user_id).toBe('local')
  })

  it('renames the folder dynamically when the project is renamed in the app', () => {
    const p = store.createProject({ name: 'Old Name', layout_type: 'document' })
    store.updateProject(p.id, { name: 'New Name' })
    expect(existsSync(join(root, 'projects', 'Old Name'))).toBe(false)
    expect(existsSync(join(root, 'projects', 'New Name', 'project.json'))).toBe(true)
    expect(store.listProjects()[0].name).toBe('New Name')
  })

  it('moves the folder when a project is re-parented', () => {
    const parent = store.createProject({ name: 'Parent', layout_type: 'document' })
    const child = store.createProject({ name: 'Child', layout_type: 'document' })
    store.updateProject(child.id, { parent_id: parent.id })
    expect(existsSync(join(root, 'projects', 'Parent', 'subprojects', 'Child', 'project.json'))).toBe(true)
  })

  it('generates unique folder names for duplicate project names', () => {
    const a = store.createProject({ name: 'Same', layout_type: 'document' })
    const b = store.createProject({ name: 'Same', layout_type: 'document' })
    expect(a.id).not.toBe(b.id)
    const dirs = readdirSync(join(root, 'projects')).sort()
    expect(dirs).toEqual(['Same', 'Same (2)'])
  })

  it('sanitizes invalid characters and reserved names', () => {
    store.createProject({ name: 'My: Notes? <v2>', layout_type: 'document' })
    store.createProject({ name: 'CON', layout_type: 'document' })
    const dirs = readdirSync(join(root, 'projects'))
    expect(dirs.some(d => d.includes(':') || d.includes('?') || d.includes('<'))).toBe(false)
    expect(dirs).toContain('CON_')
  })

  it('deletes the project folder and its rows', () => {
    const p = store.createProject({ name: 'Temp', layout_type: 'document' })
    store.createPage({ projectId: p.id, title: 'Page', type: 'text', metadata: {} })
    store.deleteProject(p.id)
    expect(existsSync(join(root, 'projects', 'Temp'))).toBe(false)
    expect(store.listProjects()).toHaveLength(0)
    expect(store.listPages(p.id)).toHaveLength(0)
  })
})

describe('pages hierarchy on disk', () => {
  it('stores pages as folders with _page.json and an attachments dir', () => {
    const p = store.createProject({ name: 'Proj', layout_type: 'document' })
    const page = store.createPage({ projectId: p.id, title: 'Hello', type: 'text', metadata: {} })
    const dir = join(root, 'projects', 'Proj', 'pages', 'Hello')
    expect(existsSync(join(dir, '_page.json'))).toBe(true)
    expect(existsSync(join(dir, 'attachments'))).toBe(true)
    expect(readJson(join(dir, '_page.json')).id).toBe(page.id)
    expect(page.project_id).toBe(p.id)
  })

  it('nests child pages inside their parent folder (folder hierarchy)', () => {
    const p = store.createProject({ name: 'Proj', layout_type: 'document' })
    const folder = store.createPage({ projectId: p.id, title: 'Folder A', type: 'folder', metadata: {} })
    const child = store.createPage({
      projectId: p.id,
      title: 'Child',
      type: 'text',
      metadata: { parentId: folder.id },
    })
    const childPath = join(root, 'projects', 'Proj', 'pages', 'Folder A', 'Child', '_page.json')
    expect(existsSync(childPath)).toBe(true)
    expect(readJson(childPath).id).toBe(child.id)
    expect(store.listPages(p.id)).toHaveLength(2)
  })

  it('moves a page to a new parent dynamically', () => {
    const p = store.createProject({ name: 'Proj', layout_type: 'document' })
    const a = store.createPage({ projectId: p.id, title: 'A', type: 'folder', metadata: {} })
    const b = store.createPage({ projectId: p.id, title: 'B', type: 'folder', metadata: {} })
    const child = store.createPage({ projectId: p.id, title: 'Kid', type: 'text', metadata: { parentId: a.id } })

    store.updatePage(child.id, { metadata: { parentId: b.id } })
    expect(existsSync(join(root, 'projects', 'Proj', 'pages', 'A', 'Kid'))).toBe(false)
    expect(existsSync(join(root, 'projects', 'Proj', 'pages', 'B', 'Kid', '_page.json'))).toBe(true)
  })

  it('renames a page folder together with its children', () => {
    const p = store.createProject({ name: 'Proj', layout_type: 'document' })
    const folder = store.createPage({ projectId: p.id, title: 'Before', type: 'folder', metadata: {} })
    store.createPage({ projectId: p.id, title: 'Kid', type: 'text', metadata: { parentId: folder.id } })

    store.updatePage(folder.id, { title: 'After' })
    expect(existsSync(join(root, 'projects', 'Proj', 'pages', 'Before'))).toBe(false)
    expect(existsSync(join(root, 'projects', 'Proj', 'pages', 'After', 'Kid', '_page.json'))).toBe(true)
    expect(readJson(join(root, 'projects', 'Proj', 'pages', 'After', '_page.json')).title).toBe('After')
  })

  it('moves a page between projects', () => {
    const p1 = store.createProject({ name: 'One', layout_type: 'document' })
    const p2 = store.createProject({ name: 'Two', layout_type: 'document' })
    const page = store.createPage({ projectId: p1.id, title: 'Mover', type: 'text', metadata: {} })
    store.updatePage(page.id, { project_id: p2.id })
    expect(existsSync(join(root, 'projects', 'One', 'pages', 'Mover'))).toBe(false)
    expect(existsSync(join(root, 'projects', 'Two', 'pages', 'Mover', '_page.json'))).toBe(true)
    expect(store.listPages(p2.id)).toHaveLength(1)
    expect(store.listPages(p1.id)).toHaveLength(0)
  })

  it('stores standalone pages under standalone/pages', () => {
    const page = store.createPage({ projectId: null, title: 'Loose', type: 'text', metadata: { isStandalone: true } })
    expect(existsSync(join(root, 'standalone', 'pages', 'Loose', '_page.json'))).toBe(true)
    expect(page.project_id).toBeNull()
    expect(store.listPages(null)).toHaveLength(1)
  })

  it('persists content updates atomically without leaving .tmp files', () => {
    const p = store.createProject({ name: 'Proj', layout_type: 'document' })
    const page = store.createPage({ projectId: p.id, title: 'Doc', type: 'text', metadata: {} })
    store.updatePage(page.id, { content: { doc: 'hello world' } })
    const dir = join(root, 'projects', 'Proj', 'pages', 'Doc')
    const onDisk = readJson(join(dir, '_page.json'))
    expect(onDisk.content).toEqual({ doc: 'hello world' })
    const leftovers = readdirSync(dir).filter(f => f.endsWith('.tmp'))
    expect(leftovers).toEqual([])
  })

  it('deletes page folders', () => {
    const p = store.createProject({ name: 'Proj', layout_type: 'document' })
    const folder = store.createPage({ projectId: p.id, title: 'F', type: 'folder', metadata: {} })
    const kid = store.createPage({ projectId: p.id, title: 'K', type: 'text', metadata: { parentId: folder.id } })
    store.deletePages([folder.id, kid.id])
    expect(existsSync(join(root, 'projects', 'Proj', 'pages', 'F'))).toBe(false)
    expect(store.listPages(p.id)).toHaveLength(0)
  })

  it('cascades deletion to child pages even if only the parent id is given', () => {
    const p = store.createProject({ name: 'Proj', layout_type: 'document' })
    const folder = store.createPage({ projectId: p.id, title: 'F', type: 'folder', metadata: {} })
    store.createPage({ projectId: p.id, title: 'K', type: 'text', metadata: { parentId: folder.id } })
    store.deletePages([folder.id])
    expect(store.listPages(p.id)).toHaveLength(0)
    expect(existsSync(join(root, 'projects', 'Proj', 'pages', 'F'))).toBe(false)
  })
})

describe('settings', () => {
  it('merges settings patches without clobbering', () => {
    store.mergeSettings({ themeMode: 'light' })
    store.mergeSettings({ lastProjectId: 'abc' })
    const s = store.getSettings()
    expect(s.themeMode).toBe('light')
    expect(s.lastProjectId).toBe('abc')
    expect(readJson(join(root, 'settings.json')).themeMode).toBe('light')
  })

  it('reports onboarding only when nothing has been configured', () => {
    expect(store.needsOnboarding()).toBe(true)
    store.mergeSettings({ onboardingCompleted: true })
    expect(store.needsOnboarding()).toBe(false)
  })
})

describe('templates and graph', () => {
  it('stores templates as json files', () => {
    const t = store.createTemplate({ name: 'Meeting', structure: { pages: [] } })
    expect(existsSync(join(root, 'templates', `${t.id}.json`))).toBe(true)
    expect(store.listTemplates()).toHaveLength(1)
    store.updateTemplate(t.id, { name: 'Standup' })
    expect(store.listTemplates()[0].name).toBe('Standup')
    store.deleteTemplate(t.id)
    expect(store.listTemplates()).toHaveLength(0)
    expect(existsSync(join(root, 'templates', `${t.id}.json`))).toBe(false)
  })

  it('stores graph nodes per project in graph.json', () => {
    const p = store.createProject({ name: 'Proj', layout_type: 'document' })
    store.addGraphNode({ id: 'n1', project_id: p.id, source_type: 'page', label: 'A' })
    expect(existsSync(join(root, 'projects', 'Proj', 'graph.json'))).toBe(true)
    const g = store.getGraph(p.id)
    expect(g.nodes).toHaveLength(1)
    expect(g.edges).toEqual([])
  })
})

describe('attachments inside the folder hierarchy', () => {
  it('copies files into the owning page folder', () => {
    const src = join(root, 'source.png')
    writeFileSync(src, 'fake-png-data')
    const p = store.createProject({ name: 'Proj', layout_type: 'document' })
    const page = store.createPage({ projectId: p.id, title: 'Gallery', type: 'gallery', metadata: {} })
    const result = store.attach(src, { pageId: page.id, projectId: p.id })
    const expected = join(root, 'projects', 'Proj', 'pages', 'Gallery', 'attachments', result.name)
    expect(existsSync(expected)).toBe(true)
    expect(store.resolveAttachment(result.name)).toBe(expected)
    expect(result.size).toBe('fake-png-data'.length)
  })

  it('falls back to project folder when no page context is given', () => {
    const src = join(root, 'source.txt')
    writeFileSync(src, 'data')
    const p = store.createProject({ name: 'Proj', layout_type: 'document' })
    const result = store.attach(src, { projectId: p.id })
    expect(existsSync(join(root, 'projects', 'Proj', 'attachments', result.name))).toBe(true)
  })

  it('moves attachment files along when the page folder moves', () => {
    const src = join(root, 'source.png')
    writeFileSync(src, 'x')
    const p = store.createProject({ name: 'Proj', layout_type: 'document' })
    const page = store.createPage({ projectId: p.id, title: 'Doc', type: 'text', metadata: {} })
    const { name } = store.attach(src, { pageId: page.id, projectId: p.id })
    store.updatePage(page.id, { title: 'Renamed' })
    const moved = join(root, 'projects', 'Proj', 'pages', 'Renamed', 'attachments', name)
    expect(existsSync(moved)).toBe(true)
    expect(store.resolveAttachment(name)).toBe(moved)
  })

  it('deletes attachments', () => {
    const src = join(root, 'source.png')
    writeFileSync(src, 'x')
    const p = store.createProject({ name: 'Proj', layout_type: 'document' })
    const { name } = store.attach(src, { projectId: p.id })
    expect(store.deleteAttachment(name)).toBe(true)
    expect(store.resolveAttachment(name)).toBeNull()
  })

  it('throws a clear error when the source file is missing', () => {
    expect(() => store.attach(join(root, 'nope.png'), {})).toThrow(/not found/i)
  })
})

describe('collision-safe writes (file open elsewhere)', () => {
  it('keeps working while a page file is held open by another program', () => {
    const p = store.createProject({ name: 'Proj', layout_type: 'document' })
    const page = store.createPage({ projectId: p.id, title: 'Doc', type: 'text', metadata: {} })
    const file = join(root, 'projects', 'Proj', 'pages', 'Doc', '_page.json')

    const handle = openSync(file, 'r')
    try {
      // Must not throw even if the OS refuses a rewrite-while-locked
      store.updatePage(page.id, { content: { locked: true } })
    } finally {
      closeSync(handle)
    }

    // Deferred/queued write must land after the lock is gone
    store.flushPending()
    const onDisk = readJson(file)
    expect(onDisk.content).toEqual({ locked: true })
    expect(store.listPages(p.id)[0].content).toEqual({ locked: true })
  })

  it('never loses the newest update when writes are queued', () => {
    const p = store.createProject({ name: 'Proj', layout_type: 'document' })
    const page = store.createPage({ projectId: p.id, title: 'Doc', type: 'text', metadata: {} })
    store.updatePage(page.id, { content: { v: 1 } })
    store.updatePage(page.id, { content: { v: 2 } })
    store.flushPending()
    const onDisk = readJson(join(root, 'projects', 'Proj', 'pages', 'Doc', '_page.json'))
    expect(onDisk.content).toEqual({ v: 2 })
  })
})

describe('import folder (device migration)', () => {
  function buildSourceFolder(): { src: string; projectId: string; pageId: string; attachName: string } {
    const src = mkdtempSync(join(tmpdir(), 'notie-src-'))
    const s = new LocalStore(src)
    s.init()
    const p = s.createProject({ name: 'Travel', layout_type: 'document' })
    const page = s.createPage({ projectId: p.id, title: 'Japan Trip', type: 'text', metadata: {} })
    s.updatePage(page.id, { content: { body: 'itinerary' } })
    const media = join(src, 'photo.jpg')
    writeFileSync(media, 'jpeg-bytes')
    const { name } = s.attach(media, { pageId: page.id, projectId: p.id })
    s.createTemplate({ name: 'Tpl', structure: {} })
    s.mergeSettings({ themeMode: 'light', customTheme: 'aurora' })
    return { src, projectId: p.id, pageId: page.id, attachName: name }
  }

  it('rejects folders that are not a Notie folder', () => {
    const notNotie = mkdtempSync(join(tmpdir(), 'random-'))
    try {
      expect(() => store.importFromFolder(notNotie)).toThrow(/not a notie folder/i)
    } finally {
      rmSync(notNotie, { recursive: true, force: true })
    }
  })

  it('imports projects, pages, attachments, templates and settings', () => {
    const { src, pageId, attachName } = buildSourceFolder()
    try {
      const result = store.importFromFolder(src)
      expect(result.projects).toBe(1)
      expect(result.pages).toBe(1)
      expect(result.templates).toBe(1)
      expect(result.attachments).toBe(1)

      const projects = store.listProjects()
      expect(projects[0].name).toBe('Travel')
      const pages = store.listPages(projects[0].id)
      expect(pages[0].id).toBe(pageId)
      expect(pages[0].content).toEqual({ body: 'itinerary' })

      const resolved = store.resolveAttachment(attachName)
      expect(resolved).not.toBeNull()
      expect(existsSync(resolved!)).toBe(true)
      expect(readFileSync(resolved!, 'utf-8')).toBe('jpeg-bytes')

      const settings = store.getSettings()
      expect(settings.themeMode).toBe('light')
      expect(settings.customTheme).toBe('aurora')
      expect(store.listTemplates()).toHaveLength(1)
    } finally {
      rmSync(src, { recursive: true, force: true })
    }
  })

  it('is idempotent — re-importing skips everything already present', () => {
    const { src } = buildSourceFolder()
    try {
      store.importFromFolder(src)
      const second = store.importFromFolder(src)
      expect(second.projects).toBe(0)
      expect(second.pages).toBe(0)
      expect(second.templates).toBe(0)
      expect(second.attachments).toBe(0)
      expect(store.listProjects()).toHaveLength(1)
    } finally {
      rmSync(src, { recursive: true, force: true })
    }
  })

  it('keeps local data when imported data has the same ids', () => {
    const local = store.createProject({ name: 'Local Project', layout_type: 'document' })
    const { src } = buildSourceFolder()
    try {
      // Simulate same-id conflict: rewrite source project id to the local one
      const srcProjectFile = join(src, 'projects', 'Travel', 'project.json')
      const row = readJson(srcProjectFile)
      row.id = local.id
      writeFileSync(srcProjectFile, JSON.stringify(row))

      const result = store.importFromFolder(src)
      expect(result.skipped).toBeGreaterThan(0)
      expect(store.listProjects()).toHaveLength(1)
      expect(store.listProjects()[0].name).toBe('Local Project')
    } finally {
      rmSync(src, { recursive: true, force: true })
    }
  })

  it('imports nested folder hierarchies intact', () => {
    const { src } = buildSourceFolder()
    try {
      const s2 = new LocalStore(src)
      s2.init()
      // build nested pages in the source
      const proj = s2.listProjects()[0]
      const folder = s2.createPage({ projectId: proj.id, title: 'Folder', type: 'folder', metadata: {} })
      s2.createPage({ projectId: proj.id, title: 'Deep', type: 'text', metadata: { parentId: folder.id } })

      store.importFromFolder(src)
      const imported = store.listProjects()[0]
      const pages = store.listPages(imported.id)
      expect(pages).toHaveLength(3)
      const deep = pages.find(p => p.title === 'Deep')!
      expect(deep.metadata.parentId).toBe(folder.id)
      expect(existsSync(join(root, 'projects', 'Travel', 'pages', 'Folder', 'Deep', '_page.json'))).toBe(true)
    } finally {
      rmSync(src, { recursive: true, force: true })
    }
  })
})
