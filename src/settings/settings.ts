import {
  DEFAULT_PREFERENCES,
  type ExportFormat,
  type PdfPaperSize,
} from '../shared/types';

const fmtButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-fmt]'));
const qualButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-q]'));
const navLinks = Array.from(document.querySelectorAll<HTMLAnchorElement>('.nav-pill'));
const quickToggle = document.getElementById('quick-toggle') as HTMLInputElement;
const saveAsToggle = document.getElementById('save-as-toggle') as HTMLInputElement;
const pdfPaperSelect = document.getElementById('pdf-paper') as HTMLSelectElement;
const pdfTimestampToggle = document.getElementById('pdf-timestamp') as HTMLInputElement;
const downloadDirInput = document.getElementById('download-dir') as HTMLInputElement;
const savedBadge = document.getElementById('saved-badge') as HTMLSpanElement;

let badgeTimer: number | undefined;

function flashSaved() {
  savedBadge.classList.remove('hidden');
  window.clearTimeout(badgeTimer);
  badgeTimer = window.setTimeout(() => savedBadge.classList.add('hidden'), 1500);
}

for (const link of navLinks) {
  link.addEventListener('click', () => {
    for (const l of navLinks) l.classList.remove('active');
    link.classList.add('active');
  });
}

function syncUI(fmt: ExportFormat, quality: number) {
  for (const b of fmtButtons) {
    b.classList.toggle('active', b.dataset.fmt === fmt);
  }
  for (const b of qualButtons) {
    b.classList.toggle('active', Number(b.dataset.q) === quality);
  }
}

async function init() {
  const stored = await chrome.storage.local.get(DEFAULT_PREFERENCES);
  let fmt = (stored.defaultFormat as ExportFormat) ?? 'png';
  let quality = Number(stored.jpegQuality ?? 0.92);

  syncUI(fmt, quality);
  quickToggle.checked = Boolean(stored.quickDownload);
  saveAsToggle.checked = Boolean(stored.saveAsDialog);
  pdfPaperSelect.value = (stored.pdfPaperSize as PdfPaperSize) ?? 'auto';
  pdfTimestampToggle.checked = Boolean(stored.pdfAddTimestamp);
  downloadDirInput.value = String(stored.downloadDir ?? '');

  for (const b of fmtButtons) {
    b.addEventListener('click', async () => {
      fmt = b.dataset.fmt as ExportFormat;
      syncUI(fmt, quality);
      await chrome.storage.local.set({ defaultFormat: fmt });
      flashSaved();
    });
  }

  for (const b of qualButtons) {
    b.addEventListener('click', async () => {
      quality = Number(b.dataset.q);
      syncUI(fmt, quality);
      await chrome.storage.local.set({ jpegQuality: quality });
      flashSaved();
    });
  }

  quickToggle.addEventListener('change', async () => {
    await chrome.storage.local.set({ quickDownload: quickToggle.checked });
    flashSaved();
  });

  saveAsToggle.addEventListener('change', async () => {
    await chrome.storage.local.set({ saveAsDialog: saveAsToggle.checked });
    flashSaved();
  });

  pdfPaperSelect.addEventListener('change', async () => {
    await chrome.storage.local.set({ pdfPaperSize: pdfPaperSelect.value });
    flashSaved();
  });

  pdfTimestampToggle.addEventListener('change', async () => {
    await chrome.storage.local.set({ pdfAddTimestamp: pdfTimestampToggle.checked });
    flashSaved();
  });

  downloadDirInput.addEventListener('change', async () => {
    const clean = downloadDirInput.value.replace(/[^a-zA-Z0-9_\-/]/g, '');
    downloadDirInput.value = clean;
    await chrome.storage.local.set({ downloadDir: clean });
    flashSaved();
  });
}

init();
