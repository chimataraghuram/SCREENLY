import {
  APP_NAME,
  type ExportFormat,
  type PreviewPayload,
} from '../shared/types';
import {
  buildFilename,
  canvasToExportDataUrl,
  cropDataUrl,
  loadImage,
} from '../utils/image-converter';

const titleEl = document.getElementById('page-title') as HTMLHeadingElement;
const metaEl = document.getElementById('meta') as HTMLParagraphElement;
const imgEl = document.getElementById('preview-img') as HTMLImageElement;
const toastEl = document.getElementById('toast') as HTMLDivElement;
const copyBtn = document.getElementById('copy-btn') as HTMLButtonElement;
const cropBtn = document.getElementById('crop-btn') as HTMLButtonElement;
const applyCropBtn = document.getElementById('apply-crop-btn') as HTMLButtonElement;
const cancelCropBtn = document.getElementById('cancel-crop-btn') as HTMLButtonElement;
const resetCropBtn = document.getElementById('reset-crop-btn') as HTMLButtonElement;
const cropOverlay = document.getElementById('crop-overlay') as HTMLDivElement;
const cropBox = document.getElementById('crop-box') as HTMLDivElement;
const exportButtons = Array.from(
  document.querySelectorAll<HTMLButtonElement>('[data-export]')
);

let currentPayload: PreviewPayload | null = null;
let originalDataUrl: string | null = null;
let originalWidth = 0;
let originalHeight = 0;
let toastTimer: number | undefined;

let isCropping = false;
let isDragging = false;
let startX = 0;
let startY = 0;
let currentCropRect: { x: number; y: number; width: number; height: number } | null = null;

function showToast(msg: string) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toastEl.classList.remove('show'), 2500);
}

function updateMeta() {
  if (!currentPayload) return;
  metaEl.textContent = `${currentPayload.mode.toUpperCase()} • ${currentPayload.width} × ${currentPayload.height} px`;
}

function setCropMode(active: boolean) {
  isCropping = active;
  isDragging = false;
  currentCropRect = null;
  cropOverlay.classList.toggle('hidden', !active);
  cropBox.style.display = 'none';
  cropBtn.classList.toggle('hidden', active);
  applyCropBtn.classList.toggle('hidden', !active);
  cancelCropBtn.classList.toggle('hidden', !active);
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

cropOverlay.addEventListener('mousedown', (e) => {
  if (!isCropping || e.button !== 0) return;
  const bounds = cropOverlay.getBoundingClientRect();
  isDragging = true;
  startX = Math.max(0, Math.min(e.clientX - bounds.left, bounds.width));
  startY = Math.max(0, Math.min(e.clientY - bounds.top, bounds.height));
  cropBox.style.display = 'block';
  cropBox.style.left = `${startX}px`;
  cropBox.style.top = `${startY}px`;
  cropBox.style.width = '0px';
  cropBox.style.height = '0px';
});

window.addEventListener('mousemove', (e) => {
  if (!isDragging) return;
  const bounds = cropOverlay.getBoundingClientRect();
  const curX = Math.max(0, Math.min(e.clientX - bounds.left, bounds.width));
  const curY = Math.max(0, Math.min(e.clientY - bounds.top, bounds.height));
  const x = Math.min(startX, curX);
  const y = Math.min(startY, curY);
  const width = Math.abs(curX - startX);
  const height = Math.abs(curY - startY);
  currentCropRect = { x, y, width, height };
  cropBox.style.left = `${x}px`;
  cropBox.style.top = `${y}px`;
  cropBox.style.width = `${width}px`;
  cropBox.style.height = `${height}px`;
});

window.addEventListener('mouseup', () => {
  isDragging = false;
});

cropBtn.addEventListener('click', () => setCropMode(true));
cancelCropBtn.addEventListener('click', () => setCropMode(false));

applyCropBtn.addEventListener('click', async () => {
  if (!currentPayload || !currentCropRect || currentCropRect.width < 4 || currentCropRect.height < 4) {
    showToast('Drag to select a crop area first');
    return;
  }

  const displayW = imgEl.clientWidth || currentPayload.width;
  const scale = currentPayload.width / displayW;

  try {
    const cropped = await cropDataUrl(
      currentPayload.dataUrl,
      {
        x: currentCropRect.x,
        y: currentCropRect.y,
        width: currentCropRect.width,
        height: currentCropRect.height,
        devicePixelRatio: scale,
      },
      'png'
    );
    currentPayload.dataUrl = cropped.dataUrl;
    currentPayload.width = cropped.width;
    currentPayload.height = cropped.height;
    imgEl.src = cropped.dataUrl;
    updateMeta();
    setCropMode(false);
    resetCropBtn.classList.remove('hidden');
    showToast(`Cropped to ${cropped.width} × ${cropped.height} px`);
  } catch (err) {
    showToast(err instanceof Error ? err.message : 'Crop failed');
  }
});

resetCropBtn.addEventListener('click', () => {
  if (!currentPayload || !originalDataUrl) return;
  currentPayload.dataUrl = originalDataUrl;
  currentPayload.width = originalWidth;
  currentPayload.height = originalHeight;
  imgEl.src = originalDataUrl;
  updateMeta();
  resetCropBtn.classList.add('hidden');
  showToast('Restored original screenshot');
});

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
  originalDataUrl = payload.dataUrl;
  originalWidth = payload.width;
  originalHeight = payload.height;

  titleEl.textContent = `${APP_NAME} — ${payload.sourceTitle || 'Capture'}`;
  updateMeta();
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
