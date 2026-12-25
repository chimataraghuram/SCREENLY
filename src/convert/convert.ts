import {
  CONVERT_CATEGORIES,
  FILE_SIZE_LIMITS,
  detectFile,
  formatFileSize,
  getCompatibleOutputs,
  type ConvertCategory,
  type DetectedFileInfo,
  type OutputFormatOption,
} from '../converter/registry';
import { bundleOutputsAsZip, type ConvertedOutput } from '../converter/zip';
import { convertImageFile, convertImagesToSinglePptx } from '../converter/engines/images';
import { convertDocumentFile } from '../converter/engines/documents';
import { processPdfFiles } from '../converter/engines/pdf';
import { convertSpreadsheetFile, getSheetNames } from '../converter/engines/spreadsheets';

interface QueueItem {
  id: string;
  file: File;
  info: DetectedFileInfo;
  previewUrl: string | null;
}

const catTabsEl = document.getElementById('category-tabs') as HTMLElement;
const dropzone = document.getElementById('dropzone') as HTMLDivElement;
const fileInput = document.getElementById('file-input') as HTMLInputElement;
const uploadBtn = document.getElementById('upload-btn') as HTMLButtonElement;
const urlBtn = document.getElementById('url-btn') as HTMLButtonElement;
const urlRow = document.getElementById('url-row') as HTMLDivElement;
const urlInput = document.getElementById('url-input') as HTMLInputElement;
const urlFetchBtn = document.getElementById('url-fetch-btn') as HTMLButtonElement;
const addMoreBtn = document.getElementById('add-more-btn') as HTMLButtonElement;
const clearFilesBtn = document.getElementById('clear-files-btn') as HTMLButtonElement;
const fileListWrap = document.getElementById('file-list-wrap') as HTMLDivElement;
const fileCountEl = document.getElementById('file-count') as HTMLSpanElement;
const fileListEl = document.getElementById('file-list') as HTMLDivElement;
const detectedBadge = document.getElementById('detected-badge') as HTMLSpanElement;
const outputGrid = document.getElementById('output-grid') as HTMLDivElement;
const engineNote = document.getElementById('engine-note') as HTMLParagraphElement;
const formatSettingsEl = document.getElementById('format-settings') as HTMLDivElement;
const convertBtn = document.getElementById('convert-btn') as HTMLButtonElement;
const progressBlock = document.getElementById('progress-block') as HTMLDivElement;
const progressLabel = document.getElementById('progress-label') as HTMLSpanElement;
const progressFill = document.getElementById('progress-fill') as HTMLDivElement;
const cancelBtn = document.getElementById('cancel-btn') as HTMLButtonElement;
const resultsBlock = document.getElementById('results-block') as HTMLDivElement;
const resultsList = document.getElementById('results-list') as HTMLDivElement;
const zipBtn = document.getElementById('zip-btn') as HTMLButtonElement;
const resetBtn = document.getElementById('reset-btn') as HTMLButtonElement;
const themeBtn = document.getElementById('theme-btn') as HTMLButtonElement;
const settingsBtn = document.getElementById('settings-btn') as HTMLButtonElement;
const toastEl = document.getElementById('toast') as HTMLDivElement;

let activeCategory: ConvertCategory = 'images';
let queue: QueueItem[] = [];
let selectedOutput: OutputFormatOption | null = null;
let convertedOutputs: ConvertedOutput[] = [];
let sheetNames: string[] = [];
let cancelRequested = false;
let toastTimer: number | undefined;

// Format-specific settings state
const imgSettings = { quality: 0.92, width: '', height: '', keepAspect: true, bg: '#ffffff', combinePptx: true };
const docSettings = { pageSize: 'a4' as 'a4' | 'letter', orientation: 'portrait' as 'portrait' | 'landscape', marginPt: 40 };
const pdfSettings = { pageRange: '', rotationDeg: 90 as 0 | 90 | 180 | 270 };
const sheetSettings = { sheetIndex: 0, csvDelimiter: ',' as ',' | ';' | '\t' | '|', includeHeaders: true, orientation: 'landscape' as 'portrait' | 'landscape' };

function showToast(msg: string) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toastEl.classList.remove('show'), 2800);
}

function triggerDownload(output: ConvertedOutput) {
  const url = URL.createObjectURL(output.blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = output.filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function renderCategoryTabs() {
  catTabsEl.innerHTML = '';
  for (const cat of CONVERT_CATEGORIES) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `cat-tab${cat.id === activeCategory ? ' active' : ''}`;
    btn.textContent = cat.label;
    btn.addEventListener('click', () => {
      activeCategory = cat.id;
      selectedOutput = null;
      renderAll();
    });
    catTabsEl.appendChild(btn);
  }
}

function cleanupPreviews() {
  for (const item of queue) {
    if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
  }
}

async function addFiles(files: File[]) {
  if (files.length === 0) return;
  for (const file of files) {
    const info = await detectFile(file);
    const limit = FILE_SIZE_LIMITS[info.category];
    if (file.size > limit) {
      showToast(`"${file.name}" exceeds ${formatFileSize(limit)} local limit for ${info.category}.`);
      continue;
    }
    const previewUrl =
      info.category === 'images' && !['heic', 'tiff', 'tif'].includes(info.ext)
        ? URL.createObjectURL(file)
        : null;
    queue.push({ id: crypto.randomUUID(), file, info, previewUrl });
    if (queue.length === 1) {
      activeCategory = info.category;
    }
  }

  if (queue.length > 0 && activeCategory === 'spreadsheets') {
    try {
      sheetNames = await getSheetNames(queue[0].file);
      sheetSettings.sheetIndex = 0;
    } catch {
      sheetNames = [];
    }
  }

  selectedOutput = null;
  resultsBlock.classList.add('hidden');
  renderAll();
}

async function fetchFromUrl(rawUrl: string) {
  const url = rawUrl.trim();
  if (!/^https?:\/\//i.test(url)) {
    showToast('Enter a valid http:// or https:// URL.');
    return;
  }
  try {
    showToast('Fetching remote URL (network request)…');
    const resp = await fetch(url);
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const blob = await resp.blob();
    const fallbackName = url.split('?')[0].split('/').pop() || 'imported-file';
    const file = new File([blob], fallbackName, { type: blob.type });
    await addFiles([file]);
    urlRow.classList.add('hidden');
    urlInput.value = '';
  } catch (err) {
    showToast(err instanceof Error ? `Failed to fetch URL: ${err.message}` : 'URL fetch failed');
  }
}

function renderFileList() {
  fileCountEl.textContent = String(queue.length);
  fileListWrap.classList.toggle('hidden', queue.length === 0);
  fileListEl.innerHTML = '';

  queue.forEach((item, idx) => {
    const row = document.createElement('div');
    row.className = 'file-item';

    const thumb = item.previewUrl
      ? `<img class="file-thumb" src="${item.previewUrl}" alt="" />`
      : `<div class="file-thumb">${item.info.ext.toUpperCase()}</div>`;

    const sig = item.info.signatureMatch ? ` · ${item.info.signatureMatch}` : '';
    row.innerHTML = `
      ${thumb}
      <div class="file-meta">
        <strong>${item.info.name}</strong>
        <small>${item.info.ext.toUpperCase()} · ${formatFileSize(item.info.size)} · ${item.info.category}${sig}</small>
      </div>
      <div class="file-controls">
        <button class="mini-btn" data-act="up" title="Move up" ${idx === 0 ? 'disabled' : ''}>↑</button>
        <button class="mini-btn" data-act="down" title="Move down" ${idx === queue.length - 1 ? 'disabled' : ''}>↓</button>
        <button class="mini-btn" data-act="rm" title="Remove">✕</button>
      </div>
    `;

    row.querySelector('[data-act="up"]')?.addEventListener('click', () => {
      if (idx > 0) {
        [queue[idx - 1], queue[idx]] = [queue[idx], queue[idx - 1]];
        renderFileList();
      }
    });
    row.querySelector('[data-act="down"]')?.addEventListener('click', () => {
      if (idx < queue.length - 1) {
        [queue[idx + 1], queue[idx]] = [queue[idx], queue[idx + 1]];
        renderFileList();
      }
    });
    row.querySelector('[data-act="rm"]')?.addEventListener('click', () => {
      if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
      queue.splice(idx, 1);
      selectedOutput = null;
      renderAll();
    });

    fileListEl.appendChild(row);
  });
}

function renderOutputs() {
  const sampleExt = queue[0]?.info.ext ?? (activeCategory === 'documents' ? 'txt' : activeCategory === 'spreadsheets' ? 'xlsx' : 'png');
  const options = getCompatibleOutputs(activeCategory, sampleExt);

  detectedBadge.textContent =
    queue.length > 0 ? `${queue[0].info.ext.toUpperCase()} detected` : `${activeCategory} mode`;

  if (!selectedOutput || !options.some((o) => o.id === selectedOutput?.id && o.supported)) {
    selectedOutput = options.find((o) => o.supported) ?? null;
  }

  outputGrid.innerHTML = '';
  for (const opt of options) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `fmt-tile${opt.id === selectedOutput?.id ? ' active' : ''}`;
    btn.disabled = !opt.supported;
    btn.innerHTML = `<span>${opt.label}</span><small>${opt.supported ? opt.engine : 'Planned'}</small>`;
    if (opt.note) btn.title = opt.note;
    btn.addEventListener('click', () => {
      selectedOutput = opt;
      renderOutputs();
      renderSettings();
      updateConvertButton();
    });
    outputGrid.appendChild(btn);
  }

  if (selectedOutput) {
    engineNote.textContent = `Local engine: ${selectedOutput.engine}. No files leave your device.`;
  } else {
    engineNote.textContent =
      activeCategory === 'media'
        ? 'FFmpeg WebAssembly transcoding is planned for a future release.'
        : activeCategory === 'presentations'
          ? 'Faithful PPTX/ODP rendering is planned. Tip: select Images → PPTX to build slides locally.'
          : 'No local conversion engine is currently enabled for this input format.';
  }
}

function renderSettings() {
  formatSettingsEl.innerHTML = '';
  if (!selectedOutput) {
    formatSettingsEl.innerHTML = `<p class="muted">Select a supported file and output format to configure options.</p>`;
    return;
  }

  if (activeCategory === 'images') {
    formatSettingsEl.innerHTML = `
      <div class="field-row">
        <label>Quality (<span id="q-val">${Math.round(imgSettings.quality * 100)}%</span>)</label>
        <input id="opt-quality" type="range" min="0.1" max="1" step="0.02" value="${imgSettings.quality}" />
      </div>
      <div class="field-row">
        <label>Width (px, optional)</label>
        <input id="opt-width" type="number" min="1" placeholder="Auto" value="${imgSettings.width}" />
      </div>
      <div class="field-row">
        <label>Height (px, optional)</label>
        <input id="opt-height" type="number" min="1" placeholder="Auto" value="${imgSettings.height}" />
      </div>
      <div class="field-row">
        <label>Keep aspect ratio</label>
        <input id="opt-aspect" type="checkbox" ${imgSettings.keepAspect ? 'checked' : ''} />
      </div>
      <div class="field-row">
        <label>Background (JPG/BMP)</label>
        <input id="opt-bg" type="color" value="${imgSettings.bg}" />
      </div>
      ${
        selectedOutput.id === 'pptx' && queue.length > 1
          ? `<div class="field-row"><label>Combine into 1 deck</label><input id="opt-combine" type="checkbox" ${imgSettings.combinePptx ? 'checked' : ''} /></div>`
          : ''
      }
    `;
    formatSettingsEl.querySelector('#opt-quality')?.addEventListener('input', (e) => {
      imgSettings.quality = Number((e.target as HTMLInputElement).value);
      (formatSettingsEl.querySelector('#q-val') as HTMLSpanElement).textContent = `${Math.round(imgSettings.quality * 100)}%`;
    });
    formatSettingsEl.querySelector('#opt-width')?.addEventListener('change', (e) => {
      imgSettings.width = (e.target as HTMLInputElement).value;
    });
    formatSettingsEl.querySelector('#opt-height')?.addEventListener('change', (e) => {
      imgSettings.height = (e.target as HTMLInputElement).value;
    });
    formatSettingsEl.querySelector('#opt-aspect')?.addEventListener('change', (e) => {
      imgSettings.keepAspect = (e.target as HTMLInputElement).checked;
    });
    formatSettingsEl.querySelector('#opt-bg')?.addEventListener('input', (e) => {
      imgSettings.bg = (e.target as HTMLInputElement).value;
    });
    formatSettingsEl.querySelector('#opt-combine')?.addEventListener('change', (e) => {
      imgSettings.combinePptx = (e.target as HTMLInputElement).checked;
    });
    return;
  }

  if (activeCategory === 'documents') {
    formatSettingsEl.innerHTML = `
      <div class="field-row">
        <label>Page size</label>
        <select id="opt-pagesize">
          <option value="a4" ${docSettings.pageSize === 'a4' ? 'selected' : ''}>A4</option>
          <option value="letter" ${docSettings.pageSize === 'letter' ? 'selected' : ''}>US Letter</option>
        </select>
      </div>
      <div class="field-row">
        <label>Orientation</label>
        <select id="opt-orient">
          <option value="portrait" ${docSettings.orientation === 'portrait' ? 'selected' : ''}>Portrait</option>
          <option value="landscape" ${docSettings.orientation === 'landscape' ? 'selected' : ''}>Landscape</option>
        </select>
      </div>
      <div class="field-row">
        <label>Margins (pt)</label>
        <input id="opt-margin" type="number" min="18" max="96" value="${docSettings.marginPt}" />
      </div>
    `;
    formatSettingsEl.querySelector('#opt-pagesize')?.addEventListener('change', (e) => {
      docSettings.pageSize = (e.target as HTMLSelectElement).value as 'a4' | 'letter';
    });
    formatSettingsEl.querySelector('#opt-orient')?.addEventListener('change', (e) => {
      docSettings.orientation = (e.target as HTMLSelectElement).value as 'portrait' | 'landscape';
    });
    formatSettingsEl.querySelector('#opt-margin')?.addEventListener('change', (e) => {
      docSettings.marginPt = Number((e.target as HTMLInputElement).value) || 40;
    });
    return;
  }

  if (activeCategory === 'pdf') {
    formatSettingsEl.innerHTML = `
      ${
        selectedOutput.id === 'pdf-split' || selectedOutput.id === 'pdf-rotate'
          ? `<div class="field-row"><label>Pages (e.g. 1,3-5)</label><input id="opt-range" type="text" placeholder="All pages" value="${pdfSettings.pageRange}" /></div>`
          : ''
      }
      ${
        selectedOutput.id === 'pdf-rotate'
          ? `<div class="field-row"><label>Rotation</label><select id="opt-rot"><option value="90" ${pdfSettings.rotationDeg === 90 ? 'selected' : ''}>90° CW</option><option value="180" ${pdfSettings.rotationDeg === 180 ? 'selected' : ''}>180°</option><option value="270" ${pdfSettings.rotationDeg === 270 ? 'selected' : ''}>270° CW</option></select></div>`
          : ''
      }
      ${
        selectedOutput.id === 'pdf-merge'
          ? `<p class="muted">Reorder PDFs on the left before merging.</p>`
          : ''
      }
      ${
        selectedOutput.id === 'pdf-compress'
          ? `<p class="muted">Re-saves your PDF locally with compressed object streams to reduce clutter.</p>`
          : ''
      }
    `;
    formatSettingsEl.querySelector('#opt-range')?.addEventListener('change', (e) => {
      pdfSettings.pageRange = (e.target as HTMLInputElement).value;
    });
    formatSettingsEl.querySelector('#opt-rot')?.addEventListener('change', (e) => {
      pdfSettings.rotationDeg = Number((e.target as HTMLSelectElement).value) as 0 | 90 | 180 | 270;
    });
    return;
  }

  if (activeCategory === 'spreadsheets') {
    const sheetOpts =
      sheetNames.length > 0
        ? sheetNames
            .map((name, i) => `<option value="${i}" ${i === sheetSettings.sheetIndex ? 'selected' : ''}>${name}</option>`)
            .join('')
        : '<option value="0">Sheet 1</option>';
    formatSettingsEl.innerHTML = `
      <div class="field-row">
        <label>Worksheet</label>
        <select id="opt-sheet">${sheetOpts}</select>
      </div>
      <div class="field-row">
        <label>CSV delimiter</label>
        <select id="opt-delim">
          <option value="," ${sheetSettings.csvDelimiter === ',' ? 'selected' : ''}>Comma (,)</option>
          <option value=";" ${sheetSettings.csvDelimiter === ';' ? 'selected' : ''}>Semicolon (;)</option>
          <option value="|" ${sheetSettings.csvDelimiter === '|' ? 'selected' : ''}>Pipe (|)</option>
        </select>
      </div>
      <div class="field-row">
        <label>Include headers</label>
        <input id="opt-headers" type="checkbox" ${sheetSettings.includeHeaders ? 'checked' : ''} />
      </div>
      <div class="field-row">
        <label>PDF orientation</label>
        <select id="opt-so">
          <option value="landscape" ${sheetSettings.orientation === 'landscape' ? 'selected' : ''}>Landscape</option>
          <option value="portrait" ${sheetSettings.orientation === 'portrait' ? 'selected' : ''}>Portrait</option>
        </select>
      </div>
    `;
    formatSettingsEl.querySelector('#opt-sheet')?.addEventListener('change', (e) => {
      sheetSettings.sheetIndex = Number((e.target as HTMLSelectElement).value);
    });
    formatSettingsEl.querySelector('#opt-delim')?.addEventListener('change', (e) => {
      sheetSettings.csvDelimiter = (e.target as HTMLSelectElement).value as ',' | ';' | '\t' | '|';
    });
    formatSettingsEl.querySelector('#opt-headers')?.addEventListener('change', (e) => {
      sheetSettings.includeHeaders = (e.target as HTMLInputElement).checked;
    });
    formatSettingsEl.querySelector('#opt-so')?.addEventListener('change', (e) => {
      sheetSettings.orientation = (e.target as HTMLSelectElement).value as 'portrait' | 'landscape';
    });
  }
}

function updateConvertButton() {
  convertBtn.disabled = queue.length === 0 || !selectedOutput || !selectedOutput.supported;
}

function renderAll() {
  renderCategoryTabs();
  renderFileList();
  renderOutputs();
  renderSettings();
  updateConvertButton();
}

async function runConversion() {
  if (queue.length === 0 || !selectedOutput) return;
  cancelRequested = false;
  convertedOutputs = [];
  progressBlock.classList.remove('hidden');
  resultsBlock.classList.add('hidden');
  convertBtn.disabled = true;
  progressFill.style.width = '5%';

  try {
    if (activeCategory === 'pdf') {
      progressLabel.textContent = `Processing PDF (${selectedOutput.label})…`;
      progressFill.style.width = '50%';
      const out = await processPdfFiles(
        queue.map((q) => q.file),
        {
          operation: selectedOutput.id as 'pdf-merge' | 'pdf-split' | 'pdf-rotate' | 'pdf-compress',
          pageRange: pdfSettings.pageRange,
          rotationDeg: pdfSettings.rotationDeg,
        }
      );
      if (!cancelRequested) convertedOutputs.push(out);
    } else if (activeCategory === 'images' && selectedOutput.id === 'pptx' && imgSettings.combinePptx && queue.length > 1) {
      progressLabel.textContent = `Building PPTX deck (${queue.length} slides)…`;
      progressFill.style.width = '50%';
      const out = await convertImagesToSinglePptx(
        queue.map((q) => q.file),
        {
          quality: imgSettings.quality,
          width: imgSettings.width ? Number(imgSettings.width) : undefined,
          height: imgSettings.height ? Number(imgSettings.height) : undefined,
          keepAspect: imgSettings.keepAspect,
          backgroundColor: imgSettings.bg,
        }
      );
      if (!cancelRequested) convertedOutputs.push(out);
    } else {
      for (let i = 0; i < queue.length; i++) {
        if (cancelRequested) break;
        const item = queue[i];
        progressLabel.textContent = `Converting ${i + 1}/${queue.length}: ${item.info.name}`;
        progressFill.style.width = `${Math.round(((i + 0.5) / queue.length) * 100)}%`;

        if (activeCategory === 'images') {
          convertedOutputs.push(
            await convertImageFile(item.file, {
              outputFormat: selectedOutput.id as 'png' | 'jpg' | 'webp' | 'bmp' | 'ico' | 'pdf' | 'pptx',
              quality: imgSettings.quality,
              width: imgSettings.width ? Number(imgSettings.width) : undefined,
              height: imgSettings.height ? Number(imgSettings.height) : undefined,
              keepAspect: imgSettings.keepAspect,
              backgroundColor: imgSettings.bg,
            })
          );
        } else if (activeCategory === 'documents') {
          convertedOutputs.push(
            await convertDocumentFile(item.file, item.info.ext, {
              outputFormat: selectedOutput.id as 'txt' | 'html' | 'md' | 'pdf',
              pageSize: docSettings.pageSize,
              orientation: docSettings.orientation,
              marginPt: docSettings.marginPt,
            })
          );
        } else if (activeCategory === 'spreadsheets') {
          convertedOutputs.push(
            await convertSpreadsheetFile(item.file, {
              outputFormat: selectedOutput.id as 'xlsx' | 'xls' | 'csv' | 'tsv' | 'ods' | 'json' | 'html' | 'pdf',
              sheetIndex: sheetSettings.sheetIndex,
              csvDelimiter: sheetSettings.csvDelimiter,
              includeHeaders: sheetSettings.includeHeaders,
              orientation: sheetSettings.orientation,
            })
          );
        }
      }
    }

    progressFill.style.width = '100%';
    if (cancelRequested) {
      showToast('Conversion cancelled.');
      return;
    }

    resultsList.innerHTML = '';
    for (const out of convertedOutputs) {
      const row = document.createElement('div');
      row.className = 'result-item';
      row.innerHTML = `<span>✓ ${out.filename} (${formatFileSize(out.blob.size)})</span><button class="btn pill primary" type="button">Download</button>`;
      row.querySelector('button')?.addEventListener('click', () => triggerDownload(out));
      resultsList.appendChild(row);
    }
    zipBtn.classList.toggle('hidden', convertedOutputs.length < 2);
    resultsBlock.classList.remove('hidden');
    showToast(`Converted ${convertedOutputs.length} file${convertedOutputs.length === 1 ? '' : 's'} locally!`);
  } catch (err) {
    showToast(err instanceof Error ? err.message : 'Conversion failed.');
  } finally {
    progressBlock.classList.add('hidden');
    updateConvertButton();
  }
}

// Event bindings
uploadBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  fileInput.click();
});
addMoreBtn.addEventListener('click', () => fileInput.click());
fileInput.addEventListener('change', () => {
  if (fileInput.files) addFiles(Array.from(fileInput.files));
  fileInput.value = '';
});
urlBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  urlRow.classList.toggle('hidden');
  if (!urlRow.classList.contains('hidden')) urlInput.focus();
});
urlFetchBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  fetchFromUrl(urlInput.value);
});
dropzone.addEventListener('click', (e) => {
  if (e.target === dropzone) fileInput.click();
});
dropzone.addEventListener('dragover', (e) => {
  e.preventDefault();
  dropzone.classList.add('drag-over');
});
dropzone.addEventListener('dragleave', () => dropzone.classList.remove('drag-over'));
dropzone.addEventListener('drop', (e) => {
  e.preventDefault();
  dropzone.classList.remove('drag-over');
  if (e.dataTransfer?.files) addFiles(Array.from(e.dataTransfer.files));
});
window.addEventListener('paste', (e) => {
  const files = e.clipboardData?.files;
  if (files && files.length > 0) {
    e.preventDefault();
    addFiles(Array.from(files));
  }
});
clearFilesBtn.addEventListener('click', () => {
  cleanupPreviews();
  queue = [];
  selectedOutput = null;
  resultsBlock.classList.add('hidden');
  renderAll();
});
resetBtn.addEventListener('click', () => {
  cleanupPreviews();
  queue = [];
  convertedOutputs = [];
  selectedOutput = null;
  resultsBlock.classList.add('hidden');
  renderAll();
});
cancelBtn.addEventListener('click', () => {
  cancelRequested = true;
});
convertBtn.addEventListener('click', runConversion);
zipBtn.addEventListener('click', async () => {
  if (convertedOutputs.length < 2) return;
  try {
    const zip = await bundleOutputsAsZip(convertedOutputs);
    triggerDownload(zip);
  } catch (err) {
    showToast(err instanceof Error ? err.message : 'ZIP creation failed.');
  }
});
settingsBtn.addEventListener('click', () => {
  chrome.tabs.create({ url: chrome.runtime.getURL('src/settings/settings.html') });
});
themeBtn.addEventListener('click', () => {
  const root = document.documentElement;
  const cur = root.dataset.theme || 'dark';
  const next = cur === 'dark' ? 'light' : cur === 'light' ? 'system' : 'dark';
  root.dataset.theme = next;
  showToast(`Theme: ${next}`);
});

async function init() {
  const params = new URLSearchParams(window.location.search);
  const cat = params.get('category') as ConvertCategory | null;
  if (cat && CONVERT_CATEGORIES.some((c) => c.id === cat)) {
    activeCategory = cat;
  }

  const jobId = params.get('job');
  if (jobId) {
    const key = `convert:${jobId}`;
    const stored = await chrome.storage.session.get(key);
    const job = stored[key] as
      | { category?: ConvertCategory; remoteUrl?: string; stagedFiles?: Array<{ name: string; type: string; dataUrl: string }> }
      | undefined;
    if (job) {
      await chrome.storage.session.remove(key);
      if (job.stagedFiles && job.stagedFiles.length > 0) {
        const files: File[] = [];
        for (const sf of job.stagedFiles) {
          const blob = await (await fetch(sf.dataUrl)).blob();
          files.push(new File([blob], sf.name, { type: sf.type || blob.type }));
        }
        await addFiles(files);
      } else if (job.remoteUrl) {
        await fetchFromUrl(job.remoteUrl);
      }
    }
  }

  renderAll();
}

init();
