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

type ToolKind = 'arrow' | 'box' | 'text' | 'blur';

interface Annotation {
  kind: ToolKind;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  text?: string;
}

const titleEl = document.getElementById('page-title') as HTMLHeadingElement;
const metaEl = document.getElementById('meta') as HTMLParagraphElement;
const imgEl = document.getElementById('preview-img') as HTMLImageElement;
const drawCanvas = document.getElementById('draw-canvas') as HTMLCanvasElement;
const mockupFrame = document.getElementById('mockup-frame') as HTMLDivElement;
const toastEl = document.getElementById('toast') as HTMLDivElement;
const copyBtn = document.getElementById('copy-btn') as HTMLButtonElement;
const cropBtn = document.getElementById('crop-btn') as HTMLButtonElement;
const applyCropBtn = document.getElementById('apply-crop-btn') as HTMLButtonElement;
const cancelCropBtn = document.getElementById('cancel-crop-btn') as HTMLButtonElement;
const resetCropBtn = document.getElementById('reset-crop-btn') as HTMLButtonElement;
const undoBtn = document.getElementById('undo-btn') as HTMLButtonElement;
const mockupBtn = document.getElementById('mockup-btn') as HTMLButtonElement;
const editMenuBtn = document.getElementById('edit-menu-btn') as HTMLButtonElement;
const editMenu = document.getElementById('edit-menu') as HTMLDivElement;
const saveMenuBtn = document.getElementById('save-menu-btn') as HTMLButtonElement;
const saveMenu = document.getElementById('save-menu') as HTMLDivElement;
const bottomZoomOut = document.getElementById('bottom-zoom-out') as HTMLButtonElement;
const bottomZoomIn = document.getElementById('bottom-zoom-in') as HTMLButtonElement;
const bottomFitBtn = document.getElementById('bottom-fit-btn') as HTMLButtonElement;
const bottomFullBtn = document.getElementById('bottom-full-btn') as HTMLButtonElement;
const historyBtn = document.getElementById('history-btn') as HTMLButtonElement;
const closeHistoryBtn = document.getElementById('close-history-btn') as HTMLButtonElement;
const historyDrawer = document.getElementById('history-drawer') as HTMLElement;
const historyList = document.getElementById('history-list') as HTMLDivElement;
const cropOverlay = document.getElementById('crop-overlay') as HTMLDivElement;
const cropBox = document.getElementById('crop-box') as HTMLDivElement;
const toolButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('.tool-btn'));
const exportButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-export]'));

let currentPayload: PreviewPayload | null = null;
let originalDataUrl: string | null = null;
let originalWidth = 0;
let originalHeight = 0;
let toastTimer: number | undefined;

let activeTool: ToolKind | null = null;
let annotations: Annotation[] = [];
let draftAnnotation: Annotation | null = null;
let isDrawing = false;

let isFramed = false;
let zoomPct: number | null = null; // null = Fit

let isCropping = false;
let isDraggingCrop = false;
let cropStartX = 0;
let cropStartY = 0;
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

function syncZoom() {
  if (zoomPct === null) {
    imgEl.style.width = 'auto';
    imgEl.style.maxWidth = '100%';
    imgEl.style.maxHeight = 'calc(100vh - 150px)';
    bottomFitBtn.classList.add('active');
    bottomFullBtn.classList.remove('active');
  } else if (currentPayload) {
    imgEl.style.maxWidth = 'none';
    imgEl.style.maxHeight = 'none';
    imgEl.style.width = `${Math.round((currentPayload.width * zoomPct) / 100)}px`;
    bottomFitBtn.classList.remove('active');
    bottomFullBtn.classList.toggle('active', zoomPct === 100);
  }
}

function drawAnnotationsOnContext(
  ctx: CanvasRenderingContext2D,
  sourceImg: HTMLImageElement,
  list: Annotation[]
) {
  for (const ann of list) {
    ctx.save();
    if (ann.kind === 'box') {
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = Math.max(3, sourceImg.width * 0.003);
      ctx.strokeRect(
        Math.min(ann.x1, ann.x2),
        Math.min(ann.y1, ann.y2),
        Math.abs(ann.x2 - ann.x1),
        Math.abs(ann.y2 - ann.y1)
      );
    } else if (ann.kind === 'arrow') {
      const lw = Math.max(3, sourceImg.width * 0.0035);
      ctx.strokeStyle = '#38bdf8';
      ctx.fillStyle = '#38bdf8';
      ctx.lineWidth = lw;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(ann.x1, ann.y1);
      ctx.lineTo(ann.x2, ann.y2);
      ctx.stroke();

      const angle = Math.atan2(ann.y2 - ann.y1, ann.x2 - ann.x1);
      const headLen = lw * 4.5;
      ctx.beginPath();
      ctx.moveTo(ann.x2, ann.y2);
      ctx.lineTo(
        ann.x2 - headLen * Math.cos(angle - Math.PI / 6),
        ann.y2 - headLen * Math.sin(angle - Math.PI / 6)
      );
      ctx.lineTo(
        ann.x2 - headLen * Math.cos(angle + Math.PI / 6),
        ann.y2 - headLen * Math.sin(angle + Math.PI / 6)
      );
      ctx.closePath();
      ctx.fill();
    } else if (ann.kind === 'text' && ann.text) {
      const fontSize = Math.max(18, Math.round(sourceImg.width * 0.02));
      ctx.font = `700 ${fontSize}px system-ui, -apple-system, sans-serif`;
      ctx.fillStyle = '#0b1120';
      const metrics = ctx.measureText(ann.text);
      ctx.fillRect(ann.x1 - 6, ann.y1 - fontSize, metrics.width + 12, fontSize + 10);
      ctx.fillStyle = '#38bdf8';
      ctx.fillText(ann.text, ann.x1, ann.y1);
    } else if (ann.kind === 'blur') {
      const x = Math.max(0, Math.min(ann.x1, ann.x2));
      const y = Math.max(0, Math.min(ann.y1, ann.y2));
      const w = Math.max(1, Math.abs(ann.x2 - ann.x1));
      const h = Math.max(1, Math.abs(ann.y2 - ann.y1));
      ctx.filter = 'blur(14px)';
      ctx.drawImage(sourceImg, x, y, w, h, x, y, w, h);
    }
    ctx.restore();
  }
}

async function redrawOverlayCanvas() {
  if (!currentPayload) return;
  drawCanvas.width = currentPayload.width;
  drawCanvas.height = currentPayload.height;
  const ctx = drawCanvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, drawCanvas.width, drawCanvas.height);

  const img = await loadImage(currentPayload.dataUrl);
  const all = draftAnnotation ? [...annotations, draftAnnotation] : annotations;
  drawAnnotationsOnContext(ctx, img, all);
}

function setActiveTool(tool: ToolKind | null) {
  activeTool = activeTool === tool ? null : tool;
  for (const btn of toolButtons) {
    btn.classList.toggle('active', btn.dataset.tool === activeTool);
  }
  drawCanvas.classList.toggle('active', activeTool !== null);
  if (activeTool !== null && isCropping) {
    setCropMode(false);
  }
}

function setCropMode(active: boolean) {
  isCropping = active;
  isDraggingCrop = false;
  currentCropRect = null;
  cropOverlay.classList.toggle('hidden', !active);
  cropBox.style.display = 'none';
  cropBtn.classList.toggle('hidden', active);
  applyCropBtn.classList.toggle('hidden', !active);
  cancelCropBtn.classList.toggle('hidden', !active);
  if (active) setActiveTool(null);
}

async function renderFinalCanvas(): Promise<HTMLCanvasElement> {
  if (!currentPayload) throw new Error('No capture loaded');
  const img = await loadImage(currentPayload.dataUrl);

  const baseCanvas = document.createElement('canvas');
  baseCanvas.width = img.naturalWidth || img.width;
  baseCanvas.height = img.naturalHeight || img.height;
  const bCtx = baseCanvas.getContext('2d');
  if (!bCtx) throw new Error('Canvas 2D context unavailable');
  bCtx.drawImage(img, 0, 0);
  drawAnnotationsOnContext(bCtx, img, annotations);

  if (!isFramed) return baseCanvas;

  const pad = Math.max(32, Math.round(baseCanvas.width * 0.04));
  const out = document.createElement('canvas');
  out.width = baseCanvas.width + pad * 2;
  out.height = baseCanvas.height + pad * 2;
  const ctx = out.getContext('2d');
  if (!ctx) return baseCanvas;

  const grad = ctx.createLinearGradient(0, 0, out.width, out.height);
  grad.addColorStop(0, '#0f172a');
  grad.addColorStop(0.5, '#1e293b');
  grad.addColorStop(1, '#0c4a6e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, out.width, out.height);

  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
  ctx.shadowBlur = 36;
  ctx.shadowOffsetY = 16;
  ctx.drawImage(baseCanvas, pad, pad);
  ctx.restore();

  return out;
}

async function exportAs(format: ExportFormat) {
  if (!currentPayload) return;
  try {
    const canvas = await renderFinalCanvas();
    const dataUrl =
      format === 'png' && annotations.length === 0 && !isFramed
        ? currentPayload.dataUrl
        : canvasToExportDataUrl(canvas, format, 0.92);

    const filename = buildFilename(currentPayload.mode, format);
    await chrome.downloads.download({ url: dataUrl, filename, saveAs: false });
    showToast(`Saved ${filename}`);
  } catch (err) {
    showToast(err instanceof Error ? err.message : 'Export failed');
  }
}

async function copyToClipboard() {
  if (!currentPayload) return;
  try {
    const canvas = await renderFinalCanvas();
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG encode failed'))), 'image/png');
    });
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
    showToast('Copied image to clipboard');
  } catch (err) {
    showToast(err instanceof Error ? err.message : 'Copy failed');
  }
}

function getCanvasCoords(e: MouseEvent) {
  const rect = drawCanvas.getBoundingClientRect();
  const scaleX = drawCanvas.width / Math.max(1, rect.width);
  const scaleY = drawCanvas.height / Math.max(1, rect.height);
  return {
    x: (e.clientX - rect.left) * scaleX,
    y: (e.clientY - rect.top) * scaleY,
  };
}

drawCanvas.addEventListener('mousedown', (e) => {
  if (!activeTool || e.button !== 0) return;
  const pt = getCanvasCoords(e);
  if (activeTool === 'text') {
    const text = window.prompt('Enter annotation text:');
    if (text?.trim()) {
      annotations.push({ kind: 'text', x1: pt.x, y1: pt.y, x2: pt.x, y2: pt.y, text: text.trim() });
      redrawOverlayCanvas();
    }
    return;
  }
  isDrawing = true;
  draftAnnotation = { kind: activeTool, x1: pt.x, y1: pt.y, x2: pt.x, y2: pt.y };
});

window.addEventListener('mousemove', (e) => {
  if (isDrawing && draftAnnotation) {
    const pt = getCanvasCoords(e);
    draftAnnotation.x2 = pt.x;
    draftAnnotation.y2 = pt.y;
    redrawOverlayCanvas();
  }
  if (isDraggingCrop) {
    const bounds = cropOverlay.getBoundingClientRect();
    const curX = Math.max(0, Math.min(e.clientX - bounds.left, bounds.width));
    const curY = Math.max(0, Math.min(e.clientY - bounds.top, bounds.height));
    const x = Math.min(cropStartX, curX);
    const y = Math.min(cropStartY, curY);
    const width = Math.abs(curX - cropStartX);
    const height = Math.abs(curY - cropStartY);
    currentCropRect = { x, y, width, height };
    cropBox.style.left = `${x}px`;
    cropBox.style.top = `${y}px`;
    cropBox.style.width = `${width}px`;
    cropBox.style.height = `${height}px`;
  }
});

window.addEventListener('mouseup', () => {
  if (isDrawing && draftAnnotation) {
    isDrawing = false;
    if (
      Math.abs(draftAnnotation.x2 - draftAnnotation.x1) > 4 ||
      Math.abs(draftAnnotation.y2 - draftAnnotation.y1) > 4
    ) {
      annotations.push(draftAnnotation);
    }
    draftAnnotation = null;
    redrawOverlayCanvas();
  }
  isDraggingCrop = false;
});

cropOverlay.addEventListener('mousedown', (e) => {
  if (!isCropping || e.button !== 0) return;
  const bounds = cropOverlay.getBoundingClientRect();
  isDraggingCrop = true;
  cropStartX = Math.max(0, Math.min(e.clientX - bounds.left, bounds.width));
  cropStartY = Math.max(0, Math.min(e.clientY - bounds.top, bounds.height));
  cropBox.style.display = 'block';
  cropBox.style.left = `${cropStartX}px`;
  cropBox.style.top = `${cropStartY}px`;
  cropBox.style.width = '0px';
  cropBox.style.height = '0px';
});

for (const btn of toolButtons) {
  btn.addEventListener('click', () => setActiveTool(btn.dataset.tool as ToolKind));
}

undoBtn.addEventListener('click', () => {
  if (annotations.length > 0) {
    annotations.pop();
    redrawOverlayCanvas();
  }
});

mockupBtn.addEventListener('click', () => {
  isFramed = !isFramed;
  mockupBtn.classList.toggle('active', isFramed);
  mockupFrame.classList.toggle('framed', isFramed);
});

const zoomIn = () => {
  zoomPct = zoomPct === null ? 100 : Math.min(200, zoomPct + 25);
  syncZoom();
};

const zoomOut = () => {
  if (zoomPct === null) zoomPct = 75;
  else if (zoomPct <= 50) zoomPct = null;
  else zoomPct -= 25;
  syncZoom();
};

editMenuBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  saveMenu.classList.add('hidden');
  editMenu.classList.toggle('hidden');
});

saveMenuBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  editMenu.classList.add('hidden');
  saveMenu.classList.toggle('hidden');
});

document.addEventListener('click', (e) => {
  if (!editMenu.contains(e.target as Node) && e.target !== editMenuBtn) {
    editMenu.classList.add('hidden');
  }
  if (!saveMenu.contains(e.target as Node) && e.target !== saveMenuBtn) {
    saveMenu.classList.add('hidden');
  }
});

bottomZoomIn.addEventListener('click', zoomIn);
bottomZoomOut.addEventListener('click', zoomOut);
bottomFitBtn.addEventListener('click', () => {
  zoomPct = null;
  syncZoom();
});
bottomFullBtn.addEventListener('click', () => {
  zoomPct = zoomPct === 100 ? null : 100;
  syncZoom();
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
    annotations = [];
    imgEl.src = cropped.dataUrl;
    updateMeta();
    await redrawOverlayCanvas();
    setCropMode(false);
    resetCropBtn.classList.remove('hidden');
    showToast(`Cropped to ${cropped.width} × ${cropped.height} px`);
  } catch (err) {
    showToast(err instanceof Error ? err.message : 'Crop failed');
  }
});

resetCropBtn.addEventListener('click', async () => {
  if (!currentPayload || !originalDataUrl) return;
  currentPayload.dataUrl = originalDataUrl;
  currentPayload.width = originalWidth;
  currentPayload.height = originalHeight;
  annotations = [];
  imgEl.src = originalDataUrl;
  updateMeta();
  await redrawOverlayCanvas();
  resetCropBtn.classList.add('hidden');
  showToast('Restored original screenshot');
});

async function loadPayload(payload: PreviewPayload) {
  currentPayload = payload;
  originalDataUrl = payload.dataUrl;
  originalWidth = payload.width;
  originalHeight = payload.height;
  annotations = [];
  titleEl.textContent = APP_NAME;
  updateMeta();
  imgEl.src = payload.dataUrl;
  syncZoom();
  await redrawOverlayCanvas();
}

historyBtn.addEventListener('click', async () => {
  historyDrawer.classList.toggle('hidden');
  if (!historyDrawer.classList.contains('hidden')) {
    const stored = await chrome.storage.local.get({ screenly_history: [] });
    const list = (stored.screenly_history as PreviewPayload[]) || [];
    historyList.innerHTML = '';
    if (list.length === 0) {
      historyList.textContent = 'No recent captures yet.';
      return;
    }
    for (const item of list) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'history-item';
      btn.innerHTML = `<img src="${item.dataUrl}" alt="" /><span>${item.sourceTitle || item.mode}</span>`;
      btn.addEventListener('click', () => {
        loadPayload(item);
        historyDrawer.classList.add('hidden');
      });
      historyList.appendChild(btn);
    }
  }
});

closeHistoryBtn.addEventListener('click', () => historyDrawer.classList.add('hidden'));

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

  await loadPayload(payload);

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
