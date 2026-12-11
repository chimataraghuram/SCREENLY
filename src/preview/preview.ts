import {
  APP_NAME,
  type ExportFormat,
  type PreviewPayload,
} from '../shared/types';
import {
  buildFilename,
  canvasToExportDataUrl,
  loadImage,
} from '../utils/image-converter';

const titleEl = document.getElementById('page-title') as HTMLHeadingElement;
const metaEl = document.getElementById('meta') as HTMLParagraphElement;
const imgEl = document.getElementById('preview-img') as HTMLImageElement;
const toastEl = document.getElementById('toast') as HTMLDivElement;
const copyBtn = document.getElementById('copy-btn') as HTMLButtonElement;
const exportButtons = Array.from(
  document.querySelectorAll<HTMLButtonElement>('[data-export]')
);

let currentPayload: PreviewPayload | null = null;
let toastTimer: number | undefined;

function showToast(msg: string) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toastEl.classList.remove('show'), 2500);
}

async function renderCanvasFromPreview(): Promise<HTMLCanvasElement> {
  if (!currentPayload) {
    throw new Error('No capture loaded');
  }
  const img = await loadImage(currentPayload.dataUrl);
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth || img.width;
  canvas.height = img.naturalHeight || img.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');
  ctx.drawImage(img, 0, 0);
  return canvas;
}

async function exportAs(format: ExportFormat) {
  if (!currentPayload) return;
  try {
    const canvas = await renderCanvasFromPreview();
    const dataUrl =
      format === 'png'
        ? currentPayload.dataUrl
        : canvasToExportDataUrl(canvas, format, 0.92);

    const filename = buildFilename(currentPayload.mode, format);
    await chrome.downloads.download({
      url: dataUrl,
      filename,
      saveAs: false,
    });
    showToast(`Saved ${filename}`);
  } catch (err) {
    showToast(err instanceof Error ? err.message : 'Export failed');
  }
}

async function copyToClipboard() {
  if (!currentPayload) return;
  try {
    const canvas = await renderCanvasFromPreview();
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG encode failed'))), 'image/png');
    });
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
    showToast('Copied image to clipboard');
  } catch (err) {
    showToast(err instanceof Error ? err.message : 'Copy failed');
  }
}

async function init() {
  const params = new URLSearchParams(window.location.search);
  const id = params.get('id');
  if (!id) {
    metaEl.textContent = 'Missing capture ID.';
    return;
  }

  const key = `preview:${id}`;
  const stored = await chrome.storage.session.get(key);
  const payload = stored[key] as PreviewPayload | undefined;

  if (!payload) {
    metaEl.textContent = 'Capture expired or not found.';
    return;
  }

  currentPayload = payload;
  titleEl.textContent = `${APP_NAME} — ${payload.sourceTitle || 'Capture'}`;
  metaEl.textContent = `${payload.mode.toUpperCase()} • ${payload.width} × ${payload.height} px`;
  imgEl.src = payload.dataUrl;

  for (const btn of exportButtons) {
    const fmt = btn.dataset.export as ExportFormat;
    if (fmt === payload.preferredFormat) {
      btn.classList.add('primary');
    } else if (fmt === 'pdf') {
      btn.classList.remove('primary');
    }
    btn.addEventListener('click', () => exportAs(fmt));
  }

  copyBtn.addEventListener('click', copyToClipboard);
}

init();
