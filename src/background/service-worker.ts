import {
  APP_NAME,
  DEFAULT_PREFERENCES,
  type CaptureMode,
  type ExportFormat,
  type FullPageFrame,
  type FullPageMetrics,
  type PreviewPayload,
  type SelectionRect,
  type UserPreferences,
} from '../shared/types';
import { buildFilename } from '../utils/image-converter';

const MENU_PARENT_ID = 'screenly-image-parent';
const MENU_ITEMS: Array<{ id: string; title: string; format?: ExportFormat }> = [
  { id: 'screenly-save-png', title: 'Save as PNG', format: 'png' },
  { id: 'screenly-save-jpg', title: 'Save as JPG', format: 'jpg' },
  { id: 'screenly-save-webp', title: 'Save as WebP', format: 'webp' },
  { id: 'screenly-save-pdf', title: 'Save as PDF', format: 'pdf' },
  { id: 'screenly-copy-image', title: 'Copy Image to Clipboard' },
];

let creatingOffscreen: Promise<void> | null = null;

async function ensureOffscreenDocument(): Promise<void> {
  const offscreenUrl = chrome.runtime.getURL('src/offscreen/offscreen.html');
  const existingContexts = await chrome.runtime.getContexts({
    contextTypes: [chrome.runtime.ContextType.OFFSCREEN_DOCUMENT],
    documentUrls: [offscreenUrl],
  });

  if (existingContexts.length > 0) {
    return;
  }

  if (creatingOffscreen) {
    await creatingOffscreen;
    return;
  }

  creatingOffscreen = chrome.offscreen.createDocument({
    url: offscreenUrl,
    reasons: [
      chrome.offscreen.Reason.BLOBS,
      chrome.offscreen.Reason.CLIPBOARD,
    ],
    justification: 'Decode, crop, stitch, convert images/PDFs, and write to clipboard.',
  });

  try {
    await creatingOffscreen;
  } finally {
    creatingOffscreen = null;
  }
}

async function getPreferences(): Promise<UserPreferences> {
  const stored = await chrome.storage.local.get(DEFAULT_PREFERENCES);
  return {
    ...DEFAULT_PREFERENCES,
    ...(stored as Partial<UserPreferences>),
  };
}

async function sendToOffscreen<T = unknown>(message: unknown): Promise<T> {
  await ensureOffscreenDocument();
  const response = (await chrome.runtime.sendMessage(message)) as {
    ok: boolean;
    error?: string;
  } & T;

  if (!response?.ok) {
    throw new Error(response?.error || 'Offscreen processing failed');
  }
  return response;
}

async function downloadDataUrl(dataUrl: string, filename: string): Promise<void> {
  const prefs = await getPreferences();
  const cleanDir = prefs.downloadDir
    .replace(/[^a-zA-Z0-9_\-/]/g, '')
    .replace(/^\/+|\/+$/g, '');
  const finalName = cleanDir ? `${cleanDir}/${filename}` : filename;
  await chrome.downloads.download({
    url: dataUrl,
    filename: finalName,
    saveAs: prefs.saveAsDialog,
  });
}

async function saveToHistory(payload: PreviewPayload): Promise<void> {
  try {
    const prefs = await getPreferences();
    if (!prefs.historyEnabled) return;
    const key = 'screenly_history';
    const stored = await chrome.storage.local.get({ [key]: [] });
    const list = Array.isArray(stored[key]) ? (stored[key] as PreviewPayload[]) : [];
    const maxItems = Math.max(1, Math.min(50, prefs.historyRetention || 25));
    const updated = [payload, ...list.filter((item) => item.id !== payload.id)].slice(0, maxItems);
    await chrome.storage.local.set({ [key]: updated });
  } catch {
    // Ignore storage quota errors for very large full-page captures
  }
}

async function openPreviewTab(payload: PreviewPayload): Promise<void> {
  await chrome.storage.session.set({ [`preview:${payload.id}`]: payload });
  await saveToHistory(payload);
  const url = chrome.runtime.getURL(`src/preview/preview.html?id=${encodeURIComponent(payload.id)}`);
  await chrome.tabs.create({ url });
}

async function captureVisibleTabWithRetry(windowId: number): Promise<string> {
  const maxAttempts = 4;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      return await chrome.tabs.captureVisibleTab(windowId, { format: 'png' });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('MAX_CAPTURE_VISIBLE_TAB_CALLS_PER_SECOND') && attempt < maxAttempts - 1) {
        await new Promise((r) => setTimeout(r, 600));
        continue;
      }
      throw err;
    }
  }
  throw new Error('Failed to capture visible tab');
}

async function finalizeCapture(params: {
  pngDataUrl: string;
  width: number;
  height: number;
  mode: CaptureMode;
  sourceTitle: string;
  format: ExportFormat;
  quickDownload: boolean;
  jpegQuality: number;
}): Promise<void> {
  const { pngDataUrl, width, height, mode, sourceTitle, format, quickDownload, jpegQuality } =
    params;

  if (quickDownload) {
    let finalDataUrl = pngDataUrl;
    if (format !== 'png') {
      const converted = await sendToOffscreen<{ dataUrl: string }>({
        type: 'OFFSCREEN_CONVERT_DATA_URL',
        dataUrl: pngDataUrl,
        format,
        quality: jpegQuality,
      });
      finalDataUrl = converted.dataUrl;
    }
    await downloadDataUrl(finalDataUrl, buildFilename(mode, format));
    return;
  }

  const id = crypto.randomUUID();
  const payload: PreviewPayload = {
    id,
    dataUrl: pngDataUrl,
    width,
    height,
    sourceTitle,
    mode,
    preferredFormat: format,
    createdAt: Date.now(),
  };

  await chrome.storage.session.set({ [`preview:${id}`]: payload });
  await saveToHistory(payload);

  // Show a floating top pill notification ("Open to edit") on the active tab
  const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (activeTab?.id && isInjectableUrl(activeTab.url)) {
    try {
      await chrome.scripting.executeScript({
        target: { tabId: activeTab.id },
        args: [id, `${width} × ${height} px`, pngDataUrl, buildFilename(mode, format)],
        func: (captureId: string, dims: string, thumbUrl: string, dlName: string) => {
          const existing = document.getElementById('screenly-open-edit-pill');
          if (existing) existing.remove();
          const host = document.createElement('div');
          host.id = 'screenly-open-edit-pill';
          host.style.cssText = 'position:fixed;top:16px;left:50%;transform:translateX(-50%);z-index:2147483647;font-family:system-ui,-apple-system,sans-serif;';
          const shadow = host.attachShadow({ mode: 'closed' });
          shadow.innerHTML = `
            <style>
              .card {
                display: inline-flex; align-items: center; gap: 12px;
                padding: 8px 10px; border-radius: 16px;
                background: rgba(15, 21, 34, 0.94); color: #f1f5f9;
                border: 1px solid rgba(148, 163, 184, 0.22);
                box-shadow: 0 18px 44px rgba(0, 0, 0, 0.62), 0 0 28px rgba(59, 130, 246, 0.16);
                backdrop-filter: blur(18px);
                animation: slideIn 0.22s cubic-bezier(0.16, 1, 0.3, 1);
              }
              .thumb {
                width: 68px; height: 42px; border-radius: 8px; object-fit: cover;
                border: 1px solid rgba(255, 255, 255, 0.12); background: #0b1020; flex-shrink: 0;
              }
              .info { display: flex; flex-direction: column; gap: 3px; min-width: 0; }
              .row1 { display: flex; align-items: center; gap: 7px; font-size: 13px; font-weight: 600; color: #f8fafc; white-space: nowrap; }
              .cam { width: 15px; height: 15px; color: #60a5fa; flex-shrink: 0; }
              .dims {
                padding: 2px 8px; border-radius: 999px;
                background: rgba(59, 130, 246, 0.18); border: 1px solid rgba(96, 165, 250, 0.35);
                color: #93c5fd; font-size: 10.5px; font-weight: 600; font-variant-numeric: tabular-nums;
              }
              .status { font-size: 11px; color: #94a3b8; white-space: nowrap; }
              .actions { display: flex; align-items: center; gap: 6px; margin-left: 4px; }
              .icon-btn {
                width: 32px; height: 32px; border-radius: 10px;
                border: 1px solid rgba(255, 255, 255, 0.12);
                background: rgba(255, 255, 255, 0.06); color: #e2e8f0;
                display: grid; place-items: center; cursor: pointer;
                transition: background 0.15s ease, border-color 0.15s ease;
              }
              .icon-btn:hover { background: rgba(255, 255, 255, 0.14); border-color: rgba(255, 255, 255, 0.25); }
              .icon-btn svg { width: 15px; height: 15px; }
              .edit-btn {
                display: inline-flex; align-items: center; gap: 6px;
                height: 32px; padding: 0 14px; border: 0; border-radius: 999px;
                background: linear-gradient(135deg, #3b82f6, #2563eb); color: #fff;
                font-size: 12px; font-weight: 600; cursor: pointer; white-space: nowrap;
                box-shadow: 0 4px 16px rgba(59, 130, 246, 0.45);
                transition: filter 0.15s ease, transform 0.15s ease;
              }
              .edit-btn:hover { filter: brightness(1.08); transform: translateY(-1px); }
              .edit-btn svg { width: 13px; height: 13px; }
              .close {
                width: 28px; height: 28px; border-radius: 50%;
                border: 1px solid rgba(255, 255, 255, 0.1);
                background: rgba(255, 255, 255, 0.04); color: #94a3b8;
                font-size: 15px; line-height: 1; cursor: pointer; display: grid; place-items: center;
              }
              .close:hover { color: #fff; background: rgba(255, 255, 255, 0.12); }
              @keyframes slideIn { from { opacity: 0; transform: translateY(-12px); } to { opacity: 1; transform: translateY(0); } }
            </style>
            <div class="card" role="status">
              <img class="thumb" src="${thumbUrl}" alt="Screenshot preview" />
              <div class="info">
                <div class="row1">
                  <svg class="cam" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/></svg>
                  <span>Screenshot captured</span>
                  <span class="dims">${dims}</span>
                </div>
                <div class="status" id="sc-status">✓ Ready to edit</div>
              </div>
              <div class="actions">
                <button class="icon-btn" id="sc-copy" type="button" title="Copy to clipboard" aria-label="Copy">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>
                </button>
                <button class="icon-btn" id="sc-dl" type="button" title="Download" aria-label="Download">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                </button>
                <button class="edit-btn" id="open-edit-btn" type="button">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
                  <span>Open in Editor</span>
                </button>
                <button class="close" id="close-pill-btn" type="button" aria-label="Dismiss">×</button>
              </div>
            </div>
          `;
          const statusEl = shadow.getElementById('sc-status');
          const timer = window.setTimeout(() => host.remove(), 8000);
          shadow.getElementById('sc-copy')?.addEventListener('click', async () => {
            try {
              const res = await fetch(thumbUrl);
              const blob = await res.blob();
              await navigator.clipboard.write([new ClipboardItem({ [blob.type || 'image/png']: blob })]);
              if (statusEl) statusEl.textContent = '✓ Copied to clipboard';
            } catch {
              if (statusEl) statusEl.textContent = 'Copy unavailable on this page';
            }
          });
          shadow.getElementById('sc-dl')?.addEventListener('click', () => {
            const a = document.createElement('a');
            a.href = thumbUrl;
            a.download = dlName;
            a.click();
            if (statusEl) statusEl.textContent = '✓ Downloaded';
          });
          shadow.getElementById('open-edit-btn')?.addEventListener('click', () => {
            window.clearTimeout(timer);
            try { chrome.runtime?.sendMessage?.({ type: 'OPEN_PREVIEW_BY_ID', id: captureId }); } catch {}
            host.remove();
          });
          shadow.getElementById('close-pill-btn')?.addEventListener('click', () => {
            window.clearTimeout(timer);
            host.remove();
          });
          document.documentElement.appendChild(host);
        },
      });
      return;
    } catch {
      // Fall through to opening preview tab directly
    }
  }

  await openPreviewTab(payload);
}

function isInjectableUrl(url?: string): boolean {
  if (!url) return false;
  if (
    url.startsWith('chrome://') ||
    url.startsWith('edge://') ||
    url.startsWith('brave://') ||
    url.startsWith('opera://') ||
    url.startsWith('vivaldi://') ||
    url.startsWith('devtools://') ||
    url.startsWith('about:') ||
    url.startsWith('view-source:') ||
    url.startsWith('chrome-extension://') ||
    url.startsWith('https://chrome.google.com/webstore') ||
    url.startsWith('https://chromewebstore.google.com')
  ) {
    return false;
  }
  return url.startsWith('http://') || url.startsWith('https://') || url.startsWith('file://');
}

async function fallbackAction(tab: chrome.tabs.Tab): Promise<void> {
  // If a page blocks script injection (e.g., PDF viewer, file:// without permission, restricted URL),
  // try capturing the visible tab cleanly into Preview; otherwise open Settings so the click always responds.
  if (tab.windowId !== undefined && tab.url && !tab.url.startsWith('chrome://') && !tab.url.startsWith('edge://')) {
    try {
      const prefs = await getPreferences();
      const pngDataUrl = await captureVisibleTabWithRetry(tab.windowId);
      const info = await sendToOffscreen<{ dataUrl: string; width: number; height: number }>({
        type: 'OFFSCREEN_CONVERT_DATA_URL',
        dataUrl: pngDataUrl,
        format: 'png',
      });
      await finalizeCapture({
        pngDataUrl: info.dataUrl,
        width: info.width,
        height: info.height,
        mode: 'visible',
        sourceTitle: tab.title || 'capture',
        format: prefs.defaultFormat,
        quickDownload: prefs.quickDownload,
        jpegQuality: prefs.jpegQuality,
      });
      return;
    } catch {
      // Fall through to opening Settings
    }
  }
  await chrome.tabs.create({
    url: chrome.runtime.getURL('src/settings/settings.html'),
  });
}

// Open centered frosted-glass radial wheel when extension icon is clicked
chrome.action.onClicked.addListener(async (tab) => {
  if (!tab.id) return;
  const targetUrl = tab.url || tab.pendingUrl;
  if (!isInjectableUrl(targetUrl)) {
    await fallbackAction(tab);
    return;
  }
  try {
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ['content-radial.js'],
    });
  } catch (err) {
    console.warn(`[${APP_NAME}] Script injection unavailable on this tab, using fallback:`, err);
    await fallbackAction(tab);
  }
});

// Handle keyboard shortcuts
chrome.commands.onCommand.addListener(async (command) => {
  const modeMap: Record<string, CaptureMode> = {
    'capture-visible': 'visible',
    'capture-fullpage': 'fullpage',
    'capture-selected': 'selected',
  };
  const mode = modeMap[command];
  if (!mode) return;

  const prefs = await getPreferences();
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id || tab.windowId === undefined) return;
  if (!isInjectableUrl(tab.url)) return;

  try {
    if (mode === 'visible') {
      const pngDataUrl = await captureVisibleTabWithRetry(tab.windowId);
      const info = await sendToOffscreen<{
        dataUrl: string;
        width: number;
        height: number;
      }>({
        type: 'OFFSCREEN_CONVERT_DATA_URL',
        dataUrl: pngDataUrl,
        format: 'png',
      });
      await finalizeCapture({
        pngDataUrl: info.dataUrl,
        width: info.width,
        height: info.height,
        mode: 'visible',
        sourceTitle: tab.title || 'page',
        format: prefs.defaultFormat,
        quickDownload: prefs.quickDownload,
        jpegQuality: prefs.jpegQuality,
      });
      return;
    }

    pendingTabOptions.set(tab.id, {
      format: prefs.defaultFormat,
      quickDownload: prefs.quickDownload,
      jpegQuality: prefs.jpegQuality,
      title: tab.title || 'page',
    });

    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: [mode === 'selected' ? 'content-selection.js' : 'content-fullpage.js'],
    });
  } catch (err) {
    console.error(`[${APP_NAME}] Command ${command} failed:`, err);
  }
});

// Register right-click context menu for images + welcome/uninstall pages
chrome.runtime.onInstalled.addListener((details) => {
  chrome.runtime.setUninstallURL('https://chimataraghuram.github.io/SCREENLY/uninstall.html');
  if (details.reason === 'install') {
    chrome.tabs.create({ url: chrome.runtime.getURL('src/welcome/welcome.html') });
  }

  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: MENU_PARENT_ID,
      title: `${APP_NAME} — Save Image As`,
      contexts: ['image'],
    });

    for (const item of MENU_ITEMS) {
      chrome.contextMenus.create({
        id: item.id,
        parentId: MENU_PARENT_ID,
        title: item.title,
        contexts: ['image'],
      });
    }
  });
});

chrome.contextMenus.onClicked.addListener(async (info) => {
  if (!info.srcUrl) return;

  const menuItem = MENU_ITEMS.find((m) => m.id === info.menuItemId);
  if (!menuItem) return;

  try {
    const prefs = await getPreferences();

    if (menuItem.id === 'screenly-copy-image') {
      await sendToOffscreen({
        type: 'OFFSCREEN_COPY_IMAGE_URL',
        url: info.srcUrl,
      });
      return;
    }

    if (menuItem.format) {
      const result = await sendToOffscreen<{ dataUrl: string }>({
        type: 'OFFSCREEN_CONVERT_IMAGE_URL',
        url: info.srcUrl,
        format: menuItem.format,
        quality: prefs.jpegQuality,
      });
      await downloadDataUrl(result.dataUrl, buildFilename('image', menuItem.format));
    }
  } catch (err) {
    console.error(`[${APP_NAME}] Context menu image action failed:`, err);
  }
});

// Track pending format/quickDownload per tab for selection/fullpage flows
const pendingTabOptions = new Map<
  number,
  { format: ExportFormat; quickDownload: boolean; jpegQuality: number; title: string }
>();

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  (async () => {
    try {
      switch (message?.type) {
        case 'POPUP_CAPTURE': {
          const mode = message.mode as CaptureMode;
          const format = message.format as ExportFormat;
          const quickDownload = Boolean(message.quickDownload);
          const prefs = await getPreferences();

          const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
          if (!tab?.id || tab.windowId === undefined) {
            throw new Error('No active tab found');
          }

          const title = tab.title || 'page';

          if (mode === 'visible') {
            const pngDataUrl = await captureVisibleTabWithRetry(tab.windowId);
            const info = await sendToOffscreen<{
              dataUrl: string;
              width: number;
              height: number;
            }>({
              type: 'OFFSCREEN_CONVERT_DATA_URL',
              dataUrl: pngDataUrl,
              format: 'png',
            });
            await finalizeCapture({
              pngDataUrl: info.dataUrl,
              width: info.width,
              height: info.height,
              mode: 'visible',
              sourceTitle: title,
              format,
              quickDownload,
              jpegQuality: prefs.jpegQuality,
            });
            sendResponse({ ok: true });
            return;
          }

          pendingTabOptions.set(tab.id, {
            format,
            quickDownload,
            jpegQuality: prefs.jpegQuality,
            title,
          });

          if (mode === 'selected') {
            await chrome.scripting.executeScript({
              target: { tabId: tab.id },
              files: ['content-selection.js'],
            });
            sendResponse({ ok: true });
            return;
          }

          if (mode === 'fullpage') {
            await chrome.scripting.executeScript({
              target: { tabId: tab.id },
              files: ['content-fullpage.js'],
            });
            sendResponse({ ok: true });
            return;
          }
          break;
        }

        case 'ENTIRE_SCREEN_CAPTURED': {
          const prefs = await getPreferences();
          const dataUrl = String(message.dataUrl || '');
          const width = Number(message.width || 0);
          const height = Number(message.height || 0);
          const format = (message.format as ExportFormat) ?? prefs.defaultFormat;
          const quickDownload = Boolean(message.quickDownload);
          if (!dataUrl || width <= 0 || height <= 0) {
            throw new Error('Invalid screen capture data');
          }
          await finalizeCapture({
            pngDataUrl: dataUrl,
            width,
            height,
            mode: 'entire-screen',
            sourceTitle: sender.tab?.title || 'entire-screen',
            format,
            quickDownload,
            jpegQuality: prefs.jpegQuality,
          });
          sendResponse({ ok: true });
          return;
        }

        case 'OPEN_PREVIEW_BY_ID': {
          const id = typeof message.id === 'string' ? message.id : '';
          if (id) {
            const url = chrome.runtime.getURL(`src/preview/preview.html?id=${encodeURIComponent(id)}`);
            await chrome.tabs.create({ url });
          }
          sendResponse({ ok: true });
          return;
        }

        case 'OPEN_SETTINGS': {
          await chrome.tabs.create({
            url: chrome.runtime.getURL('src/settings/settings.html'),
          });
          sendResponse({ ok: true });
          return;
        }

        case 'OPEN_TOOL': {
          const tool = typeof message.tool === 'string' ? message.tool : 'qr';
          const pageUrl = typeof message.pageUrl === 'string' ? message.pageUrl : '';
          if (tool === 'redact') {
            const stored = await chrome.storage.local.get({ screenly_history: [] });
            const list = Array.isArray(stored.screenly_history) ? stored.screenly_history : [];
            const qs = new URLSearchParams({ tool: 'blur' });
            if (list.length > 0) {
              const latest = list[0];
              await chrome.storage.session.set({ [`preview:${latest.id}`]: latest });
              qs.set('id', latest.id);
            }
            await chrome.tabs.create({
              url: chrome.runtime.getURL(`src/preview/preview.html?${qs.toString()}`),
            });
            sendResponse({ ok: true });
            return;
          }
          const qs = new URLSearchParams({ tool });
          if (pageUrl) qs.set('url', pageUrl);
          await chrome.tabs.create({
            url: chrome.runtime.getURL(`src/tools/tools.html?${qs.toString()}`),
          });
          sendResponse({ ok: true });
          return;
        }

        case 'OPEN_CONVERT_WORKSPACE': {
          const category = typeof message.category === 'string' ? message.category : 'images';
          const remoteUrl = typeof message.remoteUrl === 'string' ? message.remoteUrl : '';
          const stagedFiles = Array.isArray(message.stagedFiles) ? message.stagedFiles : [];
          const id = crypto.randomUUID();
          if (stagedFiles.length > 0 || remoteUrl) {
            await chrome.storage.session.set({
              [`convert:${id}`]: { category, remoteUrl, stagedFiles },
            });
          }
          const qs = new URLSearchParams({ category });
          if (stagedFiles.length > 0 || remoteUrl) {
            qs.set('job', id);
          }
          await chrome.tabs.create({
            url: chrome.runtime.getURL(`src/convert/convert.html?${qs.toString()}`),
          });
          sendResponse({ ok: true });
          return;
        }

        case 'OPEN_HISTORY': {
          const stored = await chrome.storage.local.get({ screenly_history: [] });
          const list = Array.isArray(stored.screenly_history)
            ? (stored.screenly_history as PreviewPayload[])
            : [];
          if (list.length > 0) {
            const latest = list[0];
            await chrome.storage.session.set({ [`preview:${latest.id}`]: latest });
            const url = chrome.runtime.getURL(
              `src/preview/preview.html?id=${encodeURIComponent(latest.id)}&history=1`
            );
            await chrome.tabs.create({ url });
          } else {
            const url = chrome.runtime.getURL('src/preview/preview.html?history=1');
            await chrome.tabs.create({ url });
          }
          sendResponse({ ok: true });
          return;
        }

        case 'SELECTION_COMPLETE': {
          const tabId = sender.tab?.id;
          const windowId = sender.tab?.windowId;
          if (!tabId || windowId === undefined) return;

          const rect = message.rect as SelectionRect;
          const opts = pendingTabOptions.get(tabId) ?? {
            ...(await getPreferences()),
            format: (await getPreferences()).defaultFormat,
            title: sender.tab?.title || 'selection',
          };
          pendingTabOptions.delete(tabId);

          // Wait briefly so the overlay is completely removed before capture
          await new Promise((r) => setTimeout(r, 80));
          const fullPng = await captureVisibleTabWithRetry(windowId);
          const cropped = await sendToOffscreen<{
            dataUrl: string;
            width: number;
            height: number;
          }>({
            type: 'OFFSCREEN_CROP_IMAGE',
            dataUrl: fullPng,
            rect,
            format: 'png',
          });

          await finalizeCapture({
            pngDataUrl: cropped.dataUrl,
            width: cropped.width,
            height: cropped.height,
            mode: 'selected',
            sourceTitle: opts.title,
            format: opts.format,
            quickDownload: opts.quickDownload,
            jpegQuality: opts.jpegQuality,
          });
          sendResponse({ ok: true });
          return;
        }

        case 'SELECTION_CANCELLED': {
          if (sender.tab?.id) {
            pendingTabOptions.delete(sender.tab.id);
          }
          sendResponse({ ok: true });
          return;
        }

        case 'FULLPAGE_CAPTURE_FRAME': {
          const windowId = sender.tab?.windowId;
          if (windowId === undefined) {
            sendResponse({ ok: false, error: 'Missing windowId' });
            return;
          }
          const dataUrl = await captureVisibleTabWithRetry(windowId);
          sendResponse({ ok: true, dataUrl });
          return;
        }

        case 'FULLPAGE_COMPLETE': {
          const tabId = sender.tab?.id;
          if (!tabId) return;

          const frames = message.frames as FullPageFrame[];
          const metrics = message.metrics as FullPageMetrics;
          const opts = pendingTabOptions.get(tabId) ?? {
            ...(await getPreferences()),
            format: (await getPreferences()).defaultFormat,
            title: sender.tab?.title || 'fullpage',
          };
          pendingTabOptions.delete(tabId);

          const stitched = await sendToOffscreen<{
            dataUrl: string;
            width: number;
            height: number;
          }>({
            type: 'OFFSCREEN_STITCH_FULL_PAGE',
            frames,
            metrics,
            format: 'png',
          });

          await finalizeCapture({
            pngDataUrl: stitched.dataUrl,
            width: stitched.width,
            height: stitched.height,
            mode: 'fullpage',
            sourceTitle: opts.title,
            format: opts.format,
            quickDownload: opts.quickDownload,
            jpegQuality: opts.jpegQuality,
          });
          sendResponse({ ok: true });
          return;
        }
      }
    } catch (err) {
      console.error(`[${APP_NAME}] Message error:`, err);
      sendResponse({
        ok: false,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  })();

  return true;
});
