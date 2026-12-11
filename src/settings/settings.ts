import { DEFAULT_PREFERENCES, type ExportFormat } from '../shared/types';

const fmtButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-fmt]'));
const qualButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-q]'));
const quickToggle = document.getElementById('quick-toggle') as HTMLInputElement;
const savedBadge = document.getElementById('saved-badge') as HTMLSpanElement;

let badgeTimer: number | undefined;

function flashSaved() {
  savedBadge.classList.remove('hidden');
  window.clearTimeout(badgeTimer);
  badgeTimer = window.setTimeout(() => savedBadge.classList.add('hidden'), 1500);
}

function syncUI(fmt: ExportFormat, quick: boolean, quality: number) {
  for (const b of fmtButtons) {
    b.classList.toggle('active', b.dataset.fmt === fmt);
  }
  for (const b of qualButtons) {
    b.classList.toggle('active', Number(b.dataset.q) === quality);
  }
  quickToggle.checked = quick;
}

async function init() {
  const stored = await chrome.storage.local.get(DEFAULT_PREFERENCES);
  let fmt = (stored.defaultFormat as ExportFormat) ?? 'png';
  let quick = Boolean(stored.quickDownload);
  let quality = Number(stored.jpegQuality ?? 0.92);
  syncUI(fmt, quick, quality);

  for (const b of fmtButtons) {
    b.addEventListener('click', async () => {
      fmt = b.dataset.fmt as ExportFormat;
      syncUI(fmt, quick, quality);
      await chrome.storage.local.set({ defaultFormat: fmt });
      flashSaved();
    });
  }

  for (const b of qualButtons) {
    b.addEventListener('click', async () => {
      quality = Number(b.dataset.q);
      syncUI(fmt, quick, quality);
      await chrome.storage.local.set({ jpegQuality: quality });
      flashSaved();
    });
  }

  quickToggle.addEventListener('change', async () => {
    quick = quickToggle.checked;
    await chrome.storage.local.set({ quickDownload: quick });
    flashSaved();
  });
}

init();
