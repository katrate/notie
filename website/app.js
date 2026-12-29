// ── Navbar Theme & Dark/Light Toggle ──────────────────────────────────────
const themeToggleBtn = document.getElementById('themeToggleBtn');
const themeToggleIcon = document.getElementById('themeToggleIcon');
const themeToggleLabel = document.getElementById('themeToggleLabel');
const navbarThemeSelect = document.getElementById('navbarThemeSelect');

const THEME_CONFIGS = {
  Default: {
    font: "'Space Grotesk', sans-serif",
    light: { paper: '#fafaf7', surface: '#ffffff', alt: '#f3f4ef', ink: '#0b0d12', muted: '#4b5565', cobalt: '#1464ff', onCobalt: '#ffffff', lime: '#d8ff3e', sky: '#93e4ff', coral: '#ff5a36', lavender: '#d6c8ff' },
    dark: { paper: '#090b12', surface: '#131724', alt: '#1c2236', ink: '#f8faff', muted: '#a6b1cc', cobalt: '#2563eb', onCobalt: '#ffffff', lime: '#65a30d', sky: '#0284c7', coral: '#ea580c', lavender: '#7c3aed' },
  },
  Sumi: {
    font: "'Tenor Sans', sans-serif",
    light: { paper: '#f7f5f0', surface: '#fcfaf4', alt: '#f0eee8', ink: '#1a1a1a', muted: '#6a6a6a', cobalt: '#1a1a1a', onCobalt: '#ffffff', lime: '#e4e2dc', sky: '#ece8e2', coral: '#1a1a1a', lavender: '#dcdad4' },
    dark: { paper: '#000000', surface: '#0a0a0a', alt: '#161616', ink: '#ffffff', muted: '#a0a0a0', cobalt: '#ffffff', onCobalt: '#000000', lime: '#1e1e1e', sky: '#161616', coral: '#ffffff', lavender: '#1a1a1a' },
  },
  Akai: {
    font: "'Zen Dots', 'Zen Kaku Gothic New', sans-serif",
    light: { paper: '#f8f4ec', surface: '#fffdf8', alt: '#efe7d8', ink: '#14171f', muted: '#5a5d66', cobalt: '#ff1919', onCobalt: '#ffffff', lime: '#ffe1e1', sky: '#ebe5ce', coral: '#ff1919', lavender: '#f4d9d9' },
    dark: { paper: '#08080a', surface: '#111216', alt: '#1a1c22', ink: '#f5f5f7', muted: '#9ea3b0', cobalt: '#ff2b2b', onCobalt: '#ffffff', lime: '#3a1111', sky: '#241818', coral: '#ff2b2b', lavender: '#2c1616' },
  },
  Zoku: {
    font: "'Chakra Petch', sans-serif",
    light: { paper: '#f4f7ea', surface: '#fcfff5', alt: '#e6edd4', ink: '#141710', muted: '#4f5742', cobalt: '#1c1f14', onCobalt: '#cdfb52', lime: '#cdfb52', sky: '#e2f5a6', coral: '#1c1f14', lavender: '#d9ec9c' },
    dark: { paper: '#060705', surface: '#10120d', alt: '#1a1d14', ink: '#fffff7', muted: '#a3aa92', cobalt: '#cdfb52', onCobalt: '#060705', lime: '#242b12', sky: '#1c2112', coral: '#cdfb52', lavender: '#232914' },
  },
  'Atelier Noir': {
    font: "'Instrument Serif', serif",
    light: { paper: '#f7f4ed', surface: '#fffdf8', alt: '#ece6d9', ink: '#1b1812', muted: '#69604f', cobalt: '#bc994e', onCobalt: '#000000', lime: '#f2e3bd', sky: '#d8ecee', coral: '#005368', lavender: '#e8dcc2' },
    dark: { paper: '#060707', surface: '#111212', alt: '#1a1c1c', ink: '#ffffff', muted: '#a8a296', cobalt: '#bc994e', onCobalt: '#000000', lime: '#2d2514', sky: '#0c272e', coral: '#bc994e', lavender: '#232018' },
  },
  Viola: {
    font: "'DM Sans', sans-serif",
    light: { paper: '#f5f4fb', surface: '#ffffff', alt: '#e8e6f7', ink: '#121024', muted: '#57527a', cobalt: '#381fd1', onCobalt: '#ffffff', lime: '#dcd6ff', sky: '#d2e2ff', coral: '#381fd1', lavender: '#e2dcff' },
    dark: { paper: '#07060f', surface: '#100e1f', alt: '#191630', ink: '#f6f6eb', muted: '#9f9bc2', cobalt: '#6d5dfc', onCobalt: '#ffffff', lime: '#241e52', sky: '#10284b', coral: '#6d5dfc', lavender: '#221c47' },
  },
  'Copper Vine': {
    font: "'Fraunces', serif",
    light: { paper: '#f3e7d9', surface: '#fbf4eb', alt: '#e7d5bf', ink: '#422c16', muted: '#755638', cobalt: '#b86f38', onCobalt: '#ffffff', lime: '#f1cfb0', sky: '#d8deb7', coral: '#b86f38', lavender: '#ead2ba' },
    dark: { paper: '#120d08', surface: '#1b140d', alt: '#261c13', ink: '#f5e8d8', muted: '#b59a7d', cobalt: '#e3a36e', onCobalt: '#120d08', lime: '#362414', sky: '#2a2e1d', coral: '#e3a36e', lavender: '#312217' },
  },
  'Eighth Garden': {
    font: "'Inter', sans-serif",
    light: { paper: '#f5f3ef', surface: '#ffffff', alt: '#e9e5de', ink: '#1e1f1f', muted: '#65635e', cobalt: '#1e1f1f', onCobalt: '#ffffff', lime: '#dbd6d0', sky: '#e6e1da', coral: '#1e1f1f', lavender: '#e2ddd6' },
    dark: { paper: '#080808', surface: '#121313', alt: '#1e1f1f', ink: '#ffffff', muted: '#a5a29d', cobalt: '#dbd6d0', onCobalt: '#080808', lime: '#272624', sky: '#1e1f1f', coral: '#dbd6d0', lavender: '#242321' },
  },
  Obscura: {
    font: "'Space Grotesk', sans-serif",
    light: { paper: '#f4f4f4', surface: '#ffffff', alt: '#e7e7e7', ink: '#0a0a0a', muted: '#5a5a5a', cobalt: '#0a0a0a', onCobalt: '#ffffff', lime: '#e0e0e0', sky: '#d6d6d6', coral: '#0a0a0a', lavender: '#e5e5e5' },
    dark: { paper: '#000000', surface: '#0b0b0b', alt: '#161616', ink: '#ffffff', muted: '#999999', cobalt: '#ffffff', onCobalt: '#000000', lime: '#1f1f1f', sky: '#191919', coral: '#ffffff', lavender: '#1d1d1d' },
  },
};

const THEME_SLUGS = {
  Default: 'sumi',
  Sumi: 'sumi',
  Akai: 'akai',
  Zoku: 'zoku',
  'Atelier Noir': 'atelier-noir',
  Viola: 'viola',
  'Copper Vine': 'copper-vine',
  'Eighth Garden': 'eighth-garden',
  Obscura: 'obscura',
};

const PAGE_KEYS = [
  'main-workspace',
  'text-editor-page',
  'board-page',
  'table-page',
  'chart-page',
  'checklist-page',
  'folder-page',
  'canvas-page',
  'gallery-page',
  'audio-page',
  'video-page',
  'file-page',
  'mode-graph',
];

function getThemeScreenshotUrl(themeName, mode, pageKey = 'main-workspace') {
  const slug = THEME_SLUGS[themeName] || 'sumi';
  const m = mode === 'dark' ? 'dark' : 'light';
  return `assets/screenshots/themes/${slug}-${m}/${pageKey}.png`;
}

function updateThemedScreenshots(themeName, mode) {
  const editorShot = getThemeScreenshotUrl(themeName, mode, 'text-editor-page');
  const bothShot = getThemeScreenshotUrl(themeName, mode, 'main-workspace');
  const graphShot = getThemeScreenshotUrl(themeName, mode, 'mode-graph');
  const folderShot = getThemeScreenshotUrl(themeName, mode, 'folder-page');

  const modePills = document.querySelectorAll('.mode-pill');
  let activeModeShot = bothShot;
  modePills.forEach((pill) => {
    const label = pill.textContent?.trim();
    if (label === 'Editor') pill.setAttribute('data-mode-shot', editorShot);
    if (label === 'Both') pill.setAttribute('data-mode-shot', bothShot);
    if (label === 'Graph') pill.setAttribute('data-mode-shot', graphShot);
    if (pill.classList.contains('active')) {
      activeModeShot = pill.getAttribute('data-mode-shot') || bothShot;
    }
  });

  const stepShots = [editorShot, activeModeShot, folderShot];
  const stepCardsEl = document.querySelectorAll('.story-steps .step-card');
  const storyImgEl = document.getElementById('storyPreviewImg');
  stepCardsEl.forEach((card, i) => {
    if (stepShots[i]) {
      card.setAttribute('data-shot', stepShots[i]);
      if (storyImgEl && card.classList.contains('active')) {
        storyImgEl.src = stepShots[i];
      }
    }
  });

  if (Array.isArray(window.__NOTIE_SCREENSHOTS)) {
    window.__NOTIE_SCREENSHOTS.forEach((slide) => {
      if (slide.key) {
        slide.src = getThemeScreenshotUrl(themeName, mode, slide.key);
      }
    });
    if (galleryGrid) {
      filteredShots.forEach((slide, idx) => {
        const imgEl = galleryGrid.querySelector(`.shot-card[data-idx="${idx}"] img`);
        if (imgEl) imgEl.src = slide.src;
      });
    }
    const lbImg = document.getElementById('lightboxImg');
    if (lightbox?.classList.contains('open') && lbImg && filteredShots[currentLightboxIdx]) {
      lbImg.src = filteredShots[currentLightboxIdx].src;
    }
  }
}

// Ghost-load all 192 theme page screenshots in the background for instant switching
function ghostPreloadThemeScreenshots(priorityTheme, priorityMode) {
  const urls = [];
  const slugs = Array.from(new Set(Object.values(THEME_SLUGS)));
  const pSlug = THEME_SLUGS[priorityTheme] || 'sumi';
  const pMode = priorityMode === 'dark' ? 'dark' : 'light';

  for (const key of PAGE_KEYS) {
    urls.push(`assets/screenshots/themes/${pSlug}-${pMode}/${key}.png`);
  }
  for (const slug of slugs) {
    for (const m of ['light', 'dark']) {
      if (slug === pSlug && m === pMode) continue;
      for (const key of PAGE_KEYS) {
        urls.push(`assets/screenshots/themes/${slug}-${m}/${key}.png`);
      }
    }
  }

  let idx = 0;
  const loadNext = () => {
    if (idx >= urls.length) return;
    const img = new Image();
    img.decoding = 'async';
    img.src = urls[idx++];
    if ('requestIdleCallback' in window) {
      window.requestIdleCallback(loadNext, { timeout: 250 });
    } else {
      setTimeout(loadNext, 45);
    }
  };
  loadNext();
}

function applySiteTheme(mode, themeName) {
  const stored = localStorage.getItem('notie-site-palette');
  const candidate = themeName || (navbarThemeSelect ? navbarThemeSelect.value : '') || stored || 'Default';
  const activeTheme = THEME_CONFIGS[candidate] ? candidate : 'Default';
  const entry = THEME_CONFIGS[activeTheme];
  const pal = mode === 'dark' ? entry.dark : entry.light;
  const isDark = mode === 'dark';

  document.documentElement.setAttribute('data-theme', mode);
  const root = document.documentElement.style;
  root.setProperty('--site-font', entry.font);
  root.setProperty('--paper', pal.paper);
  root.setProperty('--surface', pal.surface);
  root.setProperty('--surface-alt', pal.alt);
  root.setProperty('--ink', pal.ink);
  root.setProperty('--muted', pal.muted);
  root.setProperty('--cobalt', pal.cobalt);
  root.setProperty('--on-cobalt', pal.onCobalt);
  root.setProperty('--lime', pal.lime);
  root.setProperty('--sky', pal.sky);
  root.setProperty('--coral', pal.coral);
  root.setProperty('--lavender', pal.lavender);

  if (themeToggleIcon) themeToggleIcon.textContent = isDark ? 'light_mode' : 'dark_mode';
  if (themeToggleLabel) themeToggleLabel.textContent = isDark ? 'Light' : 'Dark';
  if (navbarThemeSelect) navbarThemeSelect.value = activeTheme;

  document.querySelectorAll('#bentoSwatches .swatch[data-theme-pick]').forEach((btn) => {
    btn.classList.toggle('active', btn.getAttribute('data-theme-pick') === activeTheme);
  });

  updateThemedScreenshots(activeTheme, mode);

  localStorage.setItem('notie-site-theme', mode);
  localStorage.setItem('notie-site-palette', activeTheme);
}

const savedSiteTheme = 'light';
const savedPalette = 'Default';
localStorage.removeItem('notie-site-theme');
localStorage.removeItem('notie-site-palette');
applySiteTheme(savedSiteTheme, savedPalette);
window.addEventListener('load', () => ghostPreloadThemeScreenshots(savedPalette, savedSiteTheme));

themeToggleBtn?.addEventListener('click', () => {
  const current = document.documentElement.getAttribute('data-theme') || 'light';
  const activeTheme = navbarThemeSelect?.value || localStorage.getItem('notie-site-palette') || 'Default';
  applySiteTheme(current === 'dark' ? 'light' : 'dark', activeTheme);
});

navbarThemeSelect?.addEventListener('change', (e) => {
  const current = document.documentElement.getAttribute('data-theme') || 'light';
  applySiteTheme(current, e.target.value);
  navbarThemeSelect.blur();
});

navbarThemeSelect?.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'ArrowUp' || e.key === 'ArrowDown') {
    e.preventDefault();
    navbarThemeSelect.blur();
  }
});

// ── Scroll Progress & Surfing Parallax ────────────────────────────────────
const scrollProgress = document.getElementById('scrollProgress');
const runwayEl = document.querySelector('.runway');

function onScroll() {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  const pct = max > 0 ? window.scrollY / max : 0;
  if (scrollProgress) {
    scrollProgress.style.transform = `scaleX(${Math.min(1, Math.max(0, pct))})`;
  }
  if (runwayEl) {
    const tilt = -0.6 + pct * 1.2;
    runwayEl.style.transform = `rotate(${tilt.toFixed(2)}deg) scale(1.01)`;
  }
}

window.addEventListener('scroll', () => requestAnimationFrame(onScroll), { passive: true });
onScroll();

// ── Runway Marquee ────────────────────────────────────────────────────────
const RUNWAY_ITEMS = [
  { icon: 'edit_note', label: 'Rich Text Editor' },
  { icon: 'table_chart', label: 'Typed Tables' },
  { icon: 'view_kanban', label: 'Kanban Boards' },
  { icon: 'bar_chart', label: '5 Chart Types' },
  { icon: 'draw', label: 'Infinite Canvas' },
  { icon: 'grain', label: 'Node Graph' },
  { icon: 'photo_library', label: 'Image Galleries' },
  { icon: 'checklist', label: 'Checklists' },
  { icon: 'dashboard_customize', label: 'Live Dashboards' },
  { icon: 'folder', label: 'Nested Folders' },
  { icon: 'mic', label: 'Audio Notes' },
  { icon: 'videocam', label: 'Video Notes' },
  { icon: 'picture_as_pdf', label: 'OCR PDF Viewer' },
  { icon: 'timeline', label: 'Timelines' },
];

const runwayTrack = document.getElementById('runwayTrack');
if (runwayTrack) {
  const pillsHtml = RUNWAY_ITEMS.map(
    (item) => `<span class="runway-pill"><span class="material-symbols-rounded">${item.icon}</span>${item.label}</span>`
  ).join('');
  runwayTrack.innerHTML = pillsHtml + pillsHtml;
}

// ── Hero Kinetic Word Cycle ───────────────────────────────────────────────
const cycleEl = document.getElementById('heroCycleWord');
const HERO_WORDS = ['Truly yours.', 'Offline-first.', 'Zero lock-in.'];
let wordIdx = 0;

if (cycleEl) {
  setInterval(() => {
    cycleEl.classList.add('swap-out');
    setTimeout(() => {
      wordIdx = (wordIdx + 1) % HERO_WORDS.length;
      cycleEl.textContent = HERO_WORDS[wordIdx];
      cycleEl.classList.remove('swap-out');
    }, 240);
  }, 2800);
}

// ── Interactive Logo + Asymmetric 3D Floating Page Icons ──────────────────
const heroStage = document.getElementById('heroStage');
const heroCard = document.getElementById('heroTiltCard');
const orbitIconsEl = document.getElementById('orbitIcons');
const orbitLinesEl = document.getElementById('orbitLines');
const logoCore = document.getElementById('logoCore');

// Organic asymmetric layout with varied depths (z), rotations, scales, and neo-brutalist fills
const ORBIT_PAGES = [
  { icon: 'edit_note', label: 'Text', tx: -195, ty: -130, tz: 44, rot: -6, sc: 1.06, depth: 24 },
  { icon: 'table_chart', label: 'Table', tx: -55, ty: -182, tz: 18, rot: 4, sc: 0.96, depth: 12 },
  { icon: 'view_kanban', label: 'Board', tx: 95, ty: -168, tz: 48, rot: 5, sc: 1.08, depth: 28 },
  { icon: 'bar_chart', label: 'Chart', tx: 215, ty: -84, tz: 24, rot: -4, sc: 1.0, depth: 16 },
  { icon: 'draw', label: 'Canvas', tx: 218, ty: 24, tz: 52, rot: 6, sc: 1.06, depth: 30 },
  { icon: 'grain', label: 'Graph', tx: 162, ty: 128, tz: 28, rot: -5, sc: 1.04, depth: 18 },
  { icon: 'photo_library', label: 'Gallery', tx: 36, ty: 180, tz: 18, rot: 4, sc: 0.95, depth: 12 },
  { icon: 'checklist', label: 'Checklist', tx: -115, ty: 166, tz: 44, rot: -5, sc: 1.04, depth: 25 },
  { icon: 'folder', label: 'Folder', tx: -215, ty: 68, tz: 14, rot: -3, sc: 0.94, depth: 10 },
  { icon: 'mic', label: 'Audio', tx: -218, ty: -32, tz: 20, rot: 3, sc: 0.95, depth: 14 },
  { icon: 'videocam', label: 'Video', tx: -112, ty: -72, tz: 10, rot: -4, sc: 0.88, depth: 8 },
  { icon: 'folder_zip', label: 'Files', tx: 112, ty: -62, tz: 12, rot: 3, sc: 0.88, depth: 9 },
  { icon: 'picture_as_pdf', label: 'PDF OCR', tx: 102, ty: 56, tz: 16, rot: -3, sc: 0.9, depth: 11 },
  { icon: 'timeline', label: 'Timeline', tx: -98, ty: 78, tz: 22, rot: 4, sc: 0.92, depth: 13 },
];

const orbitNodes = [];

if (orbitIconsEl && orbitLinesEl) {
  const cx = 260;
  const cy = 230;
  ORBIT_PAGES.forEach((p, idx) => {
    const bx = p.tx * 1.24;
    const by = p.ty * 1.22;

    const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    line.setAttribute('x1', String(cx));
    line.setAttribute('y1', String(cy));
    line.setAttribute('x2', String(cx + p.tx));
    line.setAttribute('y2', String(cy + p.ty));
    orbitLinesEl.appendChild(line);

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'orbit-node';
    btn.style.setProperty('--node-bg', p.bg);
    btn.style.setProperty('--tx', `${p.tx}px`);
    btn.style.setProperty('--ty', `${p.ty}px`);
    btn.style.setProperty('--tz', `${p.tz}px`);
    btn.style.setProperty('--rot', `${p.rot}deg`);
    btn.style.setProperty('--sc', String(p.sc));
    btn.style.setProperty('--bx', `${bx.toFixed(1)}px`);
    btn.style.setProperty('--by', `${by.toFixed(1)}px`);
    btn.style.setProperty('--delay', `${(-idx * 0.55).toFixed(2)}s`);
    btn.innerHTML = `<span class="material-symbols-rounded">${p.icon}</span><span>${p.label}</span>`;

    btn.addEventListener('mouseenter', () => line.classList.add('active'));
    btn.addEventListener('mouseleave', () => line.classList.remove('active'));
    btn.addEventListener('click', () => {
      document.getElementById('pages')?.scrollIntoView({ behavior: 'smooth' });
      const allBtn = document.querySelector('.filter-btn[data-filter="all"]');
      if (allBtn && !allBtn.classList.contains('active')) allBtn.click();
      const matchIdx = SCREENSHOTS.findIndex((s) =>
        s.title.toLowerCase().includes(p.label.toLowerCase()) ||
        s.desc.toLowerCase().includes(p.label.toLowerCase())
      );
      if (matchIdx >= 0) goToSlide(matchIdx);
    });

    orbitIconsEl.appendChild(btn);
    orbitNodes.push({ el: btn, depth: p.depth });
  });
}

if (logoCore && heroCard) {
  logoCore.addEventListener('click', () => {
    heroCard.classList.toggle('burst');
    logoCore.classList.remove('rippling');
    void logoCore.offsetWidth;
    logoCore.classList.add('rippling');
    setTimeout(() => heroCard.classList.remove('burst'), 900);
  });
}

if (heroStage && heroCard) {
  heroStage.addEventListener('mousemove', (e) => {
    const rect = heroStage.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    heroCard.style.transform = `rotateY(${x * 11}deg) rotateX(${-y * 9}deg)`;
    orbitNodes.forEach(({ el, depth }) => {
      el.style.setProperty('--px', `${(x * depth).toFixed(1)}px`);
      el.style.setProperty('--py', `${(y * depth).toFixed(1)}px`);
    });
  });
  heroStage.addEventListener('mouseleave', () => {
    heroCard.style.transform = 'rotateY(0deg) rotateX(0deg)';
    orbitNodes.forEach(({ el }) => {
      el.style.setProperty('--px', '0px');
      el.style.setProperty('--py', '0px');
    });
  });
}

// ── Story Step Switcher ───────────────────────────────────────────────────
const storyImg = document.getElementById('storyPreviewImg');
const storyCaption = document.getElementById('storyCaption');
const stepCards = document.querySelectorAll('.step-card');

function syncStoryCaption(card) {
  if (!storyCaption || !card) return;
  const num = card.querySelector('.step-num')?.textContent?.trim() || '';
  const title = card.querySelector('h3')?.textContent?.trim() || '';
  storyCaption.textContent = num && title ? `${num} · ${title}` : title;
}

stepCards.forEach((card) => {
  card.addEventListener('click', () => {
    stepCards.forEach((c) => c.classList.remove('active'));
    card.classList.add('active');
    syncStoryCaption(card);
    const shot = card.getAttribute('data-shot');
    if (storyImg && shot) {
      storyImg.style.opacity = '0.35';
      storyImg.style.transform = 'scale(0.98)';
      setTimeout(() => {
        storyImg.src = shot;
        storyImg.style.opacity = '1';
        storyImg.style.transform = 'scale(1)';
      }, 160);
    }
  });
});

document.querySelectorAll('.mode-pill').forEach((pill) => {
  pill.addEventListener('click', (e) => {
    e.stopPropagation();
    document.querySelectorAll('.mode-pill').forEach((p) => p.classList.remove('active'));
    pill.classList.add('active');
    const shot = pill.getAttribute('data-mode-shot');
    const parentCard = pill.closest('.step-card');
    if (parentCard && shot) {
      parentCard.setAttribute('data-shot', shot);
      stepCards.forEach((c) => c.classList.remove('active'));
      parentCard.classList.add('active');
      if (storyImg) {
        syncStoryCaption(parentCard);
        storyImg.style.opacity = '0.35';
        storyImg.style.transform = 'scale(0.98)';
        setTimeout(() => {
          storyImg.src = shot;
          storyImg.style.opacity = '1';
          storyImg.style.transform = 'scale(1)';
        }, 140);
      }
    }
  });
});

// ── Fresh Screenshots Gallery + Surfing Card Tilt ─────────────────────────
const SCREENSHOTS = [
  {
    key: 'text-editor-page',
    src: 'assets/screenshots/text-editor-page.png',
    title: 'Rich Text Editor',
    tag: 'Writing',
    category: 'writing',
    wide: false,
    desc: 'Responsive 3-dot overflow toolbar, headings, callouts, checklists, code blocks, and 50+ fonts.',
  },
  {
    key: 'board-page',
    src: 'assets/screenshots/board-page.png',
    title: 'Kanban Board',
    tag: 'Planning',
    category: 'writing',
    desc: 'Drag-and-drop columns and cards for visual sprint and project workflows.',
  },
  {
    key: 'table-page',
    src: 'assets/screenshots/table-page.png',
    title: 'Typed Tables',
    tag: 'Data',
    category: 'data',
    desc: 'Spreadsheet-like grids with typed columns and inline attachment cells.',
  },
  {
    key: 'chart-page',
    src: 'assets/screenshots/chart-page.png',
    title: 'Data Charts',
    tag: 'Data',
    category: 'data',
    desc: 'Visualize data with bar, line, pie, area, and radar charts.',
  },
  {
    key: 'canvas-page',
    src: 'assets/screenshots/canvas-page.png',
    title: 'Infinite Canvas',
    tag: 'Visuals',
    category: 'data',
    wide: false,
    desc: 'Free-form whiteboard canvas for diagrams, sketches, and spatial thinking.',
  },
  {
    key: 'main-workspace',
    src: 'assets/screenshots/main-workspace.png',
    title: 'Editor + Live Graph',
    tag: 'Overview',
    category: 'writing',
    desc: 'Side-by-side split view pairing rich text editing with your project node graph.',
  },
  {
    key: 'checklist-page',
    src: 'assets/screenshots/checklist-page.png',
    title: 'Checklists',
    tag: 'Planning',
    category: 'writing',
    desc: 'Track to-dos and milestones with instant progress indicators.',
  },
  {
    key: 'gallery-page',
    src: 'assets/screenshots/gallery-page.png',
    title: 'Image Gallery',
    tag: 'Media',
    category: 'media',
    desc: 'Organize visual collections with local attachments stored per page.',
  },
  {
    key: 'folder-page',
    src: 'assets/screenshots/folder-page.png',
    title: 'Nested Folders',
    tag: 'Organization',
    category: 'writing',
    desc: 'Group child pages arbitrarily deep — synced 1:1 with folders on disk.',
  },
  {
    key: 'audio-page',
    src: 'assets/screenshots/audio-page.png',
    title: 'Audio Notes',
    tag: 'Media',
    category: 'media',
    desc: 'Record, play back, and manage voice notes directly inside your workspace.',
  },
  {
    key: 'video-page',
    src: 'assets/screenshots/video-page.png',
    title: 'Video Notes',
    tag: 'Media',
    category: 'media',
    desc: 'Capture and organize video clips right alongside your project notes.',
  },
  {
    key: 'file-page',
    src: 'assets/screenshots/file-page.png',
    title: 'Files & OCR PDF',
    tag: 'Files',
    category: 'media',
    desc: 'Manage attachments, search scanned PDFs with OCR, and convert Office docs.',
  },
];

const galleryGrid = document.getElementById('galleryGrid');
const cascadeDots = document.getElementById('cascadeDots');
const cascadeCounter = document.getElementById('cascadeCounter');
const cascadeStage = document.getElementById('cascadeStage');
const filterBtns = document.querySelectorAll('.filter-btn');
let filteredShots = [...SCREENSHOTS];
let activeSlide = 0;

function updateCascade() {
  if (!galleryGrid) return;
  const cards = Array.from(galleryGrid.querySelectorAll('.shot-card'));
  const total = cards.length;
  if (total === 0) return;

  cards.forEach((card, idx) => {
    let offset = idx - activeSlide;
    if (offset > total / 2) offset -= total;
    if (offset < -total / 2) offset += total;

    const abs = Math.abs(offset);
    card.classList.toggle('is-center', offset === 0);

    if (abs > 3) {
      card.style.opacity = '0';
      card.style.pointerEvents = 'none';
      card.style.zIndex = '0';
      card.style.transform = `translate3d(calc(-50% + ${offset * 120}px), -50%, -420px) scale(0.65)`;
      return;
    }

    const xShift = offset * 210;
    const zShift = -abs * 130;
    const rotY = offset * -14;
    const scale = 1 - abs * 0.11;
    const opacity = offset === 0 ? 1 : Math.max(0.28, 1 - abs * 0.28);

    card.style.opacity = String(opacity);
    card.style.pointerEvents = 'auto';
    card.style.zIndex = String(20 - abs);
    card.style.transform = `translate3d(calc(-50% + ${xShift}px), -50%, ${zShift}px) rotateY(${rotY}deg) scale(${scale.toFixed(3)})`;
  });

  if (cascadeCounter) {
    const cur = String(activeSlide + 1).padStart(2, '0');
    const tot = String(total).padStart(2, '0');
    cascadeCounter.textContent = `${cur} / ${tot}`;
  }

  cascadeDots?.querySelectorAll('.cascade-dot').forEach((dot, idx) => {
    dot.classList.toggle('active', idx === activeSlide);
  });
}

function goToSlide(idx) {
  const total = filteredShots.length;
  if (total === 0) return;
  activeSlide = ((idx % total) + total) % total;
  updateCascade();
}

function renderGallery(filter = 'all') {
  filteredShots = filter === 'all' ? [...SCREENSHOTS] : SCREENSHOTS.filter((s) => s.category === filter);
  activeSlide = 0;
  if (!galleryGrid) return;

  galleryGrid.innerHTML = filteredShots
    .map(
      (s, idx) => `
      <article class="shot-card" data-idx="${idx}">
        <div class="shot-thumb">
          <img src="${s.src}" alt="${s.title}" loading="lazy" />
          <span class="shot-zoom"><span class="material-symbols-rounded" style="font-size:18px">open_in_full</span></span>
        </div>
        <div class="shot-meta">
          <span class="sticker">${s.tag}</span>
          <h3>${s.title}</h3>
          <p>${s.desc}</p>
        </div>
      </article>
    `
    )
    .join('');

  if (cascadeDots) {
    cascadeDots.innerHTML = filteredShots
      .map((s, idx) => `<button type="button" class="cascade-dot" data-dot="${idx}">${s.title}</button>`)
      .join('');
    cascadeDots.querySelectorAll('.cascade-dot').forEach((dot) => {
      dot.addEventListener('click', () => goToSlide(Number(dot.getAttribute('data-dot'))));
    });
  }

  galleryGrid.querySelectorAll('.shot-card').forEach((card) => {
    card.addEventListener('click', () => {
      const idx = Number(card.getAttribute('data-idx'));
      if (idx === activeSlide) {
        openLightbox(idx);
      } else {
        goToSlide(idx);
      }
    });
  });

  updateCascade();
}

document.getElementById('cascadePrev')?.addEventListener('click', () => goToSlide(activeSlide - 1));
document.getElementById('cascadeNext')?.addEventListener('click', () => goToSlide(activeSlide + 1));

// Drag / swipe support on the cascade stage
let dragStartX = null;
cascadeStage?.addEventListener('pointerdown', (e) => {
  dragStartX = e.clientX;
});
cascadeStage?.addEventListener('pointerup', (e) => {
  if (dragStartX === null) return;
  const dx = e.clientX - dragStartX;
  dragStartX = null;
  if (Math.abs(dx) > 45) {
    goToSlide(dx < 0 ? activeSlide + 1 : activeSlide - 1);
  }
});

filterBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    filterBtns.forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    renderGallery(btn.getAttribute('data-filter') || 'all');
  });
});

renderGallery('all');
window.__NOTIE_SCREENSHOTS = SCREENSHOTS;
updateThemedScreenshots(
  localStorage.getItem('notie-site-palette') || 'Default',
  localStorage.getItem('notie-site-theme') || 'light'
);

// ── Lightbox ──────────────────────────────────────────────────────────────
const lightbox = document.getElementById('lightbox');
const lightboxImg = document.getElementById('lightboxImg');
const lightboxTitle = document.getElementById('lightboxTitle');
const lightboxDesc = document.getElementById('lightboxDesc');
let currentLightboxIdx = 0;

function openLightbox(idx) {
  currentLightboxIdx = idx;
  const item = filteredShots[idx];
  if (!item || !lightbox) return;
  lightboxImg.src = item.src;
  lightboxImg.alt = item.title;
  lightboxTitle.textContent = item.title;
  lightboxDesc.textContent = item.desc;
  lightbox.classList.add('open');
}

function closeLightbox() {
  lightbox?.classList.remove('open');
}

document.getElementById('lightboxClose')?.addEventListener('click', closeLightbox);
document.getElementById('lightboxPrev')?.addEventListener('click', () => {
  openLightbox((currentLightboxIdx - 1 + filteredShots.length) % filteredShots.length);
});
document.getElementById('lightboxNext')?.addEventListener('click', () => {
  openLightbox((currentLightboxIdx + 1) % filteredShots.length);
});
lightbox?.addEventListener('click', (e) => {
  if (e.target === lightbox) closeLightbox();
});
document.addEventListener('keydown', (e) => {
  if (!lightbox?.classList.contains('open')) return;
  if (e.key === 'Escape') closeLightbox();
  if (e.key === 'ArrowLeft') openLightbox((currentLightboxIdx - 1 + filteredShots.length) % filteredShots.length);
  if (e.key === 'ArrowRight') openLightbox((currentLightboxIdx + 1) % filteredShots.length);
});

// ── Live GitHub Release & OS Auto-Detect Download ─────────────────────────
function detectVisitorOS() {
  const ua = (navigator.userAgent || '').toLowerCase();
  const plat = (navigator.platform || '').toLowerCase();
  if (ua.includes('win') || plat.includes('win')) return 'windows';
  if (ua.includes('mac') || plat.includes('mac')) return 'mac';
  if (ua.includes('linux') || plat.includes('linux')) return 'linux';
  return 'unknown';
}

function pickReleaseAsset(assets, os) {
  if (!Array.isArray(assets) || assets.length === 0) return null;
  const byExt = (exts) =>
    assets.find((a) => exts.some((ext) => a.name.toLowerCase().endsWith(ext)));
  if (os === 'windows') return byExt(['.exe', '.msi']);
  if (os === 'mac') return byExt(['.dmg', '.zip', '-mac.zip']);
  if (os === 'linux') return byExt(['.appimage', '.deb', '.tar.gz']);
  return null;
}

async function hydrateLatestRelease() {
  try {
    const res = await fetch('https://api.github.com/repos/katrate/notie/releases/latest', {
      headers: { Accept: 'application/vnd.github+json' },
    });
    if (!res.ok) return;
    const rel = await res.json();
    const tag = rel.tag_name || 'v1.0.2';
    const os = detectVisitorOS();
    const asset = pickReleaseAsset(rel.assets, os);
    const downloadUrl = asset?.browser_download_url || rel.html_url || 'https://github.com/katrate/notie/releases/latest';
    const osLabel = os === 'windows' ? 'Windows' : os === 'mac' ? 'macOS' : os === 'linux' ? 'Linux' : '';

    document.querySelectorAll('[data-release-version]').forEach((el) => {
      el.textContent = tag;
    });

    document.querySelectorAll('[data-download-btn]').forEach((btn) => {
      btn.setAttribute('href', downloadUrl);
      const labelEl = btn.querySelector('[data-download-label]');
      if (labelEl) {
        const kind = btn.getAttribute('data-download-btn');
        if (kind === 'compact') {
          labelEl.textContent = osLabel ? `Download (${osLabel})` : `Download ${tag}`;
        } else {
          labelEl.textContent = osLabel ? `Download for ${osLabel} · ${tag}` : `Download ${tag}`;
        }
      }
    });
  } catch {
    /* Fallback to static release links when offline */
  }
}

hydrateLatestRelease();

// ── Apple-style Splash Dismiss & Clean Top Scroll on Load ─────────────────
if ('scrollRestoration' in history) {
  history.scrollRestoration = 'manual';
}
if (window.location.hash) {
  history.replaceState(null, '', window.location.pathname + window.location.search);
}
window.scrollTo({ top: 0, left: 0, behavior: 'instant' });

// Smooth anchor navigation without leaving #hash in URL on refresh
document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
  anchor.addEventListener('click', (e) => {
    const id = anchor.getAttribute('href');
    if (!id || id === '#') return;
    const target = id === '#top' ? document.body : document.querySelector(id);
    if (target) {
      e.preventDefault();
      if (id === '#top') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        target.scrollIntoView({ behavior: 'smooth' });
      }
      history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  });
});

const appleSplash = document.getElementById('appleSplash');
function dismissSplash() {
  if (!appleSplash || appleSplash.classList.contains('done')) return;
  appleSplash.classList.add('done');
}
window.addEventListener('load', () => {
  window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  setTimeout(dismissSplash, 950);
});
setTimeout(dismissSplash, 1600);

// ── Staggered Scroll Reveal (with reliable scroll fallback) ───────────────
const revealTargets = Array.from(document.querySelectorAll('[data-reveal]'));

function revealInView() {
  const cutoff = window.innerHeight + 160;
  revealTargets.forEach((el) => {
    if (el.classList.contains('revealed')) return;
    const rect = el.getBoundingClientRect();
    if (rect.top <= cutoff) {
      el.classList.add('revealed');
    }
  });
}

const revealObs = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('revealed');
        revealObs.unobserve(entry.target);
      }
    });
  },
  { threshold: 0.01, rootMargin: '0px 0px 160px 0px' }
);

revealTargets.forEach((el) => revealObs.observe(el));
window.addEventListener('scroll', () => requestAnimationFrame(revealInView), { passive: true });
window.addEventListener('resize', () => requestAnimationFrame(revealInView), { passive: true });
revealInView();

// ── Scroll-Spy Active Nav Pill ────────────────────────────────────────────
const spyLinks = Array.from(document.querySelectorAll('.nav-links a[href^="#"]'));
const spySections = spyLinks
  .map((a) => ({ link: a, sec: document.querySelector(a.getAttribute('href')) }))
  .filter((x) => x.sec);

function updateScrollSpy() {
  const y = window.scrollY + 180;
  let current = null;
  for (const item of spySections) {
    if (item.sec.offsetTop <= y) current = item;
  }
  spyLinks.forEach((a) => a.classList.remove('active'));
  if (current) current.link.classList.add('active');
}
window.addEventListener('scroll', () => requestAnimationFrame(updateScrollSpy), { passive: true });
updateScrollSpy();

// ── Keyboard Arrow Navigation for Cascade (when lightbox closed) ──────────
document.addEventListener('keydown', (e) => {
  if (lightbox?.classList.contains('open')) return;
  if (e.key === 'ArrowLeft') goToSlide(activeSlide - 1);
  if (e.key === 'ArrowRight') goToSlide(activeSlide + 1);
});

// ── Power Tools Theme Swatches ────────────────────────────────────────────
document.querySelectorAll('#bentoSwatches .swatch[data-theme-pick]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const pick = btn.getAttribute('data-theme-pick');
    const current = document.documentElement.getAttribute('data-theme') || 'light';
    if (pick) applySiteTheme(current, pick);
  });
});


