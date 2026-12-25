import {
  DEFAULT_PREFERENCES,
  type ExportFormat,
  type PdfPaperSize,
  type PreviewPayload,
  type UserPreferences,
} from '../shared/types';
import { buildFilename, canvasToExportDataUrl, cropDataUrl } from '../utils/image-converter';
import { formatFileSize } from '../converter/registry';
import {
  DEFAULT_ADJUSTMENTS,
  DEFAULT_FRAME,
  cloneSnapshot,
  type AnnotationObject,
  type DocumentTabState,
  type EditorTool,
  type ShapeKind,
} from './editor-types';
import {
  getAnnotationBounds,
  loadHtmlImage,
  renderCompositeCanvas,
  resizeBaseImage,
  transformBaseImage,
} from './editor-render';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const topFilename = $<HTMLInputElement>('top-filename');
const topDims = $('top-dims');
const undoBtn = $<HTMLButtonElement>('undo-btn');
const redoBtn = $<HTMLButtonElement>('redo-btn');
const leftRail = $('left-rail');
const rightPanel = $('right-panel');
const propsContent = $('props-content');
const canvasStage = $('canvas-stage');
const editorCanvas = $<HTMLCanvasElement>('editor-canvas');
const beforeImg = $<HTMLImageElement>('before-img');
const compareBadge = $('compare-badge');
const cropOverlay = $('crop-overlay');
const cropBox = $('crop-box');
const inlineTextInput = $<HTMLInputElement>('inline-text-input');
const thumbStrip = $('thumb-strip');
const addImgInput = $<HTMLInputElement>('add-img-input');
const expFormat = $<HTMLSelectElement>('exp-format');
const expQualityRow = $('exp-quality-row');
const expQuality = $<HTMLInputElement>('exp-quality');
const expQualityVal = $('exp-quality-val');
const expPdfRow = $('exp-pdf-row');
const expPdfSize = $<HTMLSelectElement>('exp-pdf-size');
const expPdfOrient = $<HTMLSelectElement>('exp-pdf-orient');
const estSizeEl = $('est-size');
const zoomPctEl = $('zoom-pct');
const zoomFitBtn = $<HTMLButtonElement>('zoom-fit-btn');
const zoom100Btn = $<HTMLButtonElement>('zoom-100-btn');
const historyDrawer = $('history-drawer');
const historyList = $('history-list');
const toastEl = $('toast');

let prefs: UserPreferences = { ...DEFAULT_PREFERENCES };
let docs: DocumentTabState[] = [];
let activeDocId: string | null = null;
let activeTool: EditorTool = 'select';
let zoomPct: number | null = null; // null = Fit

// Tool properties state
const toolOpts = {
  color: '#38bdf8',
  bgColor: '#0b1120',
  strokeWidth: 3,
  opacity: 1,
  fill: false,
  shapeKind: 'rect' as ShapeKind,
  blurIntensity: 14,
  fontSize: 24,
  fontFamily: 'system-ui, -apple-system, sans-serif',
  bold: true,
  italic: false,
  underline: false,
  cropAspect: 'free' as string,
  nextMarker: 1,
};

let draftAnn: AnnotationObject | null = null;
let isInteracting = false;
let isDraggingAnn = false;
let dragOffset = { x: 0, y: 0 };
let isSpacePanning = false;
let isPanActive = false;
let panStart = { x: 0, y: 0, sl: 0, st: 0 };
let cropRect: { x: number; y: number; w: number; h: number } | null = null;
let cropStart = { x: 0, y: 0 };
let pendingTextPt: { x: number; y: number } | null = null;
let comparing = false;
let toastTimer: number | undefined;

function activeDoc(): DocumentTabState | null {
  return docs.find((d) => d.id === activeDocId) ?? docs[0] ?? null;
}

function showToast(msg: string) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toastEl.classList.remove('show'), 2400);
}

function pushUndo(doc: DocumentTabState) {
  doc.undoStack.push(cloneSnapshot(doc));
  if (doc.undoStack.length > 40) doc.undoStack.shift();
  doc.redoStack = [];
  doc.dirty = true;
  syncUndoRedo();
}

function syncUndoRedo() {
  const doc = activeDoc();
  undoBtn.disabled = !doc || doc.undoStack.length === 0;
  redoBtn.disabled = !doc || doc.redoStack.length === 0;
}

function syncExportControls() {
  const doc = activeDoc();
  if (!doc) return;
  expFormat.value = doc.preferredFormat;
  expQuality.value = String(doc.exportQuality);
  expQualityVal.textContent = `${Math.round(doc.exportQuality * 100)}%`;
  expPdfSize.value = doc.pdfPaperSize;
  expPdfOrient.value = doc.pdfOrientation;
  // Never show lossy quality controls for lossless PNG
  expQualityRow.classList.toggle('hidden', doc.preferredFormat === 'png' || doc.preferredFormat === 'pdf');
  expPdfRow.classList.toggle('hidden', doc.preferredFormat !== 'pdf');
  const approxBytes = Math.round(doc.baseDataUrl.length * 0.75 * (doc.preferredFormat === 'jpg' || doc.preferredFormat === 'webp' ? doc.exportQuality * 0.45 : 1));
  estSizeEl.textContent = `~${formatFileSize(approxBytes)}`;
}

function syncHeader() {
  const doc = activeDoc();
  if (!doc) {
    topDims.textContent = 'No image';
    return;
  }
  topFilename.value = doc.filename;
  topDims.textContent = `${doc.width} × ${doc.height} px`;
  syncUndoRedo();
  syncExportControls();
}

function syncZoom() {
  const doc = activeDoc();
  if (!doc) return;
  if (zoomPct === null) {
    const availW = Math.max(200, canvasStage.clientWidth - 60);
    const availH = Math.max(200, canvasStage.clientHeight - 60);
    const scale = Math.min(1, availW / Math.max(1, doc.width), availH / Math.max(1, doc.height));
    editorCanvas.style.width = `${Math.round(doc.width * scale)}px`;
    editorCanvas.style.height = `${Math.round(doc.height * scale)}px`;
    zoomPctEl.textContent = `${Math.round(scale * 100)}%`;
    zoomFitBtn.classList.add('active');
    zoom100Btn.classList.remove('active');
  } else {
    editorCanvas.style.width = `${Math.round((doc.width * zoomPct) / 100)}px`;
    editorCanvas.style.height = `${Math.round((doc.height * zoomPct) / 100)}px`;
    zoomPctEl.textContent = `${zoomPct}%`;
    zoomFitBtn.classList.remove('active');
    zoom100Btn.classList.toggle('active', zoomPct === 100);
  }
}

async function renderCanvas() {
  const doc = activeDoc();
  if (!doc) return;
  const tempDoc: DocumentTabState = draftAnn
    ? { ...doc, annotations: [...doc.annotations, draftAnn] }
    : doc;
  const composed = await renderCompositeCanvas(tempDoc, activeTool === 'select');
  editorCanvas.width = composed.width;
  editorCanvas.height = composed.height;
  const ctx = editorCanvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, editorCanvas.width, editorCanvas.height);
    ctx.drawImage(composed, 0, 0);
  }
  syncZoom();
  syncHeader();
}

function renderThumbs() {
  thumbStrip.innerHTML = '';
  for (const doc of docs) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `thumb-item${doc.id === activeDocId ? ' active' : ''}`;
    btn.title = doc.filename;
    btn.innerHTML = `<img src="${doc.baseDataUrl}" alt="" />`;
    btn.addEventListener('click', () => {
      activeDocId = doc.id;
      setTool('select');
      renderThumbs();
      renderCanvas();
    });
    thumbStrip.appendChild(btn);
  }
}

function setTool(tool: EditorTool) {
  activeTool = tool;
  document.querySelectorAll<HTMLButtonElement>('.tool-btn[data-tool]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tool === tool);
  });
  const isCrop = tool === 'crop';
  cropOverlay.classList.toggle('hidden', !isCrop);
  if (!isCrop) {
    cropRect = null;
    cropBox.style.display = 'none';
  }
  editorCanvas.style.cursor =
    tool === 'select' ? 'default' : tool === 'text' ? 'text' : tool === 'crop' ? 'crosshair' : 'crosshair';
  renderPropertiesPanel();
  renderCanvas();
}

const SWATCHES = ['#38bdf8', '#f43f5e', '#facc15', '#22c55e', '#a855f7', '#ffffff', '#000000'];

function swatchRowHtml(): string {
  return `<div class="swatch-row">${SWATCHES.map(
    (c) => `<button type="button" class="swatch${c.toLowerCase() === toolOpts.color.toLowerCase() ? ' active' : ''}" data-sw="${c}" style="background:${c}"></button>`
  ).join('')}</div>`;
}

function bindSwatches() {
  propsContent.querySelectorAll<HTMLButtonElement>('[data-sw]').forEach((b) => {
    b.addEventListener('click', () => {
      toolOpts.color = b.dataset.sw || '#38bdf8';
      renderPropertiesPanel();
    });
  });
}

function renderPropertiesPanel() {
  const doc = activeDoc();
  if (!doc) {
    propsContent.innerHTML = `<h3>Image Editor</h3><p>Open a screenshot or add an image to begin editing.</p>`;
    return;
  }

  if (activeTool === 'crop') {
    propsContent.innerHTML = `
      <h3>Crop</h3>
      <p>Drag on the image to select your crop region.</p>
      <div class="preset-grid">
        ${['free', '1:1', '16:9', '4:3', '3:2', '9:16']
          .map((r) => `<button type="button" class="preset-btn${toolOpts.cropAspect === r ? ' active' : ''}" data-ar="${r}">${r.toUpperCase()}</button>`)
          .join('')}
      </div>
      <div class="split-2">
        <button id="crop-apply" class="tb-pill primary" type="button">Apply</button>
        <button id="crop-cancel" class="tb-pill" type="button">Cancel</button>
      </div>
      <button id="crop-reset" class="tb-pill full" type="button">Reset Original</button>
    `;
    propsContent.querySelectorAll<HTMLButtonElement>('[data-ar]').forEach((b) => {
      b.addEventListener('click', () => {
        toolOpts.cropAspect = b.dataset.ar || 'free';
        renderPropertiesPanel();
      });
    });
    $('crop-apply').addEventListener('click', applyCrop);
    $('crop-cancel').addEventListener('click', () => setTool('select'));
    $('crop-reset').addEventListener('click', resetDocument);
    return;
  }

  if (activeTool === 'pen' || activeTool === 'highlighter' || activeTool === 'arrow' || activeTool === 'shape') {
    propsContent.innerHTML = `
      <h3>${activeTool === 'shape' ? 'Shapes & Markers' : activeTool[0].toUpperCase() + activeTool.slice(1)}</h3>
      ${
        activeTool === 'shape'
          ? `<div class="preset-grid">
              ${(['rect', 'roundRect', 'ellipse', 'line', 'marker'] as ShapeKind[])
                .map((s) => `<button type="button" class="preset-btn${toolOpts.shapeKind === s ? ' active' : ''}" data-shape="${s}">${s === 'roundRect' ? 'Round' : s[0].toUpperCase() + s.slice(1)}</button>`)
                .join('')}
            </div>`
          : ''
      }
      <div class="field"><label>Color</label>${swatchRowHtml()}</div>
      <div class="field"><label>Thickness <span>${toolOpts.strokeWidth}px</span></label><input id="p-sw" type="range" min="1" max="14" value="${toolOpts.strokeWidth}" /></div>
      <div class="field"><label>Opacity <span>${Math.round(toolOpts.opacity * 100)}%</span></label><input id="p-op" type="range" min="0.2" max="1" step="0.05" value="${toolOpts.opacity}" /></div>
      ${
        activeTool === 'shape' && ['rect', 'roundRect', 'ellipse'].includes(toolOpts.shapeKind)
          ? `<label style="display:flex;justify-content:space-between;font-size:12px;"><span>Fill shape</span><input id="p-fill" type="checkbox" ${toolOpts.fill ? 'checked' : ''} /></label>`
          : ''
      }
    `;
    bindSwatches();
    propsContent.querySelectorAll<HTMLButtonElement>('[data-shape]').forEach((b) => {
      b.addEventListener('click', () => {
        toolOpts.shapeKind = b.dataset.shape as ShapeKind;
        renderPropertiesPanel();
      });
    });
    propsContent.querySelector('#p-sw')?.addEventListener('input', (e) => {
      toolOpts.strokeWidth = Number((e.target as HTMLInputElement).value);
      renderPropertiesPanel();
    });
    propsContent.querySelector('#p-op')?.addEventListener('input', (e) => {
      toolOpts.opacity = Number((e.target as HTMLInputElement).value);
    });
    propsContent.querySelector('#p-fill')?.addEventListener('change', (e) => {
      toolOpts.fill = (e.target as HTMLInputElement).checked;
    });
    return;
  }

  if (activeTool === 'text') {
    propsContent.innerHTML = `
      <h3>Text</h3>
      <p>Click on the canvas to add inline text.</p>
      <div class="field"><label>Color</label>${swatchRowHtml()}</div>
      <div class="field"><label>Font size <span>${toolOpts.fontSize}px</span></label><input id="p-fs" type="range" min="12" max="72" value="${toolOpts.fontSize}" /></div>
      <div class="field">
        <label>Font</label>
        <select id="p-ff" class="control">
          <option value="system-ui, -apple-system, sans-serif">System UI</option>
          <option value="Georgia, serif">Serif</option>
          <option value="ui-monospace, monospace">Monospace</option>
        </select>
      </div>
      <div class="preset-grid">
        <button id="t-bold" type="button" class="preset-btn${toolOpts.bold ? ' active' : ''}"><b>B</b></button>
        <button id="t-ital" type="button" class="preset-btn${toolOpts.italic ? ' active' : ''}"><i>I</i></button>
        <button id="t-und" type="button" class="preset-btn${toolOpts.underline ? ' active' : ''}"><u>U</u></button>
      </div>
    `;
    bindSwatches();
    const ff = propsContent.querySelector('#p-ff') as HTMLSelectElement;
    ff.value = toolOpts.fontFamily;
    ff.addEventListener('change', () => (toolOpts.fontFamily = ff.value));
    propsContent.querySelector('#p-fs')?.addEventListener('input', (e) => {
      toolOpts.fontSize = Number((e.target as HTMLInputElement).value);
    });
    propsContent.querySelector('#t-bold')?.addEventListener('click', () => { toolOpts.bold = !toolOpts.bold; renderPropertiesPanel(); });
    propsContent.querySelector('#t-ital')?.addEventListener('click', () => { toolOpts.italic = !toolOpts.italic; renderPropertiesPanel(); });
    propsContent.querySelector('#t-und')?.addEventListener('click', () => { toolOpts.underline = !toolOpts.underline; renderPropertiesPanel(); });
    return;
  }

  if (activeTool === 'blur' || activeTool === 'pixelate' || activeTool === 'redact') {
    propsContent.innerHTML = `
      <h3>${activeTool === 'blur' ? 'Blur Region' : activeTool === 'pixelate' ? 'Pixelate Region' : 'Solid Redact'}</h3>
      <p>${
        activeTool === 'redact'
          ? 'Permanently covers sensitive info with an opaque rectangle on export.'
          : 'Drag over any region to obscure it locally. Flattened permanently on export.'
      }</p>
      ${
        activeTool === 'redact'
          ? `<div class="field"><label>Cover color</label>${swatchRowHtml()}</div>`
          : `<div class="field"><label>Intensity <span>${toolOpts.blurIntensity}</span></label><input id="p-bi" type="range" min="4" max="32" step="2" value="${toolOpts.blurIntensity}" /></div>`
      }
    `;
    if (activeTool === 'redact') bindSwatches();
    propsContent.querySelector('#p-bi')?.addEventListener('input', (e) => {
      toolOpts.blurIntensity = Number((e.target as HTMLInputElement).value);
    });
    return;
  }

  if (activeTool === 'adjust') {
    const a = doc.adjustments;
    propsContent.innerHTML = `
      <h3>Image Adjustments</h3>
      <div class="field"><label>Brightness <span>${a.brightness}%</span></label><input id="adj-b" type="range" min="50" max="150" value="${a.brightness}" /></div>
      <div class="field"><label>Contrast <span>${a.contrast}%</span></label><input id="adj-c" type="range" min="50" max="150" value="${a.contrast}" /></div>
      <div class="field"><label>Saturation <span>${a.saturation}%</span></label><input id="adj-s" type="range" min="0" max="200" value="${a.saturation}" /></div>
      <div class="field"><label>Grayscale <span>${a.grayscale}%</span></label><input id="adj-g" type="range" min="0" max="100" value="${a.grayscale}" /></div>
      <button id="adj-reset" type="button" class="tb-pill full">Reset Adjustments</button>
    `;
    const bind = (id: string, key: keyof typeof a) => {
      propsContent.querySelector(id)?.addEventListener('input', (e) => {
        doc.adjustments[key] = Number((e.target as HTMLInputElement).value);
        doc.dirty = true;
        renderCanvas();
      });
    };
    bind('#adj-b', 'brightness');
    bind('#adj-c', 'contrast');
    bind('#adj-s', 'saturation');
    bind('#adj-g', 'grayscale');
    propsContent.querySelector('#adj-reset')?.addEventListener('click', () => {
      pushUndo(doc);
      doc.adjustments = { ...DEFAULT_ADJUSTMENTS };
      renderPropertiesPanel();
      renderCanvas();
    });
    return;
  }

  if (activeTool === 'resize') {
    propsContent.innerHTML = `
      <h3>Resize Image</h3>
      <div class="split-2">
        <div class="field"><label>Width (px)</label><input id="rz-w" class="control" type="number" min="1" value="${doc.width}" /></div>
        <div class="field"><label>Height (px)</label><input id="rz-h" class="control" type="number" min="1" value="${doc.height}" /></div>
      </div>
      <label style="display:flex;justify-content:space-between;font-size:12px;"><span>Lock aspect ratio</span><input id="rz-lock" type="checkbox" checked /></label>
      <div class="preset-grid">
        ${[50, 75, 100, 150].map((p) => `<button type="button" class="preset-btn" data-pct="${p}">${p}%</button>`).join('')}
      </div>
      <button id="rz-apply" type="button" class="tb-pill primary full">Apply Resize</button>
    `;
    const wIn = propsContent.querySelector('#rz-w') as HTMLInputElement;
    const hIn = propsContent.querySelector('#rz-h') as HTMLInputElement;
    const lock = propsContent.querySelector('#rz-lock') as HTMLInputElement;
    const ratio = doc.width / Math.max(1, doc.height);
    wIn.addEventListener('input', () => {
      if (lock.checked && Number(wIn.value) > 0) hIn.value = String(Math.max(1, Math.round(Number(wIn.value) / ratio)));
    });
    hIn.addEventListener('input', () => {
      if (lock.checked && Number(hIn.value) > 0) wIn.value = String(Math.max(1, Math.round(Number(hIn.value) * ratio)));
    });
    propsContent.querySelectorAll<HTMLButtonElement>('[data-pct]').forEach((b) => {
      b.addEventListener('click', () => {
        const pct = Number(b.dataset.pct) / 100;
        wIn.value = String(Math.max(1, Math.round(doc.width * pct)));
        hIn.value = String(Math.max(1, Math.round(doc.height * pct)));
      });
    });
    propsContent.querySelector('#rz-apply')?.addEventListener('click', async () => {
      const nw = Number(wIn.value);
      const nh = Number(hIn.value);
      if (nw < 1 || nh < 1) return;
      pushUndo(doc);
      const res = await resizeBaseImage(doc.baseDataUrl, nw, nh);
      doc.baseDataUrl = res.dataUrl;
      doc.width = res.width;
      doc.height = res.height;
      doc.annotations = [];
      renderThumbs();
      renderCanvas();
      showToast(`Resized to ${res.width} × ${res.height} px`);
    });
    return;
  }

  // Default Select / Padding & Frame panel
  propsContent.innerHTML = `
    <h3>Canvas &amp; Frame</h3>
    <p>Select any annotation to move or press Delete to remove it.</p>
    <div class="field"><label>Padding <span>${doc.frame.padding}px</span></label><input id="fr-pad" type="range" min="0" max="80" value="${doc.frame.padding}" /></div>
    <div class="field"><label>Corner radius <span>${doc.frame.radius}px</span></label><input id="fr-rad" type="range" min="0" max="32" value="${doc.frame.radius}" /></div>
    <div class="field"><label>Border width <span>${doc.frame.borderWidth}px</span></label><input id="fr-bw" type="range" min="0" max="12" value="${doc.frame.borderWidth}" /></div>
    <div class="split-2">
      <div class="field"><label>Bg color</label><input id="fr-bg" type="color" value="${doc.frame.bgColor}" /></div>
      <div class="field"><label>Border</label><input id="fr-bc" type="color" value="${doc.frame.borderColor}" /></div>
    </div>
    ${
      doc.selectedAnnotationId
        ? `<button id="del-ann-btn" type="button" class="tb-pill full" style="color:#fda4af;">Delete Selected</button>`
        : ''
    }
  `;
  propsContent.querySelector('#fr-pad')?.addEventListener('input', (e) => {
    doc.frame.padding = Number((e.target as HTMLInputElement).value);
    doc.dirty = true;
    renderCanvas();
  });
  propsContent.querySelector('#fr-rad')?.addEventListener('input', (e) => {
    doc.frame.radius = Number((e.target as HTMLInputElement).value);
    doc.dirty = true;
    renderCanvas();
  });
  propsContent.querySelector('#fr-bw')?.addEventListener('input', (e) => {
    doc.frame.borderWidth = Number((e.target as HTMLInputElement).value);
    doc.dirty = true;
    renderCanvas();
  });
  propsContent.querySelector('#fr-bg')?.addEventListener('input', (e) => {
    doc.frame.bgColor = (e.target as HTMLInputElement).value;
    doc.dirty = true;
    renderCanvas();
  });
  propsContent.querySelector('#fr-bc')?.addEventListener('input', (e) => {
    doc.frame.borderColor = (e.target as HTMLInputElement).value;
    doc.dirty = true;
    renderCanvas();
  });
  propsContent.querySelector('#del-ann-btn')?.addEventListener('click', deleteSelectedAnnotation);
}

function getCanvasPoint(e: MouseEvent): { x: number; y: number } {
  const rect = editorCanvas.getBoundingClientRect();
  return {
    x: ((e.clientX - rect.left) * editorCanvas.width) / Math.max(1, rect.width),
    y: ((e.clientY - rect.top) * editorCanvas.height) / Math.max(1, rect.height),
  };
}

function deleteSelectedAnnotation() {
  const doc = activeDoc();
  if (!doc || !doc.selectedAnnotationId) return;
  pushUndo(doc);
  doc.annotations = doc.annotations.filter((a) => a.id !== doc.selectedAnnotationId);
  doc.selectedAnnotationId = null;
  renderPropertiesPanel();
  renderCanvas();
}

function performUndo() {
  const doc = activeDoc();
  if (!doc || doc.undoStack.length === 0) return;
  doc.redoStack.push(cloneSnapshot(doc));
  const snap = doc.undoStack.pop()!;
  doc.baseDataUrl = snap.baseDataUrl;
  doc.width = snap.width;
  doc.height = snap.height;
  doc.annotations = snap.annotations;
  doc.adjustments = snap.adjustments;
  doc.frame = snap.frame;
  doc.selectedAnnotationId = null;
  renderThumbs();
  renderPropertiesPanel();
  renderCanvas();
}

function performRedo() {
  const doc = activeDoc();
  if (!doc || doc.redoStack.length === 0) return;
  doc.undoStack.push(cloneSnapshot(doc));
  const snap = doc.redoStack.pop()!;
  doc.baseDataUrl = snap.baseDataUrl;
  doc.width = snap.width;
  doc.height = snap.height;
  doc.annotations = snap.annotations;
  doc.adjustments = snap.adjustments;
  doc.frame = snap.frame;
  doc.selectedAnnotationId = null;
  renderThumbs();
  renderPropertiesPanel();
  renderCanvas();
}

async function resetDocument() {
  const doc = activeDoc();
  if (!doc) return;
  if (!window.confirm('Reset this image back to the original capture?')) return;
  pushUndo(doc);
  doc.baseDataUrl = doc.originalDataUrl;
  doc.width = doc.originalWidth;
  doc.height = doc.originalHeight;
  doc.annotations = [];
  doc.adjustments = { ...DEFAULT_ADJUSTMENTS };
  doc.frame = { ...DEFAULT_FRAME };
  doc.selectedAnnotationId = null;
  setTool('select');
  renderThumbs();
  renderCanvas();
  showToast('Restored original image');
}

async function applyCrop() {
  const doc = activeDoc();
  if (!doc || !cropRect || cropRect.w < 4 || cropRect.h < 4) {
    showToast('Drag to select a crop area first');
    return;
  }
  const rect = cropOverlay.getBoundingClientRect();
  const scale = doc.width / Math.max(1, rect.width);
  pushUndo(doc);
  // Flatten current edits before cropping so coordinates stay exact
  const flat = await renderCompositeCanvas(doc, false);
  const cropped = await cropDataUrl(
    flat.toDataURL('image/png'),
    { x: cropRect.x, y: cropRect.y, width: cropRect.w, height: cropRect.h, devicePixelRatio: scale },
    'png'
  );
  doc.baseDataUrl = cropped.dataUrl;
  doc.width = cropped.width;
  doc.height = cropped.height;
  doc.annotations = [];
  doc.frame = { ...DEFAULT_FRAME };
  doc.adjustments = { ...DEFAULT_ADJUSTMENTS };
  setTool('select');
  renderThumbs();
  renderCanvas();
  showToast(`Cropped to ${cropped.width} × ${cropped.height} px`);
}

async function exportActive(format?: ExportFormat) {
  const doc = activeDoc();
  if (!doc) return;
  const fmt = format ?? doc.preferredFormat;
  try {
    const composed = await renderCompositeCanvas(doc, false);
    const dataUrl = canvasToExportDataUrl(composed, fmt, doc.exportQuality);
    const base = (topFilename.value.trim() || doc.filename || 'screenly-capture').replace(/\.[a-z0-9]+$/i, '');
    const cleanDir = (prefs.downloadDir || '').replace(/[^a-zA-Z0-9_\-/]/g, '').replace(/^\/+|\/+$/g, '');
    const rawName = `${base}.${fmt}`;
    const filename = cleanDir ? `${cleanDir}/${rawName}` : rawName;
    await chrome.downloads.download({
      url: dataUrl,
      filename: filename || buildFilename(doc.mode, fmt),
      saveAs: prefs.saveAsDialog,
    });
    doc.dirty = false;
    showToast(`Saved ${rawName}`);
  } catch (err) {
    showToast(err instanceof Error ? err.message : 'Export failed');
  }
}

async function copyActive() {
  const doc = activeDoc();
  if (!doc) return;
  try {
    const composed = await renderCompositeCanvas(doc, false);
    const blob = await new Promise<Blob>((resolve, reject) => {
      composed.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG encode failed'))), 'image/png');
    });
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
    showToast('Copied to clipboard');
  } catch (err) {
    showToast(err instanceof Error ? err.message : 'Copy failed');
  }
}

// Canvas pointer interactions
editorCanvas.addEventListener('mousedown', (e) => {
  const doc = activeDoc();
  if (!doc || e.button !== 0 || isSpacePanning) {
    if (isSpacePanning) {
      isPanActive = true;
      panStart = { x: e.clientX, y: e.clientY, sl: canvasStage.scrollLeft, st: canvasStage.scrollTop };
    }
    return;
  }

  const pt = getCanvasPoint(e);

  if (activeTool === 'select') {
    const hit = [...doc.annotations].reverse().find((a) => {
      const b = getAnnotationBounds(a);
      return pt.x >= b.x - 6 && pt.x <= b.x + b.w + 6 && pt.y >= b.y - 6 && pt.y <= b.y + b.h + 6;
    });
    doc.selectedAnnotationId = hit ? hit.id : null;
    if (hit) {
      isDraggingAnn = true;
      dragOffset = { x: pt.x - hit.x1, y: pt.y - hit.y1 };
      pushUndo(doc);
    }
    renderPropertiesPanel();
    renderCanvas();
    return;
  }

  if (activeTool === 'text') {
    const rect = editorCanvas.getBoundingClientRect();
    pendingTextPt = pt;
    inlineTextInput.style.left = `${Math.max(8, Math.min(e.clientX - rect.left, rect.width - 180))}px`;
    inlineTextInput.style.top = `${Math.max(8, Math.min(e.clientY - rect.top - 14, rect.height - 40))}px`;
    inlineTextInput.value = '';
    inlineTextInput.classList.remove('hidden');
    inlineTextInput.focus();
    return;
  }

  if (activeTool === 'shape' && toolOpts.shapeKind === 'marker') {
    pushUndo(doc);
    doc.annotations.push({
      id: crypto.randomUUID(),
      kind: 'marker',
      x1: pt.x,
      y1: pt.y,
      x2: pt.x,
      y2: pt.y,
      color: toolOpts.color,
      strokeWidth: toolOpts.strokeWidth,
      opacity: 1,
      markerNumber: toolOpts.nextMarker++,
    });
    renderCanvas();
    return;
  }

  isInteracting = true;
  const kind = activeTool === 'shape' ? toolOpts.shapeKind : activeTool;
  if (kind === 'crop' || kind === 'adjust' || kind === 'resize') return;

  draftAnn = {
    id: crypto.randomUUID(),
    kind: kind as AnnotationObject['kind'],
    x1: pt.x,
    y1: pt.y,
    x2: pt.x,
    y2: pt.y,
    points: kind === 'pen' || kind === 'highlighter' ? [pt] : undefined,
    color: toolOpts.color,
    fill: toolOpts.fill,
    strokeWidth: toolOpts.strokeWidth,
    opacity: toolOpts.opacity,
    blurIntensity: toolOpts.blurIntensity,
  };
});

window.addEventListener('mousemove', (e) => {
  if (isPanActive) {
    canvasStage.scrollLeft = panStart.sl - (e.clientX - panStart.x);
    canvasStage.scrollTop = panStart.st - (e.clientY - panStart.y);
    return;
  }

  const doc = activeDoc();
  if (!doc) return;

  if (isDraggingAnn && doc.selectedAnnotationId) {
    const ann = doc.annotations.find((a) => a.id === doc.selectedAnnotationId);
    if (ann) {
      const pt = getCanvasPoint(e);
      const dx = pt.x - dragOffset.x - ann.x1;
      const dy = pt.y - dragOffset.y - ann.y1;
      ann.x1 += dx;
      ann.y1 += dy;
      ann.x2 += dx;
      ann.y2 += dy;
      if (ann.points) ann.points = ann.points.map((p) => ({ x: p.x + dx, y: p.y + dy }));
      renderCanvas();
    }
    return;
  }

  if (isInteracting && draftAnn) {
    const pt = getCanvasPoint(e);
    draftAnn.x2 = pt.x;
    draftAnn.y2 = pt.y;
    if (draftAnn.points) draftAnn.points.push(pt);
    renderCanvas();
    return;
  }

  if (activeTool === 'crop' && cropRect && isInteracting) {
    const bounds = cropOverlay.getBoundingClientRect();
    let curX = Math.max(0, Math.min(e.clientX - bounds.left, bounds.width));
    let curY = Math.max(0, Math.min(e.clientY - bounds.top, bounds.height));
    let w = Math.abs(curX - cropStart.x);
    let h = Math.abs(curY - cropStart.y);
    if (toolOpts.cropAspect !== 'free') {
      const [rw, rh] = toolOpts.cropAspect.split(':').map(Number);
      if (rw && rh) h = w * (rh / rw);
      curY = cropStart.y + (curY >= cropStart.y ? h : -h);
    }
    const x = Math.min(cropStart.x, curX);
    const y = Math.min(cropStart.y, curY);
    cropRect = { x, y, w, h };
    cropBox.style.left = `${x}px`;
    cropBox.style.top = `${y}px`;
    cropBox.style.width = `${w}px`;
    cropBox.style.height = `${h}px`;
  }
});

window.addEventListener('mouseup', () => {
  isPanActive = false;
  isDraggingAnn = false;
  if (isInteracting && draftAnn) {
    const doc = activeDoc();
    if (doc) {
      pushUndo(doc);
      doc.annotations.push(draftAnn);
      doc.selectedAnnotationId = draftAnn.id;
    }
    draftAnn = null;
    renderCanvas();
  }
  isInteracting = false;
});

cropOverlay.addEventListener('mousedown', (e) => {
  if (activeTool !== 'crop' || e.button !== 0) return;
  const bounds = cropOverlay.getBoundingClientRect();
  isInteracting = true;
  cropStart = { x: e.clientX - bounds.left, y: e.clientY - bounds.top };
  cropRect = { x: cropStart.x, y: cropStart.y, w: 0, h: 0 };
  cropBox.style.display = 'block';
});

inlineTextInput.addEventListener('keydown', (e) => {
  const doc = activeDoc();
  if (e.key === 'Enter' && pendingTextPt && doc) {
    const val = inlineTextInput.value.trim();
    if (val) {
      pushUndo(doc);
      doc.annotations.push({
        id: crypto.randomUUID(),
        kind: 'text',
        x1: pendingTextPt.x,
        y1: pendingTextPt.y,
        x2: pendingTextPt.x,
        y2: pendingTextPt.y,
        color: toolOpts.color,
        bgColor: 'rgba(11, 17, 32, 0.72)',
        strokeWidth: 1,
        opacity: toolOpts.opacity,
        text: val,
        fontSize: toolOpts.fontSize,
        fontFamily: toolOpts.fontFamily,
        bold: toolOpts.bold,
        italic: toolOpts.italic,
        underline: toolOpts.underline,
      });
      renderCanvas();
    }
    inlineTextInput.classList.add('hidden');
    pendingTextPt = null;
  } else if (e.key === 'Escape') {
    inlineTextInput.classList.add('hidden');
    pendingTextPt = null;
  }
});

// Toolbar bindings
document.querySelectorAll<HTMLButtonElement>('.tool-btn[data-tool]').forEach((btn) => {
  btn.addEventListener('click', () => setTool(btn.dataset.tool as EditorTool));
});
$('collapse-rail-btn').addEventListener('click', () => leftRail.classList.toggle('collapsed'));
$('quick-crop-btn').addEventListener('click', () => setTool('crop'));
$('quick-annotate-btn').addEventListener('click', () => setTool('pen'));
undoBtn.addEventListener('click', performUndo);
redoBtn.addEventListener('click', performRedo);
$('copy-btn').addEventListener('click', copyActive);
$('settings-btn').addEventListener('click', () => chrome.tabs.create({ url: chrome.runtime.getURL('src/settings/settings.html') }));
topFilename.addEventListener('input', () => {
  const doc = activeDoc();
  if (doc) doc.filename = topFilename.value;
});

// Dropdown helpers
const bindDropdown = (btnId: string, menuId: string) => {
  const btn = $(btnId);
  const menu = $(menuId);
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    document.querySelectorAll('.menu-popover').forEach((m) => { if (m !== menu) m.classList.add('hidden'); });
    menu.classList.toggle('hidden');
  });
};
bindDropdown('tools-menu-btn', 'tools-menu');
bindDropdown('save-menu-btn', 'save-menu');
bindDropdown('more-menu-btn', 'more-menu');
document.addEventListener('click', () => document.querySelectorAll('.menu-popover').forEach((m) => m.classList.add('hidden')));

document.querySelectorAll<HTMLButtonElement>('[data-export]').forEach((b) => {
  b.addEventListener('click', () => exportActive(b.dataset.export as ExportFormat));
});

document.querySelectorAll<HTMLButtonElement>('[data-quick]').forEach((b) => {
  b.addEventListener('click', async () => {
    const doc = activeDoc();
    const act = b.dataset.quick;
    if (act === 'converter') {
      chrome.tabs.create({ url: chrome.runtime.getURL('src/convert/convert.html?category=images') });
      return;
    }
    if (act === 'eyedropper') {
      const ED = (window as unknown as { EyeDropper?: new () => { open: () => Promise<{ sRGBHex: string }> } }).EyeDropper;
      if (!ED) return showToast('EyeDropper not supported in this browser.');
      try {
        const res = await new ED().open();
        await navigator.clipboard.writeText(res.sRGBHex);
        toolOpts.color = res.sRGBHex;
        showToast(`Picked ${res.sRGBHex} (copied)`);
      } catch { /* cancelled */ }
      return;
    }
    if (!doc) return;
    if (act === 'reset') return resetDocument();
    if (act === 'rotate90' || act === 'flipH' || act === 'flipV') {
      pushUndo(doc);
      const res = await transformBaseImage(doc.baseDataUrl, act);
      doc.baseDataUrl = res.dataUrl;
      doc.width = res.width;
      doc.height = res.height;
      doc.annotations = [];
      renderThumbs();
      renderCanvas();
    }
  });
});

// Export panel controls
expFormat.addEventListener('change', () => {
  const doc = activeDoc();
  if (!doc) return;
  doc.preferredFormat = expFormat.value as ExportFormat;
  syncExportControls();
});
expQuality.addEventListener('input', () => {
  const doc = activeDoc();
  if (!doc) return;
  doc.exportQuality = Number(expQuality.value);
  syncExportControls();
});
expPdfSize.addEventListener('change', () => {
  const doc = activeDoc();
  if (doc) doc.pdfPaperSize = expPdfSize.value as PdfPaperSize;
});
expPdfOrient.addEventListener('change', () => {
  const doc = activeDoc();
  if (doc) doc.pdfOrientation = expPdfOrient.value as 'portrait' | 'landscape';
});
$('exp-save-btn').addEventListener('click', () => exportActive());

// Bottom bar controls
$('add-img-btn').addEventListener('click', () => addImgInput.click());
addImgInput.addEventListener('change', async () => {
  if (!addImgInput.files) return;
  for (const file of Array.from(addImgInput.files)) {
    const dataUrl = await new Promise<string>((resolve) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result));
      r.readAsDataURL(file);
    });
    const img = await loadHtmlImage(dataUrl);
    const id = crypto.randomUUID();
    docs.push({
      id,
      filename: file.name.replace(/\.[a-z0-9]+$/i, ''),
      mode: 'image',
      originalDataUrl: dataUrl,
      originalWidth: img.naturalWidth,
      originalHeight: img.naturalHeight,
      baseDataUrl: dataUrl,
      width: img.naturalWidth,
      height: img.naturalHeight,
      annotations: [],
      adjustments: { ...DEFAULT_ADJUSTMENTS },
      frame: { ...DEFAULT_FRAME },
      undoStack: [],
      redoStack: [],
      selectedAnnotationId: null,
      dirty: false,
      preferredFormat: prefs.defaultFormat,
      pdfPaperSize: prefs.pdfPaperSize,
      pdfOrientation: prefs.pdfOrientation,
      exportQuality: prefs.jpegQuality,
    });
    activeDocId = id;
  }
  addImgInput.value = '';
  renderThumbs();
  renderCanvas();
});

$('zoom-in-btn').addEventListener('click', () => { zoomPct = zoomPct === null ? 100 : Math.min(300, zoomPct + 25); syncZoom(); });
$('zoom-out-btn').addEventListener('click', () => { if (zoomPct === null) zoomPct = 75; else if (zoomPct <= 50) zoomPct = null; else zoomPct -= 25; syncZoom(); });
zoomFitBtn.addEventListener('click', () => { zoomPct = null; syncZoom(); });
zoom100Btn.addEventListener('click', () => { zoomPct = 100; syncZoom(); });

$('compare-btn').addEventListener('click', () => {
  const doc = activeDoc();
  if (!doc) return;
  comparing = !comparing;
  beforeImg.src = doc.originalDataUrl;
  beforeImg.classList.toggle('hidden', !comparing);
  compareBadge.classList.toggle('hidden', !comparing);
});
$('fullscreen-btn').addEventListener('click', () => {
  if (!document.fullscreenElement) document.documentElement.requestFullscreen?.();
  else document.exitFullscreen?.();
});
$('panel-toggle-btn').addEventListener('click', () => rightPanel.classList.toggle('hidden'));
$('toggle-left-btn').addEventListener('click', () => leftRail.classList.toggle('collapsed'));
$('toggle-right-btn').addEventListener('click', () => rightPanel.classList.toggle('hidden'));
$('toggle-theme-btn').addEventListener('click', async () => {
  const next = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
  document.documentElement.dataset.theme = next;
  await chrome.storage.local.set({ theme: next });
});

async function openHistoryDrawer() {
  historyDrawer.classList.remove('hidden');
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
      addPayloadAsTab(item);
      historyDrawer.classList.add('hidden');
    });
    historyList.appendChild(btn);
  }
}

$('open-history-btn').addEventListener('click', openHistoryDrawer);
$('close-history-btn').addEventListener('click', () => historyDrawer.classList.add('hidden'));

function addPayloadAsTab(payload: PreviewPayload) {
  const existing = docs.find((d) => d.id === payload.id);
  if (existing) {
    activeDocId = existing.id;
  } else {
    docs.push({
      id: payload.id,
      filename: `screenly-${payload.mode}-${payload.id.slice(0, 6)}`,
      mode: payload.mode,
      originalDataUrl: payload.dataUrl,
      originalWidth: payload.width,
      originalHeight: payload.height,
      baseDataUrl: payload.dataUrl,
      width: payload.width,
      height: payload.height,
      annotations: [],
      adjustments: { ...DEFAULT_ADJUSTMENTS },
      frame: { ...DEFAULT_FRAME },
      undoStack: [],
      redoStack: [],
      selectedAnnotationId: null,
      dirty: false,
      preferredFormat: payload.preferredFormat || prefs.defaultFormat,
      pdfPaperSize: prefs.pdfPaperSize,
      pdfOrientation: prefs.pdfOrientation,
      exportQuality: prefs.jpegQuality,
    });
    activeDocId = payload.id;
  }
  renderThumbs();
  renderPropertiesPanel();
  renderCanvas();
}

// Keyboard shortcuts (never override text inputs)
window.addEventListener('keydown', (e) => {
  const tag = (e.target as HTMLElement)?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

  if (e.code === 'Space') {
    isSpacePanning = true;
    canvasStage.classList.add('panning');
    return;
  }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
    e.preventDefault();
    if (e.shiftKey) performRedo();
    else performUndo();
    return;
  }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
    e.preventDefault();
    exportActive();
    return;
  }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c') {
    copyActive();
    return;
  }
  if (e.key === 'Delete' || e.key === 'Backspace') {
    deleteSelectedAnnotation();
    return;
  }
  if (e.key === 'Escape') {
    setTool('select');
    return;
  }
  if (e.key === '+' || e.key === '=') {
    zoomPct = zoomPct === null ? 100 : Math.min(300, zoomPct + 25);
    syncZoom();
  } else if (e.key === '-') {
    if (zoomPct === null) zoomPct = 75;
    else if (zoomPct <= 50) zoomPct = null;
    else zoomPct -= 25;
    syncZoom();
  }
});
window.addEventListener('keyup', (e) => {
  if (e.code === 'Space') {
    isSpacePanning = false;
    isPanActive = false;
    canvasStage.classList.remove('panning');
  }
});

window.addEventListener('beforeunload', (e) => {
  if (docs.some((d) => d.dirty)) {
    e.preventDefault();
    e.returnValue = '';
  }
});

window.addEventListener('resize', () => {
  if (zoomPct === null) syncZoom();
});

async function init() {
  const storedPrefs = await chrome.storage.local.get(DEFAULT_PREFERENCES);
  prefs = { ...DEFAULT_PREFERENCES, ...(storedPrefs as Partial<UserPreferences>) };
  document.documentElement.dataset.theme = prefs.theme;
  toolOpts.color = prefs.annotationColor;
  toolOpts.strokeWidth = prefs.penThickness;
  toolOpts.blurIntensity = prefs.blurIntensity;

  const params = new URLSearchParams(window.location.search);
  const id = params.get('id');
  const showHistory = params.get('history') === '1';
  const startTool = params.get('tool') as EditorTool | null;

  if (id) {
    const key = `preview:${id}`;
    const stored = await chrome.storage.session.get(key);
    const payload = stored[key] as PreviewPayload | undefined;
    if (payload) {
      addPayloadAsTab(payload);
    }
  }

  if (startTool) {
    setTool(startTool);
  } else {
    renderPropertiesPanel();
  }
  if (showHistory) await openHistoryDrawer();
}

init();
