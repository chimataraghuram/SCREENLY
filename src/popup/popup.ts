import {
  APP_NAME,
  DEFAULT_PREFERENCES,
  type CaptureMode,
  type ExportFormat,
} from '../shared/types';

const titleEl = document.getElementById('app-title');
if (titleEl) titleEl.textContent = APP_NAME;

const formatButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('.fmt-btn'));
const modeButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('.mode-btn'));
const quickDownloadInput = document.getElementById('quick-download') as HTMLInputElement;
const statusEl = document.getElementById('status') as HTMLParagraphElement;

let currentFormat: ExportFormat = DEFAULT_PREFERENCES.defaultFormat;

function setActiveFormat(fmt: ExportFormat) {
  currentFormat = fmt;
  for (const btn of formatButtons) {
    btn.classList.toggle('active', btn.dataset.format === fmt);
  }
}

function setStatus(text: string, isError = false) {
  statusEl.textContent = text;
  statusEl.classList.toggle('error', isError);
}

async function init() {
  const stored = await chrome.storage.local.get(DEFAULT_PREFERENCES);
  setActiveFormat((stored.defaultFormat as ExportFormat) ?? 'png');
  quickDownloadInput.checked = Boolean(stored.quickDownload);
}

for (const btn of formatButtons) {
  btn.addEventListener('click', async () => {
    const fmt = btn.dataset.format as ExportFormat;
    if (!fmt) return;
    setActiveFormat(fmt);
    await chrome.storage.local.set({ defaultFormat: fmt });
  });
}

quickDownloadInput.addEventListener('change', async () => {
  await chrome.storage.local.set({ quickDownload: quickDownloadInput.checked });
});

for (const btn of modeButtons) {
  btn.addEventListener('click', async () => {
    const mode = btn.dataset.mode as CaptureMode;
    if (!mode) return;

    for (const b of modeButtons) b.disabled = true;
    setStatus(
      mode === 'fullpage'
        ? 'Capturing full page…'
        : mode === 'selected'
          ? 'Select an area on the page…'
          : 'Capturing visible page…'
    );

    try {
      const resp = (await chrome.runtime.sendMessage({
        type: 'POPUP_CAPTURE',
        mode,
        format: currentFormat,
        quickDownload: quickDownloadInput.checked,
      })) as { ok: boolean; error?: string };

      if (!resp?.ok) {
        throw new Error(resp?.error || 'Capture failed');
      }

      if (mode === 'selected' || mode === 'fullpage') {
        window.close();
      } else {
        setStatus('Done!');
        setTimeout(() => window.close(), 350);
      }
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Capture failed', true);
      for (const b of modeButtons) b.disabled = false;
    }
  });
}

init();
