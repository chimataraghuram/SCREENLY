import {
  DEFAULT_PREFERENCES,
  DEFAULT_RECORDING_PREFERENCES,
  type CaptureMode,
  type ColorFormat,
  type ExportFormat,
  type PdfPaperSize,
  type PreviewPayload,
  type RecordQuality,
  type RecordSource,
  type RecordingPreferences,
  type ThemeMode,
  type UserPreferences,
  type WheelSize,
} from '../shared/types';
import { formatFileSize } from '../converter/registry';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const saveStatusText = $('save-status-text');
const toastEl = $('toast');
let saveTimer: number | undefined;
let toastTimer: number | undefined;

function flashSaved(label = 'Saved ✓') {
  saveStatusText.textContent = label;
  window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => {
    saveStatusText.textContent = 'Auto-saved';
  }, 1400);
}

function showToast(msg: string) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toastEl.classList.remove('show'), 2400);
}

function applyTheme(theme: ThemeMode) {
  document.documentElement.dataset.theme = theme;
  const lightBtn = $('theme-light');
  const darkBtn = $('theme-dark');
  lightBtn.classList.toggle('active', theme === 'light');
  darkBtn.classList.toggle('active', theme === 'dark');
  lightBtn.setAttribute('aria-pressed', String(theme === 'light'));
  darkBtn.setAttribute('aria-pressed', String(theme === 'dark'));
}

async function savePref<K extends keyof UserPreferences>(key: K, value: UserPreferences[K]) {
  await chrome.storage.local.set({ [key]: value });
  flashSaved();
}

async function saveRecPref<K extends keyof RecordingPreferences>(
  key: K,
  value: RecordingPreferences[K]
) {
  const stored = await chrome.storage.local.get({ screenly_rec_prefs: DEFAULT_RECORDING_PREFERENCES });
  const next: RecordingPreferences = {
    ...DEFAULT_RECORDING_PREFERENCES,
    ...(stored.screenly_rec_prefs as Partial<RecordingPreferences>),
    [key]: value,
  };
  await chrome.storage.local.set({ screenly_rec_prefs: next });
  flashSaved();
}

function setupAccordion(triggerId: string, bodyId: string) {
  const trigger = $(triggerId);
  const body = $(bodyId);
  const toggle = () => {
    const expanded = trigger.getAttribute('aria-expanded') === 'true';
    trigger.setAttribute('aria-expanded', String(!expanded));
    body.classList.toggle('hidden', expanded);
  };
  trigger.addEventListener('click', (e) => {
    const target = e.target as HTMLElement;
    if (target.closest('button.pill-btn, a.pill-btn')) return;
    toggle();
  });
  trigger.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      toggle();
    }
  });
}

async function renderHistory() {
  const stored = await chrome.storage.local.get({ screenly_history: [] });
  const list = Array.isArray(stored.screenly_history)
    ? (stored.screenly_history as PreviewPayload[])
    : [];

  const totalBytes = list.reduce((sum, item) => sum + (item.dataUrl?.length ?? 0) * 0.75, 0);
  $('history-count-badge').textContent = `${list.length} ${list.length === 1 ? 'item' : 'items'}`;
  $('history-storage-info').textContent = formatFileSize(Math.round(totalBytes));
  $('stat-storage').textContent = `${list.length} stored (${formatFileSize(Math.round(totalBytes))})`;

  const grid = $('history-grid');
  grid.innerHTML = '';

  if (list.length === 0) {
    grid.innerHTML = `<div class="empty-state">No captures saved yet. Take a screenshot with Screenly to see it here.</div>`;
    return;
  }

  for (const item of list) {
    const card = document.createElement('div');
    card.className = 'h-card';
    const dateStr = item.createdAt ? new Date(item.createdAt).toLocaleString() : 'Saved locally';
    card.innerHTML = `
      <img src="${item.dataUrl}" alt="" />
      <div class="h-meta">
        <strong title="${item.sourceTitle || item.mode}">${item.sourceTitle || item.mode}</strong>
        <small>${item.mode.toUpperCase()} · ${item.width}×${item.height} · ${dateStr}</small>
      </div>
      <div class="h-actions">
        <button data-act="open" type="button">Open</button>
        <button data-act="dl" type="button">Save</button>
        <button data-act="del" type="button">Delete</button>
      </div>
    `;

    card.querySelector('[data-act="open"]')?.addEventListener('click', async () => {
      await chrome.storage.session.set({ [`preview:${item.id}`]: item });
      await chrome.tabs.create({
        url: chrome.runtime.getURL(`src/preview/preview.html?id=${encodeURIComponent(item.id)}`),
      });
    });

    card.querySelector('[data-act="dl"]')?.addEventListener('click', async () => {
      await chrome.downloads.download({
        url: item.dataUrl,
        filename: `screenly-${item.mode}-${item.id.slice(0, 6)}.png`,
        saveAs: false,
      });
      showToast('Download started');
    });

    card.querySelector('[data-act="del"]')?.addEventListener('click', async () => {
      const updated = list.filter((x) => x.id !== item.id);
      await chrome.storage.local.set({ screenly_history: updated });
      showToast('Deleted from history');
      renderHistory();
    });

    grid.appendChild(card);
  }
}

async function init() {
  // Show real manifest version
  const manifest = chrome.runtime.getManifest();
  $('version-label').textContent = `v${manifest.version}`;
  $('stat-runtime').textContent = `Manifest V${manifest.manifest_version} · v${manifest.version}`;

  // Load and safely merge preferences (never deletes existing user keys)
  const raw = await chrome.storage.local.get({
    ...DEFAULT_PREFERENCES,
    screenly_rec_prefs: DEFAULT_RECORDING_PREFERENCES,
    screenly_notif_read: false,
  });

  const prefs: UserPreferences = {
    ...DEFAULT_PREFERENCES,
    ...(raw as Partial<UserPreferences>),
  };

  const recPrefs: RecordingPreferences = {
    ...DEFAULT_RECORDING_PREFERENCES,
    ...(raw.screenly_rec_prefs as Partial<RecordingPreferences>),
  };

  // Theme
  applyTheme(prefs.theme);
  $('theme-light').addEventListener('click', () => {
    applyTheme('light');
    savePref('theme', 'light');
  });
  $('theme-dark').addEventListener('click', () => {
    applyTheme('dark');
    savePref('theme', 'dark');
  });

  // Notifications & What's New
  const bellDot = $('bell-dot');
  bellDot.classList.toggle('hidden', Boolean(raw.screenly_notif_read));

  $('bell-btn').addEventListener('click', async (e) => {
    e.stopPropagation();
    const pop = $('notif-popover');
    const isHidden = pop.classList.toggle('hidden');
    $('bell-btn').setAttribute('aria-expanded', String(!isHidden));
    if (!isHidden) {
      bellDot.classList.add('hidden');
      await chrome.storage.local.set({ screenly_notif_read: true });
    }
  });
  $('notif-close').addEventListener('click', () => {
    $('notif-popover').classList.add('hidden');
    $('bell-btn').setAttribute('aria-expanded', 'false');
  });
  document.addEventListener('click', (e) => {
    const pop = $('notif-popover');
    if (!pop.contains(e.target as Node) && !(e.target as HTMLElement).closest('#bell-btn')) {
      pop.classList.add('hidden');
    }
  });

  const wnModal = $('whats-new-modal');
  $('whats-new-btn').addEventListener('click', () => wnModal.classList.remove('hidden'));
  $('wn-close').addEventListener('click', () => wnModal.classList.add('hidden'));
  wnModal.addEventListener('click', (e) => {
    if (e.target === wnModal) wnModal.classList.add('hidden');
  });

  // Accordions
  setupAccordion('status-toggle', 'status-body');
  setupAccordion('history-toggle', 'history-body');
  setupAccordion('techboy-toggle', 'techboy-body');

  $('history-view-all').addEventListener('click', async () => {
    await chrome.runtime.sendMessage({ type: 'OPEN_HISTORY' });
  });

  // Screenshot card
  const captureModeSel = $<HTMLSelectElement>('default-capture-mode');
  captureModeSel.value = prefs.defaultCaptureMode;
  captureModeSel.addEventListener('change', () => savePref('defaultCaptureMode', captureModeSel.value as CaptureMode));

  const fmtButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-fmt]'));
  const syncFmt = (fmt: ExportFormat) => {
    for (const b of fmtButtons) b.classList.toggle('active', b.dataset.fmt === fmt);
  };
  syncFmt(prefs.defaultFormat);
  for (const b of fmtButtons) {
    b.addEventListener('click', () => {
      const fmt = b.dataset.fmt as ExportFormat;
      syncFmt(fmt);
      savePref('defaultFormat', fmt);
    });
  }

  const delaySel = $<HTMLSelectElement>('capture-delay');
  delaySel.value = String(prefs.captureDelay);
  delaySel.addEventListener('change', () => savePref('captureDelay', Number(delaySel.value) as 0 | 3 | 5));

  const shotQuality = $<HTMLInputElement>('shot-quality');
  shotQuality.value = String(prefs.jpegQuality);
  $('shot-quality-val').textContent = `${Math.round(prefs.jpegQuality * 100)}%`;
  shotQuality.addEventListener('input', () => {
    const val = Number(shotQuality.value);
    $('shot-quality-val').textContent = `${Math.round(val * 100)}%`;
    savePref('jpegQuality', val);
  });

  const bindCheck = <K extends keyof UserPreferences>(id: string, key: K, initial: boolean, mirror?: (v: boolean) => void) => {
    const el = $<HTMLInputElement>(id);
    el.checked = initial;
    el.addEventListener('change', () => {
      savePref(key, el.checked as UserPreferences[K]);
      mirror?.(el.checked);
    });
  };

  bindCheck('remember-format', 'rememberFormat', prefs.rememberFormat);
  bindCheck('quick-preview', 'quickPreview', !prefs.quickDownload, (v) => savePref('quickDownload', !v));
  bindCheck('auto-copy-shot', 'autoCopyScreenshot', prefs.autoCopyScreenshot);

  // Screen Record card
  const recSource = $<HTMLSelectElement>('rec-source');
  recSource.value = recPrefs.source;
  recSource.addEventListener('change', () => saveRecPref('source', recSource.value as RecordSource));

  const recRes = $<HTMLSelectElement>('rec-resolution');
  recRes.value = recPrefs.quality;
  recRes.addEventListener('change', () => saveRecPref('quality', recRes.value as RecordQuality));

  const recCd = $<HTMLSelectElement>('rec-countdown');
  recCd.value = String(recPrefs.countdown);
  recCd.addEventListener('change', () => saveRecPref('countdown', Number(recCd.value) as 0 | 3 | 5));

  const bindRecCheck = <K extends keyof RecordingPreferences>(id: string, key: K, initial: boolean) => {
    const el = $<HTMLInputElement>(id);
    el.checked = initial;
    el.addEventListener('change', () => saveRecPref(key, el.checked as RecordingPreferences[K]));
  };
  bindRecCheck('rec-audio', 'tabAudio', recPrefs.tabAudio);
  bindRecCheck('rec-mic', 'microphone', recPrefs.microphone);
  bindRecCheck('rec-webcam', 'webcam', recPrefs.webcam);

  // Convert card
  const convImgFmt = $<HTMLSelectElement>('conv-img-fmt');
  convImgFmt.value = prefs.convertImageFormat;
  convImgFmt.addEventListener('change', () => savePref('convertImageFormat', convImgFmt.value as UserPreferences['convertImageFormat']));

  const convQual = $<HTMLSelectElement>('conv-quality');
  convQual.value = String(prefs.convertQuality);
  convQual.addEventListener('change', () => savePref('convertQuality', Number(convQual.value)));

  const pdfPaper = $<HTMLSelectElement>('pdf-paper');
  pdfPaper.value = prefs.pdfPaperSize;
  pdfPaper.addEventListener('change', () => savePref('pdfPaperSize', pdfPaper.value as PdfPaperSize));

  const pdfOrient = $<HTMLSelectElement>('pdf-orient');
  pdfOrient.value = prefs.pdfOrientation;
  pdfOrient.addEventListener('change', () => savePref('pdfOrientation', pdfOrient.value as 'portrait' | 'landscape'));

  bindCheck('batch-convert', 'batchConvert', prefs.batchConvert);

  // Color Picker & Editor card
  const colorFmt = $<HTMLSelectElement>('color-format');
  colorFmt.value = prefs.colorFormat;
  colorFmt.addEventListener('change', () => savePref('colorFormat', colorFmt.value as ColorFormat));

  const penThick = $<HTMLSelectElement>('pen-thickness');
  penThick.value = String(prefs.penThickness);
  penThick.addEventListener('change', () => savePref('penThickness', Number(penThick.value)));

  const annColor = $<HTMLInputElement>('annotation-color');
  annColor.value = prefs.annotationColor;
  $('annotation-color-hex').textContent = prefs.annotationColor.toUpperCase();
  annColor.addEventListener('input', () => {
    $('annotation-color-hex').textContent = annColor.value.toUpperCase();
    savePref('annotationColor', annColor.value);
  });

  const blurInput = $<HTMLInputElement>('blur-intensity');
  blurInput.value = String(prefs.blurIntensity);
  $('blur-val').textContent = `${prefs.blurIntensity}px`;
  blurInput.addEventListener('input', () => {
    $('blur-val').textContent = `${blurInput.value}px`;
    savePref('blurIntensity', Number(blurInput.value));
  });

  bindCheck('auto-copy-color', 'autoCopyColor', prefs.autoCopyColor);
  bindCheck('save-color-history', 'saveColorHistory', prefs.saveColorHistory);
  bindCheck('quick-edit', 'quickEdit', prefs.quickEdit);

  // Downloads & Save card
  const dlDir = $<HTMLInputElement>('download-dir');
  dlDir.value = prefs.downloadDir;
  dlDir.addEventListener('change', () => {
    const clean = dlDir.value.replace(/[^a-zA-Z0-9_\-/]/g, '');
    dlDir.value = clean;
    savePref('downloadDir', clean);
  });

  const fnPat = $<HTMLSelectElement>('filename-pattern');
  fnPat.value = prefs.filenamePattern;
  fnPat.addEventListener('change', () => savePref('filenamePattern', fnPat.value));

  bindCheck('save-as-toggle', 'saveAsDialog', prefs.saveAsDialog);
  bindCheck('quick-toggle', 'quickDownload', prefs.quickDownload, (v) => {
    $<HTMLInputElement>('quick-preview').checked = !v;
    savePref('quickPreview', !v);
  });
  bindCheck('remember-export', 'rememberExportPrefs', prefs.rememberExportPrefs);

  // Circular Wheel & Preferences card
  const wheelSize = $<HTMLSelectElement>('wheel-size');
  wheelSize.value = prefs.wheelSize;
  wheelSize.addEventListener('change', () => savePref('wheelSize', wheelSize.value as WheelSize));

  bindCheck('enable-animations', 'enableAnimations', prefs.enableAnimations);
  bindCheck('reduced-motion', 'reducedMotion', prefs.reducedMotion);
  bindCheck('remember-prefs', 'rememberPreferences', prefs.rememberPreferences);

  $('shortcuts-btn').addEventListener('click', () => {
    chrome.tabs.create({ url: 'chrome://extensions/shortcuts' });
  });

  $('reset-btn').addEventListener('click', async () => {
    if (!window.confirm('Reset all Screenly preferences to defaults? Your capture history will be kept.')) {
      return;
    }
    await chrome.storage.local.set({
      ...DEFAULT_PREFERENCES,
      screenly_rec_prefs: DEFAULT_RECORDING_PREFERENCES,
    });
    showToast('Preferences reset to defaults.');
    setTimeout(() => window.location.reload(), 400);
  });

  // History controls
  bindCheck('history-enabled', 'historyEnabled', prefs.historyEnabled);
  const retSel = $<HTMLSelectElement>('history-retention');
  retSel.value = String(prefs.historyRetention);
  retSel.addEventListener('change', () => savePref('historyRetention', Number(retSel.value)));

  $('clear-history-btn').addEventListener('click', async () => {
    if (!window.confirm('Clear all locally stored capture history?')) return;
    await chrome.storage.local.set({ screenly_history: [] });
    showToast('Capture history cleared.');
    renderHistory();
  });

  // Footer actions
  $('cws-btn').addEventListener('click', () => {
    showToast('Chrome Web Store listing coming soon!');
  });
  $('share-btn').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText('https://github.com/chimataraghuram/SCREENLY');
      showToast('Copied Screenly GitHub link!');
    } catch {
      showToast('Share: https://github.com/chimataraghuram/SCREENLY');
    }
  });

  await renderHistory();
}

init();
