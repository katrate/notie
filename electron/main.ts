import { app, BrowserWindow, ipcMain, dialog, shell, protocol, Menu } from 'electron'
import { autoUpdater } from 'electron-updater'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'
import { existsSync, mkdirSync, statSync, readFileSync, writeFileSync } from 'fs'
import { readFile } from 'fs/promises'
import { LocalStore, type AttachContext } from './localStore'

const __dirname = dirname(fileURLToPath(import.meta.url))

/* ────────────────────────────────────────────────────────────────
   Local-first storage
   Everything lives under a single "notie" root folder (default
   ~/notie) so the whole dataset is portable between devices via
   the in-app "Import Notie folder" feature.
   ──────────────────────────────────────────────────────────────── */

if (process.env.NOTIE_USER_DATA) {
  app.setPath('userData', process.env.NOTIE_USER_DATA)
}

function dataRootConfigPath() {
  return join(app.getPath('userData'), 'notie-config.json')
}

function resolveDataRoot(): string {
  if (process.env.NOTIE_DATA_ROOT) {
    return process.env.NOTIE_DATA_ROOT
  }
  try {
    const cfg = JSON.parse(readFileSync(dataRootConfigPath(), 'utf-8')) as { dataRoot?: string }
    if (cfg && typeof cfg.dataRoot === 'string' && cfg.dataRoot.trim()) return cfg.dataRoot.trim()
  } catch {
    /* first run — no config yet */
  }
  return join(app.getPath('home'), 'notie')
}

let store: LocalStore

/** Notie runs fully offline: a fixed local session, no login ever. */
const LOCAL_USER = {
  id: 'local',
  email: 'local@notie.local',
  app_metadata: {} as Record<string, unknown>,
  user_metadata: { display_name: 'Local User' },
}

function localSession() {
  return { user: LOCAL_USER }
}

const isDev = !!process.env.VITE_DEV_SERVER_URL

/** Wrap a synchronous store call into the standard { data } / { error } IPC shape. */
function invoke<A extends unknown[], R>(fn: (...args: A) => R) {
  return async (
    _event: Electron.IpcMainInvokeEvent,
    ...args: A
  ): Promise<{ data?: R; error?: string }> => {
    try {
      return { data: fn(...args) }
    } catch (err: unknown) {
      return { error: err instanceof Error ? err.message : 'Request failed' }
    }
  }
}

// Register custom scheme as privileged before app is ready
protocol.registerSchemesAsPrivileged([
  {
    scheme: 'notie-attachment',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      // corsEnabled must be false (default) so fetch from localhost works without CORS headers
      corsEnabled: false,
    },
  },
])

let mainWindow: BrowserWindow | null = null

if (process.platform === 'win32') {
  app.setAppUserModelId('com.notie.dev')
}
app.setName('Notie')

function createWindow() {
  const iconFile = process.platform === 'win32' ? 'icon.ico' : 'logo.png'
  mainWindow = new BrowserWindow({
    title: 'Notie',
    width: 1280,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    icon: join(__dirname, process.env.VITE_DEV_SERVER_URL ? `../public/${iconFile}` : `../dist/${iconFile}`),
    webPreferences: {
      preload: join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  })
  mainWindow.maximize()

  if (process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL)
  } else {
    mainWindow.loadFile(join(__dirname, '../dist/index.html'))
  }
}

/* ── Auto Updater (GitHub releases — works like the original app) ── */

if (!isDev) {
  autoUpdater.autoDownload = false

  autoUpdater.on('checking-for-update', () => {
    mainWindow?.webContents.send('update:checking')
  })

  autoUpdater.on('update-available', (info) => {
    mainWindow?.webContents.send('update:available', info)
  })

  autoUpdater.on('update-not-available', (info) => {
    mainWindow?.webContents.send('update:not-available', info)
  })

  autoUpdater.on('download-progress', (progress) => {
    mainWindow?.webContents.send('update:download-progress', progress)
  })

  autoUpdater.on('update-downloaded', (info) => {
    mainWindow?.webContents.send('update:downloaded', info)
  })

  autoUpdater.on('error', (err) => {
    mainWindow?.webContents.send('update:error', err?.message || 'Unknown error')
  })
}

app.whenReady().then(() => {
  store = new LocalStore(resolveDataRoot(), {
    legacyAttachmentsDir: join(app.getPath('userData'), 'attachments'),
  })
  store.init()

  // Serve attachment files (media added into pages) as URLs
  protocol.handle('notie-attachment', async (request) => {
    const url = new URL(request.url)
    // The filename is in the hostname (not pathname) for URLs like:
    // notie-attachment://filename.pdf/
    let storedName = url.hostname
    if (!storedName) {
      // Fallback: try pathname (without leading slash)
      storedName = url.pathname.slice(1)
    }
    // Safe percent-decode
    if (storedName.includes('%')) {
      try {
        storedName = decodeURIComponent(storedName)
      } catch {
        /* keep as-is */
      }
    }
    // Remove trailing slash if present
    storedName = storedName.replace(/\/+$/, '')
    // Prevent path traversal attacks
    if (storedName.includes('..') || storedName.includes(':') || storedName.includes('\\')) {
      return new Response('Forbidden', { status: 403 })
    }
    if (!storedName) {
      return new Response('Not Found', { status: 404 })
    }
    const filePath = store.resolveAttachment(storedName)
    if (!filePath || !existsSync(filePath)) {
      return new Response('Not Found', { status: 404 })
    }
    try {
      const data = await readFile(filePath)
      return new Response(data, {
        headers: { 'Content-Type': 'application/pdf' },
      })
    } catch {
      return new Response('Not Found', { status: 404 })
    }
  })

  Menu.setApplicationMenu(null)
  createWindow()

  // Check for updates shortly after startup (production only)
  if (!isDev) {
    setTimeout(() => {
      autoUpdater.checkForUpdates().catch(() => {
        // Silently ignore network errors during startup check
      })
    }, 5000)
  }
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow()
})

app.on('before-quit', () => {
  store?.flushPending()
  store?.dispose()
})

/* ── Auth (offline — no login, no network) ── */

ipcMain.handle('auth:getSession', async () => localSession())

ipcMain.handle('auth:getUser', async () => LOCAL_USER)

ipcMain.handle('auth:signIn', async () => ({
  error: 'Notie runs fully offline — no account is needed.',
}))

ipcMain.handle('auth:signUp', async () => ({
  error: 'Notie runs fully offline — no account is needed.',
}))

ipcMain.handle('auth:signOut', async () => ({
  error: 'Not available in offline mode — your data stays on this device.',
}))

/* ── Data (all local) ── */

ipcMain.handle('data:fetchProjects', invoke(() => store.listProjects()))

ipcMain.handle(
  'data:fetchPages',
  invoke((projectId: string) => store.listPages(projectId)),
)

ipcMain.handle('data:fetchStandalonePages', invoke(() => store.listPages(null)))

ipcMain.handle('data:getProfileSettings', invoke(() => store.getSettings()))

ipcMain.handle(
  'data:mergeProfileSettings',
  invoke((settingsPatch: Record<string, unknown>) => store.mergeSettings(settingsPatch)),
)

ipcMain.handle('data:checkNeedsOnboarding', invoke(() => store.needsOnboarding()))

ipcMain.handle(
  'data:createProject',
  invoke((payload: { name: string; layout_type: string }) => store.createProject(payload)),
)

ipcMain.handle(
  'data:createPage',
  invoke(
    (payload: {
      projectId: string | null
      title: string
      type: string
      metadata?: Record<string, unknown>
      icon?: string | null
    }) =>
      store.createPage({
        projectId: payload.projectId ?? null,
        title: payload.title,
        type: payload.type,
        metadata: payload.metadata,
        icon: payload.icon ?? null,
      }),
  ),
)

ipcMain.handle(
  'data:updatePage',
  invoke((payload: { pageId: string; updates: Record<string, unknown> }) => {
    const row = store.updatePage(payload.pageId, payload.updates)
    if (!row) throw new Error('Page not found')
    return row
  }),
)

ipcMain.handle(
  'data:updateProject',
  invoke((payload: { projectId: string; updates: Record<string, unknown> }) => {
    const row = store.updateProject(payload.projectId, payload.updates)
    if (!row) throw new Error('Project not found')
    return row
  }),
)

ipcMain.handle(
  'data:deleteProject',
  invoke((projectId: string) => {
    store.deleteProject(projectId)
    return true
  }),
)

ipcMain.handle(
  'data:deletePages',
  invoke((pageIds: string[]) => {
    store.deletePages(pageIds)
    return true
  }),
)

ipcMain.handle('data:fetchTemplates', invoke(() => store.listTemplates()))

ipcMain.handle(
  'data:createTemplate',
  invoke((payload: Record<string, unknown>) => store.createTemplate(payload)),
)

ipcMain.handle(
  'data:updateTemplate',
  invoke((payload: { templateId: string; updates: Record<string, unknown> }) => {
    const row = store.updateTemplate(payload.templateId, payload.updates)
    if (!row) throw new Error('Template not found')
    return row
  }),
)

ipcMain.handle(
  'data:deleteTemplate',
  invoke((templateId: string) => {
    store.deleteTemplate(templateId)
    return true
  }),
)

ipcMain.handle(
  'data:fetchGraphData',
  invoke((projectId: string) => store.getGraph(projectId)),
)

ipcMain.handle(
  'data:addGraphNode',
  invoke((node: Record<string, unknown>) => store.addGraphNode(node)),
)

/* ── Data root / import (device migration) ── */

// Returns a plain string (not the { data } IPC envelope — the settings UI
// renders this value directly as a React child).
ipcMain.handle('data:getDataRoot', async () => store.getDataRoot())

ipcMain.handle('data:importFolder', async () => {
  try {
    const options = {
      title: 'Select the Notie folder to import (from another device)',
      properties: ['openDirectory'] as Array<'openDirectory'>,
      buttonLabel: 'Import folder',
    }
    const result = mainWindow
      ? await dialog.showOpenDialog(mainWindow, options)
      : await dialog.showOpenDialog(options)
    if (result.canceled || !result.filePaths[0]) return { canceled: true }
    const imported = store.importFromFolder(result.filePaths[0])
    store.flushPending()
    return { data: imported }
  } catch (err: unknown) {
    return { error: err instanceof Error ? err.message : 'Import failed' }
  }
})

/* ── Auto Updates ── */

ipcMain.handle('update:check', async () => {
  if (isDev) return { error: 'Cannot check for updates in development mode' }
  try {
    const result = await autoUpdater.checkForUpdates()
    return { result }
  } catch (err: any) {
    return { error: err?.message || 'Failed to check for updates' }
  }
})

ipcMain.handle('update:download', async () => {
  if (isDev) return { error: 'Cannot download updates in development mode' }
  try {
    autoUpdater.downloadUpdate()
    return { success: true }
  } catch (err: any) {
    return { error: err?.message || 'Failed to start download' }
  }
})

ipcMain.handle('update:install', async () => {
  autoUpdater.quitAndInstall()
  return { success: true }
})

ipcMain.handle('update:getVersion', async () => app.getVersion())

/* ── Other IPC Handlers ── */

ipcMain.handle(
  'dialog:openFile',
  async (
    _event,
    options: {
      multiple?: boolean
      title?: string
      filters?: { name: string; extensions: string[] }[]
    },
  ) => {
    const result = await dialog.showOpenDialog({
      title: options.title ?? 'Select a file',
      filters: options.filters,
      properties: options.multiple ? ['multiSelections'] : [],
    })
    return result.filePaths
  },
)

ipcMain.handle('file:attach', (_event, sourcePath: string, context?: AttachContext) =>
  store.attach(sourcePath, context ?? {}),
)

ipcMain.handle('file:exists', async (_event, filePath: string) => {
  return existsSync(filePath)
})

ipcMain.handle('file:openPath', async (_event, filePath: string) => {
  await shell.openPath(filePath)
})

ipcMain.handle('file:resolveAttachmentPath', async (_event, storedName: string) => {
  return store.resolveAttachment(storedName) ?? ''
})

ipcMain.handle('file:deleteAttachment', async (_event, storedName: string) => {
  return { success: store.deleteAttachment(storedName) }
})

/** ── Helpers ── */

/** Replace non-WinAnsi characters that Courier (StandardFonts) can't encode.
 *  WinAnsi supports: 0x20-0x7E (ASCII printable), 0xA0-0xFF (extended Latin).
 *  Everything else (newlines, arrows, emoji, CJK, etc.) gets replaced with spaces. */
function sanitizeForPdfText(text: string): string {
  return text
    .replace(/\r?\n/g, ' ') // newlines
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '') // other control chars
    .replace(/\t/g, ' ') // tabs
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, ' ') // any non-WinAnsi Unicode
    .replace(/  +/g, ' ') // collapse multiple spaces
    .trim()
}

/** ── Types ── */

interface OcrWord {
  text: string
  x: number // PDF point coords (US Letter space 612x792)
  y: number
  w: number
  h: number
}

/**
 * Extract text from an image via OCR and return word bounding boxes
 * in PDF coordinate space (US Letter, 612x792 pts, image centered with 40pt margins).
 */
async function runImageOcr(
  imagePath: string,
  imgWidth: number,
  imgHeight: number,
): Promise<OcrWord[]> {
  try {
    const Tesseract = await import('tesseract.js')
    const worker = await Tesseract.createWorker('eng')
    const { data } = await worker.recognize(imagePath)
    await worker.terminate()

    const words = (data as { words?: Array<{ text: string; bbox: { x0: number; y0: number; x1: number; y1: number } }> }).words
    if (!words || words.length === 0) return []

    const pageWidth = 612
    const pageHeight = 792
    const margin = 40
    const fitW = pageWidth - margin * 2
    const fitH = pageHeight - margin * 2
    const scale = Math.min(fitW / imgWidth, fitH / imgHeight)
    const renderedW = imgWidth * scale
    const renderedH = imgHeight * scale
    const imgX = (pageWidth - renderedW) / 2
    const imgY = (pageHeight - renderedH) / 2

    // Filter out very short text (likely noise)
    const goodWords = words.filter(w => w.text && w.text.length >= 2 && w.bbox)

    return goodWords.map((w: any) => ({
      text: w.text,
      x: imgX + w.bbox.x0 * scale,
      y: imgY + (imgHeight - w.bbox.y1) * scale, // flip Y: image top → PDF bottom
      w: (w.bbox.x1 - w.bbox.x0) * scale,
      h: (w.bbox.y1 - w.bbox.y0) * scale,
    }))
  } catch {
    return [] // OCR is best-effort
  }
}

/**
 * Convert a source file to PDF and save it into the owning folder's
 * attachments directory (page folder → project folder → root).
 * Supports: images, text/code files, Office docs (via mammoth/xlsx), PSB (via sharp)
 */
ipcMain.handle('file:convertToPdf', async (_event, sourcePath: string, context?: AttachContext) => {
  const attachmentsDir = store.attachmentDir(context ?? {})
  if (!existsSync(attachmentsDir)) {
    mkdirSync(attachmentsDir, { recursive: true })
  }

  const ext = sourcePath.split('.').pop()?.toLowerCase() || ''
  const origName = sourcePath.split(/[\\/]/).pop() || 'document'
  const pdfName = `${Date.now()}_${origName.replace(/\.[^.]+$/, '')}.pdf`
  const pdfPath = join(attachmentsDir, pdfName)
  // Reserve the name immediately so nothing else can claim it
  store.registerAttachment(pdfName, pdfPath)

  // ── Image formats that pdf-lib handles directly ──
  const imageDirectExts = ['png', 'jpg', 'jpeg']
  // ── Image formats that need Sharp conversion (PSD is handled here too) ──
  const imageConversionExts = ['bmp', 'gif', 'tiff', 'tif', 'webp', 'svg', 'ico', 'psd']
  // ── Text/code formats (read as UTF-8, rendered with Courier) ──
  const textExts = ['txt', 'csv', 'xml', 'html', 'htm', 'css', 'js', 'ts', 'jsx', 'tsx', 'json', 'md', 'yaml', 'yml', 'toml', 'ini', 'cfg', 'log', 'bat', 'sh', 'ps1']
  // ── Rich formats (handled by Node libraries) ──
  const officeExts = ['doc', 'docx', 'xls', 'xlsx', 'xlxs', 'ppt', 'pptx', 'odt', 'ods', 'odp', 'rtf']
  // ── Adobe/other formats ──
  const otherExts = ['ai', 'eps', 'ps', 'prn', 'indd']

  try {
    // ── Check file existence & accessibility first ──
    if (!existsSync(sourcePath)) {
      return {
        error: `File not found: ${origName}. It may have been moved or deleted.`,
        name: pdfName,
      }
    }
    try {
      statSync(sourcePath)
    } catch {
      return {
        error: `Cannot access ${origName}. It may be open in another program (like Excel) or you may not have permission to read it. Close the file in any other program and try again.`,
        name: pdfName,
      }
    }

    // ────────────────────────────────────────────────
    // Case 1: Direct image → PDF via pdf-lib + OCR
    // ────────────────────────────────────────────────
    if (imageDirectExts.includes(ext)) {
      const { PDFDocument } = await import('pdf-lib')
      const imgBuffer = readFileSync(sourcePath)
      const doc = await PDFDocument.create()
      const page = doc.addPage()
      const { width, height } = page.getSize()

      let image
      if (ext === 'png') {
        image = await doc.embedPng(imgBuffer)
      } else {
        image = await doc.embedJpg(imgBuffer)
      }

      const imgWidth = image.width
      const imgHeight = image.height

      const imgDims = image.scaleToFit(width - 40, height - 40)
      page.drawImage(image, {
        x: (width - imgDims.width) / 2,
        y: (height - imgDims.height) / 2,
        width: imgDims.width,
        height: imgDims.height,
      })

      const pdfBytes = await doc.save()
      writeFileSync(pdfPath, Buffer.from(pdfBytes))
      const stats = statSync(pdfPath)

      // OCR for text-in-image highlighting (best-effort)
      const ocrWords = await runImageOcr(sourcePath, imgWidth, imgHeight)

      return { name: pdfName, size: stats.size, originalName: origName, ocrWords }
    }

    // ────────────────────────────────────────────────
    // Case 2: Complex image → convert to PNG with Sharp → pdf-lib + OCR
    // ────────────────────────────────────────────────
    if (imageConversionExts.includes(ext)) {
      const sharp = (await import('sharp')).default
      const { PDFDocument } = await import('pdf-lib')

      // Get original image dimensions for OCR coordinate mapping
      const metadata = await sharp(sourcePath).metadata()
      const imgWidth = metadata.width || 0
      const imgHeight = metadata.height || 0

      const pngBuffer = await sharp(sourcePath).png().toBuffer()
      const doc = await PDFDocument.create()
      const page = doc.addPage()
      const { width, height } = page.getSize()
      const image = await doc.embedPng(pngBuffer)
      const imgDims = image.scaleToFit(width - 40, height - 40)
      page.drawImage(image, {
        x: (width - imgDims.width) / 2,
        y: (height - imgDims.height) / 2,
        width: imgDims.width,
        height: imgDims.height,
      })

      const pdfBytes = await doc.save()
      writeFileSync(pdfPath, Buffer.from(pdfBytes))
      const stats = statSync(pdfPath)

      // OCR for text-in-image highlighting (best-effort)
      const ocrWords = imgWidth > 0 && imgHeight > 0
        ? await runImageOcr(sourcePath, imgWidth, imgHeight)
        : []

      return { name: pdfName, size: stats.size, originalName: origName, ocrWords }
    }

    // ────────────────────────────────────────────────
    // Case 3: Text/code → read text, create PDF via pdf-lib
    // ────────────────────────────────────────────────
    if (textExts.includes(ext)) {
      const { PDFDocument, StandardFonts } = await import('pdf-lib')
      const rawContent = readFileSync(sourcePath, 'utf-8')
      // Sanitize for pdf-lib's WinAnsi fonts (strip newlines, tabs, non-encodable Unicode)
      const content = sanitizeForPdfText(rawContent)
      const doc = await PDFDocument.create()
      const font = await doc.embedFont(StandardFonts.Courier)
      const fontSize = 10
      const lineHeight = fontSize * 1.4
      const margin = 40
      const pageWidth = 612 // US Letter
      const pageHeight = 792
      const maxWidth = pageWidth - margin * 2
      const maxLinesPerPage = Math.floor((pageHeight - margin * 2) / lineHeight)

      // Split into words for wrapping
      const words = content.split(/(\s+)/)
      let lines: string[] = []
      let currentLine = ''

      for (const word of words) {
        const testLine = currentLine ? currentLine + word : word
        const textWidth = font.widthOfTextAtSize(testLine, fontSize)
        if (textWidth > maxWidth && currentLine) {
          lines.push(currentLine)
          currentLine = word.trim() ? word : ''
        } else {
          currentLine = testLine
        }
      }
      if (currentLine.trim()) lines.push(currentLine)

      // Create pages (draw each line individually to avoid WinAnsi newline encoding errors)
      for (let i = 0; i < lines.length; i += maxLinesPerPage) {
        const pageLines = lines.slice(i, i + maxLinesPerPage)
        const page = doc.addPage([pageWidth, pageHeight])
        for (let j = 0; j < pageLines.length; j++) {
          // Strip any remaining newlines before drawing (WinAnsi can't encode 0x0a)
          const clean = pageLines[j].replace(/[\r\n]/g, ' ')
          page.drawText(clean, {
            x: margin,
            y: pageHeight - margin - lineHeight - j * lineHeight,
            size: fontSize,
            font,
            maxWidth,
          })
        }
      }

      if (doc.getPageCount() === 0) {
        doc.addPage()
      }

      const pdfBytes = await doc.save()
      writeFileSync(pdfPath, Buffer.from(pdfBytes))
      const stats = statSync(pdfPath)
      return { name: pdfName, size: stats.size, originalName: origName }
    }

    // ────────────────────────────────────────────────
    // Case 4: Office / document formats → extract text, render as PDF via pdf-lib
    // ────────────────────────────────────────────────
    if (officeExts.includes(ext) || otherExts.includes(ext)) {
      let text = ''

      // ── DOCX: mammoth ──
      if (ext === 'docx') {
        const mammoth = await import('mammoth')
        const result = await mammoth.extractRawText({ path: sourcePath })
        text = result.value
      }
      // ── XLSX / XLS: SheetJS ──
      else if (ext === 'xlsx' || ext === 'xlxs' || ext === 'xls') {
        const XLSX = await import('xlsx')
        const workbook = XLSX.readFile(sourcePath)
        const parts: string[] = []
        for (const sheetName of workbook.SheetNames) {
          const sheet = workbook.Sheets[sheetName]
          const csv = XLSX.utils.sheet_to_csv(sheet)
          parts.push(`── ${sheetName} ──`, '', csv, '')
        }
        text = parts.join('\n')
      }
      // ── PPTX: extract text from ZIP/XML slides ──
      else if (ext === 'pptx') {
        const JSZip = await import('jszip')
        const zip = await JSZip.loadAsync(readFileSync(sourcePath))
        const slideFiles = Object.keys(zip.files)
          .filter(f => /^ppt\/slides\/slide\d+\.xml$/.test(f))
          .sort()
        const parts: string[] = []
        for (const file of slideFiles) {
          const xml = await zip.files[file].async('text')
          const slideText = xml.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
          if (slideText) parts.push(slideText)
        }
        text = parts.join('\n\n')
      }
      // ── RTF: strip control words ──
      else if (ext === 'rtf') {
        const content = readFileSync(sourcePath, 'utf-8')
        text = content
          .replace(/\\[a-z]+[-]?\d*\b/g, ' ')
          .replace(/\{[^}]*\}/g, ' ')
          .replace(/\\(?:'[0-9a-f]{2}|[^\s])/g, ' ')
          .replace(/[{}]/g, ' ')
          .replace(/\s+/g, ' ')
          .trim()
      }
      // ── DOC / ODT / ODS / ODP: ZIP-based XML ──
      else if (['odt', 'ods', 'odp'].includes(ext)) {
        const JSZip = await import('jszip')
        const zip = await JSZip.loadAsync(readFileSync(sourcePath))
        const contentFile = zip.files['content.xml']
        if (contentFile) {
          const xml = await contentFile.async('text')
          text = xml.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
        }
      }
      // ── Legacy .doc format ──
      else if (ext === 'doc') {
        // .doc is binary — try to extract text, but likely will get garbage
        const raw = readFileSync(sourcePath, 'binary')
        // Simple heuristic: extract printable ASCII sequences
        const matches = raw.match(/[\x20-\x7E]{4,}/g)
        text = (matches || []).join(' ').trim()
      }

      if (!text) {
        return {
          error: `Could not extract content from ${ext.toUpperCase()} file. Try saving as a PDF or DOCX format instead.`,
          name: pdfName,
        }
      }

      // ── Render extracted text as PDF (same approach as Case 3) ──
      const { PDFDocument, StandardFonts } = await import('pdf-lib')
      const doc = await PDFDocument.create()
      const font = await doc.embedFont(StandardFonts.Courier)
      const fontSize = 10
      const lineHeight = fontSize * 1.4
      const margin = 40
      const pageWidth = 612
      const pageHeight = 792
      const maxWidth = pageWidth - margin * 2
      const maxLinesPerPage = Math.floor((pageHeight - margin * 2) / lineHeight)

      // Sanitize for pdf-lib's WinAnsi fonts (strip newlines, tabs, non-encodable Unicode)
      const cleaned = sanitizeForPdfText(text)

      const words = cleaned.split(/(\s+)/)
      let lines: string[] = []
      let currentLine = ''

      for (const word of words) {
        const testLine = currentLine ? currentLine + word : word
        const textWidth = font.widthOfTextAtSize(testLine, fontSize)
        if (textWidth > maxWidth && currentLine) {
          lines.push(currentLine)
          currentLine = word.trim() ? word : ''
        } else {
          currentLine = testLine
        }
      }
      if (currentLine.trim()) lines.push(currentLine)

      // Draw each line individually to avoid WinAnsi newline encoding errors
      for (let i = 0; i < lines.length; i += maxLinesPerPage) {
        const pageLines = lines.slice(i, i + maxLinesPerPage)
        const page = doc.addPage([pageWidth, pageHeight])
        for (let j = 0; j < pageLines.length; j++) {
          // Strip any remaining newlines before drawing (WinAnsi can't encode 0x0a)
          const clean = pageLines[j].replace(/[\r\n]/g, ' ')
          page.drawText(clean, {
            x: margin,
            y: pageHeight - margin - lineHeight - j * lineHeight,
            size: fontSize,
            font,
            maxWidth,
          })
        }
      }

      if (doc.getPageCount() === 0) {
        doc.addPage()
      }

      const pdfBytes = await doc.save()
      writeFileSync(pdfPath, Buffer.from(pdfBytes))
      const stats = statSync(pdfPath)

      return {
        name: pdfName,
        size: stats.size,
        originalName: origName,
        sourceFormat: ext,
      }
    }

    return { error: `Unsupported format: .${ext}` }
  } catch (err: any) {
    const code = err?.code || 'UNKNOWN'
    const msg = err?.message || 'Conversion failed'
    return { error: `[${code}] ${msg}` }
  }
})
