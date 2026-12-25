import type {
  CaptureMode,
  ExportFormat,
  RecordQuality,
  RecordSource,
  RecordingPreferences,
} from '../shared/types';

declare global {
  interface Window {
    EyeDropper?: new () => { open: () => Promise<{ sRGBHex: string }> };
  }
}

type WheelMode = 'screenshot' | 'record' | 'convert' | 'tools';
type HubState = 'idle' | 'capturing' | 'processing' | 'saving';
type RecordingState = 'idle' | 'countdown' | 'recording' | 'paused';

(() => {
const DEFAULT_PREFS: { defaultFormat: ExportFormat; quickDownload: boolean } = {
  defaultFormat: 'png',
  quickDownload: false,
};

const DEFAULT_REC_PREFS: RecordingPreferences = {
  source: 'tab',
  tabAudio: true,
  microphone: false,
  webcam: false,
  quality: '1080p',
  countdown: 3,
};

const QUALITY_MAP: Record<RecordQuality, { width: number; height: number; fps: number }> = {
  '720p': { width: 1280, height: 720, fps: 30 },
  '1080p': { width: 1920, height: 1080, fps: 30 },
  '1440p': { width: 2560, height: 1440, fps: 30 },
};

const FORMAT_LIST: ExportFormat[] = ['png', 'jpg', 'webp', 'pdf'];
const FORMAT_LABELS: Record<ExportFormat, string> = {
  png: 'PNG',
  jpg: 'JPG',
  webp: 'WebP',
  pdf: 'PDF',
};

const ICONS = {
  captureArea: `<path d="M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8M20 16v2.5a1.5 1.5 0 0 1-1.5 1.5H16M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/><path d="M12 8.5v7M8.5 12h7" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>`,
  visible: `<path d="M2 12s3.8-6.5 10-6.5S22 12 22 12s-3.8 6.5-10 6.5S2 12 2 12Z" fill="none" stroke="currentColor" stroke-width="1.9"/><circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" stroke-width="1.9"/>`,
  fullPage: `<rect x="4" y="3" width="11" height="18" rx="2" fill="none" stroke="currentColor" stroke-width="1.9"/><path d="M7 7h5M7 11h5M7 15h3" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><path d="M19 6v12m0-12-2 2m2-2 2 2m-2 10-2-2m2 2 2-2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`,
  entireScreen: `<rect x="2.5" y="4" width="19" height="13" rx="2" fill="none" stroke="currentColor" stroke-width="1.9"/><path d="M8 20h8M12 17v3" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>`,
  record: `<rect x="2.5" y="6" width="13.5" height="12" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.9"/><path d="m16 10 5-3v10l-5-3Z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/>`,
  colorPicker: `<path d="m15 5 4 4-9.5 9.5a2 2 0 0 1-1 .55L5 20l.95-3.5a2 2 0 0 1 .55-1Z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/><path d="m13 7 4 4" fill="none" stroke="currentColor" stroke-width="1.9"/><path d="M5 20.5s-.8 1.2 0 1.8.8-1.8 0-1.8Z" fill="currentColor" stroke="none"/>`,
  convert: `<path d="M4 8h13l-3-3M20 16H7l3 3" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>`,
  moreTools: `<rect x="4" y="4" width="6.5" height="6.5" rx="1.6" fill="none" stroke="currentColor" stroke-width="1.9"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.6" fill="none" stroke="currentColor" stroke-width="1.9"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.6" fill="none" stroke="currentColor" stroke-width="1.9"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.6" fill="none" stroke="currentColor" stroke-width="1.9"/>`,
  tab: `<rect x="3" y="4" width="18" height="16" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.9"/><path d="M3 9h18M7 6.5h4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>`,
  window: `<rect x="3" y="6" width="13" height="11" rx="2" fill="none" stroke="currentColor" stroke-width="1.9"/><path d="M8 6V5a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-1" fill="none" stroke="currentColor" stroke-width="1.9"/>`,
  tabAudio: `<path d="M11 5 6.5 9H3v6h3.5L11 19Z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>`,
  mic: `<rect x="9" y="3" width="6" height="11" rx="3" fill="none" stroke="currentColor" stroke-width="1.9"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M9 21h6" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>`,
  webcam: `<circle cx="12" cy="10" r="6" fill="none" stroke="currentColor" stroke-width="1.9"/><circle cx="12" cy="10" r="2.2" fill="currentColor"/><path d="M7 20h10M9 16l-1 4M15 16l1 4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>`,
  quality: `<circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" stroke-width="1.9"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.604.852.997 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" fill="none" stroke="currentColor" stroke-width="1.6"/>`,
  history: `<path d="M3 12a9 9 0 1 0 3-6.7L3 8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M3 3v5h5M12 7v5l3 2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`,
  settings: `<circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" stroke-width="1.9"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.604.852.997 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>`,
  back: `<path d="M15 18l-6-6 6-6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`,
  camera: `<path d="M4 8a2 2 0 0 1 2-2h2l1.5-2h5L16 6h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2Z" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12.5" r="3" fill="none" stroke="currentColor" stroke-width="2"/>`,
  pause: `<rect x="6" y="5" width="4" height="14" rx="1" fill="currentColor"/><rect x="14" y="5" width="4" height="14" rx="1" fill="currentColor"/>`,
  play: `<polygon points="7,5 19,12 7,19" fill="currentColor"/>`,
  stop: `<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor"/>`,
  minimize: `<path d="M5 12h14" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>`,
  images: `<rect x="3" y="4" width="18" height="16" rx="2" fill="none" stroke="currentColor" stroke-width="1.9"/><circle cx="8.5" cy="9" r="1.5" fill="currentColor"/><path d="m21 16-5-5-6 6-2.5-2.5L3 19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>`,
  docs: `<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" fill="none" stroke="currentColor" stroke-width="1.9"/><path d="M14 2v6h6M8 13h8M8 17h5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>`,
  pdf: `<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" fill="none" stroke="currentColor" stroke-width="1.9"/><path d="M14 2v6h6" fill="none" stroke="currentColor" stroke-width="1.8"/><text x="12" y="17.5" text-anchor="middle" font-size="6.2" font-weight="800" fill="currentColor" font-family="system-ui,sans-serif">PDF</text>`,
  slides: `<rect x="2.5" y="4" width="19" height="13" rx="2" fill="none" stroke="currentColor" stroke-width="1.9"/><path d="M8 21l4-4 4 4M12 17v4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`,
  sheets: `<rect x="3" y="4" width="18" height="16" rx="2" fill="none" stroke="currentColor" stroke-width="1.9"/><path d="M3 9h18M3 14.5h18M9.5 9v11" fill="none" stroke="currentColor" stroke-width="1.8"/>`,
  media: `<rect x="3" y="4" width="18" height="16" rx="2" fill="none" stroke="currentColor" stroke-width="1.9"/><polygon points="10,8.5 16.5,12 10,15.5" fill="currentColor"/>`,
  upload: `<path d="M12 16V6m0 0-4 4m4-4 4 4M4 17v1a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-1" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`,
  link: `<path d="M10 13a5 5 0 0 0 7.5.5l2.5-2.5a5 5 0 0 0-7-7L11.5 5.5M14 11a5 5 0 0 0-7.5-.5L4 13a5 5 0 0 0 7 7l1.5-1.5" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>`,
  ruler: `<path d="M21.3 15.3a2.4 2.4 0 0 1 0 3.4l-2.6 2.6a2.4 2.4 0 0 1-3.4 0L2.7 8.7a2.4 2.4 0 0 1 0-3.4l2.6-2.6a2.4 2.4 0 0 1 3.4 0Z" fill="none" stroke="currentColor" stroke-width="1.9"/><path d="m14.5 12.5 2-2M11.5 9.5l2-2M8.5 6.5l2-2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>`,
  font: `<polyline points="4 7 4 4 20 4 20 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><line x1="9" y1="20" x2="15" y2="20" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><line x1="12" y1="4" x2="12" y2="20" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>`,
  resize: `<polyline points="15 3 21 3 21 9" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><polyline points="9 21 3 21 3 15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><line x1="21" y1="3" x2="14" y2="10" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><line x1="3" y1="21" x2="10" y2="14" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>`,
  compress: `<path d="M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>`,
  ocr: `<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/><path d="M9 9h6M12 9v6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>`,
  blur: `<path d="M12 2.7 17.7 8.4a8 8 0 1 1-11.4 0Z" fill="none" stroke="currentColor" stroke-width="1.9"/>`,
  qr: `<rect x="3" y="3" width="7" height="7" rx="1" fill="none" stroke="currentColor" stroke-width="1.9"/><rect x="14" y="3" width="7" height="7" rx="1" fill="none" stroke="currentColor" stroke-width="1.9"/><rect x="3" y="14" width="7" height="7" rx="1" fill="none" stroke="currentColor" stroke-width="1.9"/><rect x="14" y="14" width="3" height="3" fill="currentColor"/><rect x="18" y="18" width="3" height="3" fill="currentColor"/>`,
  guide: `<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5Z" fill="none" stroke="currentColor" stroke-width="1.9"/><path d="M8 8h8M8 12h6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>`,
};

function formatElapsed(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function buildRecordingFilename(): string {
  const now = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  const stamp = `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}_${p(now.getHours())}-${p(now.getMinutes())}-${p(now.getSeconds())}`;
  return `screenly-recording-${stamp}.webm`;
}

function pickSupportedMimeType(): string {
  const candidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
  ];
  for (const mime of candidates) {
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(mime)) {
      return mime;
    }
  }
  return 'video/webm';
}

  const ROOT_ID = 'screenly-radial-root';
  const existing = document.getElementById(ROOT_ID) as (HTMLElement & { __screenlyExpand?: () => void }) | null;
  if (existing) {
    // Always guard against stale/invisible host nodes left by interrupted actions
    if (typeof existing.__screenlyExpand === 'function' && existing.isConnected) {
      existing.__screenlyExpand();
    } else {
      existing.remove();
    }
    return;
  }

  const host = document.createElement('div') as HTMLElement & { __screenlyExpand?: () => void };
  host.id = ROOT_ID;
  host.style.cssText =
    'position:fixed !important;inset:0 !important;z-index:2147483647 !important;display:grid !important;place-items:center !important;margin:0 !important;padding:0 !important;border:0 !important;pointer-events:auto !important;visibility:visible !important;opacity:1 !important;';

  const shadow = host.attachShadow({ mode: 'closed' });

  const style = document.createElement('style');
  style.textContent = `
    :host {
      --accent: #38bdf8;
      --accent-soft: rgba(56, 189, 248, 0.24);
      --accent-border: rgba(56, 189, 248, 0.78);
      --accent-glow: rgba(56, 189, 248, 0.42);
      --rec: #f43f5e;
      --rec-soft: rgba(244, 63, 94, 0.24);
      --rec-border: rgba(244, 63, 94, 0.85);
      --rec-glow: rgba(244, 63, 94, 0.45);
      --conv: #a855f7;
      --conv-border: rgba(168, 85, 247, 0.85);
      --conv-glow: rgba(168, 85, 247, 0.42);
      --glass-bg: rgba(15, 23, 42, 0.38);
      --glass-hub: rgba(12, 18, 34, 0.72);
      --glass-border: rgba(255, 255, 255, 0.18);
      --text: #f8fafc;
      --muted: rgba(226, 232, 240, 0.78);
      font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
    }

    * { box-sizing: border-box; user-select: none; }

    .backdrop {
      position: fixed;
      inset: 0;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 16px;
      pointer-events: auto;
      background: rgba(6, 10, 22, 0.42);
      backdrop-filter: blur(8px);
      -webkit-backdrop-filter: blur(8px);
      animation: fadeIn 0.22s ease-out forwards;
    }
    .backdrop.closing {
      animation: fadeOut 0.18s ease-in forwards;
    }
    .backdrop.minimized {
      background: transparent;
      backdrop-filter: none;
      -webkit-backdrop-filter: none;
      pointer-events: none;
    }
    .backdrop.minimized .mode-bar,
    .backdrop.minimized .wheel-wrap {
      display: none;
    }

    .mode-bar {
      position: relative;
      display: flex;
      align-items: center;
      gap: 10px;
      z-index: 30;
      animation: dropIn 0.28s cubic-bezier(0.22, 1.28, 0.36, 1) forwards;
    }
    .mode-pill {
      cursor: pointer;
    }
    .mode-menu {
      position: absolute;
      top: calc(100% + 8px);
      left: 50%;
      transform: translateX(-50%);
      min-width: 210px;
      padding: 6px;
      border-radius: 16px;
      background: rgba(13, 18, 32, 0.94);
      backdrop-filter: blur(22px) saturate(160%);
      -webkit-backdrop-filter: blur(22px) saturate(160%);
      border: 1px solid rgba(255, 255, 255, 0.14);
      box-shadow: 0 18px 44px rgba(0, 0, 0, 0.65), 0 0 24px rgba(56, 189, 248, 0.14);
      display: flex;
      flex-direction: column;
      gap: 2px;
      z-index: 40;
      animation: dropIn 0.16s ease-out forwards;
    }
    .mode-menu.hidden {
      display: none !important;
    }
    .mode-menu-item {
      display: flex;
      align-items: center;
      gap: 10px;
      width: 100%;
      padding: 8px 12px;
      border: 0;
      border-radius: 10px;
      background: transparent;
      color: var(--text);
      font-size: 12.5px;
      font-weight: 600;
      text-align: left;
      cursor: pointer;
      transition: background 0.14s ease, color 0.14s ease;
    }
    .mode-menu-item:hover {
      background: rgba(255, 255, 255, 0.08);
    }
    .mode-menu-item.active {
      background: rgba(56, 189, 248, 0.16);
      color: #7dd3fc;
    }
    .mode-menu-item[data-mode="record"].active {
      background: rgba(244, 63, 94, 0.18);
      color: #fda4af;
    }
    .mode-menu-item[data-mode="convert"].active {
      background: rgba(168, 85, 247, 0.18);
      color: #d8b4fe;
    }
    .mode-menu-item svg {
      width: 15px;
      height: 15px;
      flex-shrink: 0;
    }
    .mode-pill {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      padding: 10px 20px;
      border-radius: 999px;
      background: rgba(13, 20, 36, 0.85);
      backdrop-filter: blur(14px);
      -webkit-backdrop-filter: blur(14px);
      border: 1px solid rgba(56, 189, 248, 0.45);
      color: var(--text);
      font-size: 14px;
      font-weight: 600;
      letter-spacing: -0.01em;
      box-shadow:
        0 0 24px rgba(56, 189, 248, 0.22),
        0 8px 20px rgba(0, 0, 0, 0.45),
        inset 0 1px 0 rgba(255, 255, 255, 0.12);
      transition: transform 0.18s ease, border-color 0.2s ease, box-shadow 0.2s ease;
    }
    .backdrop[data-mode="record"] .mode-pill {
      background: linear-gradient(180deg, rgba(36, 40, 56, 0.72) 0%, rgba(18, 20, 30, 0.84) 100%);
      border-color: rgba(255, 77, 115, 0.38);
      box-shadow:
        0 8px 28px rgba(0, 0, 0, 0.5),
        0 0 22px rgba(244, 63, 94, 0.18),
        inset 0 1px 0 rgba(255, 255, 255, 0.16);
    }
    .backdrop[data-mode="convert"] .mode-pill {
      background: linear-gradient(180deg, rgba(36, 26, 60, 0.92), rgba(20, 17, 34, 0.92));
      border: 1.5px solid rgba(168, 85, 247, 0.85);
      box-shadow:
        0 0 20px rgba(139, 92, 246, 0.35),
        inset 0 1px 0 rgba(255, 255, 255, 0.14);
    }
    .mode-icon {
      width: 16px;
      height: 16px;
      display: inline-flex;
      color: var(--accent);
    }
    .rec-dot {
      width: 10px;
      height: 10px;
      border-radius: 50%;
      background: var(--rec);
      box-shadow: 0 0 10px var(--rec);
      animation: pulseDot 1.6s ease-in-out infinite;
    }

    .back-btn {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 7px 14px 7px 10px;
      border-radius: 999px;
      border: 1px solid var(--glass-border);
      background: rgba(15, 23, 42, 0.66);
      backdrop-filter: blur(18px);
      color: var(--text);
      font-size: 12.5px;
      font-weight: 600;
      cursor: pointer;
      transition: transform 0.16s ease, border-color 0.16s ease, background 0.16s ease;
    }
    .back-btn:hover {
      transform: translateX(-2px);
      background: rgba(30, 41, 59, 0.85);
      border-color: rgba(255, 255, 255, 0.42);
    }
    .back-btn:focus-visible {
      outline: 2px solid var(--accent);
      outline-offset: 2px;
    }
    .back-btn svg {
      width: 15px;
      height: 15px;
    }
    .hidden { display: none !important; }

    .wheel-wrap {
      position: relative;
      width: min(464px, 92vw);
      height: min(464px, 92vw);
      border-radius: 50%;
      background: rgba(12, 16, 28, 0.72);
      backdrop-filter: blur(18px);
      -webkit-backdrop-filter: blur(18px);
      border: 1px solid rgba(255, 255, 255, 0.11);
      box-shadow:
        0 30px 70px rgba(0, 0, 0, 0.65),
        inset 0 1px 1px rgba(255, 255, 255, 0.08);
      animation: popIn 0.3s cubic-bezier(0.22, 1.24, 0.36, 1) forwards;
      transition: border-color 0.25s ease, box-shadow 0.25s ease;
    }
    .backdrop[data-mode="record"] .wheel-wrap {
      border-color: rgba(255, 255, 255, 0.1);
      background: radial-gradient(circle at 50% 50%, rgba(18, 21, 32, 0.85) 0%, rgba(10, 12, 19, 0.92) 100%);
      box-shadow:
        0 28px 80px rgba(0, 0, 0, 0.78),
        0 0 70px rgba(225, 29, 72, 0.14),
        inset 0 1px 1px rgba(255, 255, 255, 0.12);
    }
    .backdrop[data-mode="convert"] .wheel-wrap {
      border-color: rgba(167, 139, 250, 0.22);
      background: rgba(16, 15, 26, 0.48);
      box-shadow:
        0 20px 45px rgba(0, 0, 0, 0.55),
        0 0 36px rgba(124, 58, 237, 0.14),
        inset 0 1px 2px rgba(255, 255, 255, 0.08);
    }
    .wheel-wrap.drag-over {
      border-color: #c084fc !important;
      box-shadow:
        0 28px 72px rgba(0, 0, 0, 0.58),
        0 0 48px rgba(192, 132, 252, 0.55),
        inset 0 0 28px rgba(168, 85, 247, 0.3) !important;
    }
    .wheel-wrap.morphing {
      animation: wheelMorph 0.28s cubic-bezier(0.22, 1.2, 0.36, 1) forwards;
    }
    .backdrop.closing .wheel-wrap {
      animation: popOut 0.18s ease-in forwards;
    }

    svg.wheel {
      width: 100%;
      height: 100%;
      display: block;
      overflow: visible;
    }

    .wedge {
      cursor: pointer;
      transform-origin: 232px 232px;
      outline: none;
      opacity: 1;
      pointer-events: all;
      animation: wedgeIn 0.24s cubic-bezier(0.22, 1.22, 0.36, 1) backwards;
      transition: transform 0.16s cubic-bezier(0.22, 1.25, 0.36, 1), filter 0.16s ease;
    }
  .wedge path.slice {
      pointer-events: all;
      fill: rgba(20, 26, 42, 0.78);
      stroke: rgba(255, 255, 255, 0.09);
      stroke-width: 1.2;
      transition: fill 0.2s ease, stroke 0.2s ease;
    }
    .wedge:hover,
    .wedge:focus-visible {
      transform: scale(1.032);
      filter: drop-shadow(0 0 14px var(--accent-glow));
    }
    .wedge:hover path.slice,
    .wedge:focus-visible path.slice {
      fill: rgba(56, 189, 248, 0.22);
      stroke: rgba(125, 211, 252, 0.9);
    }
    .wedge.accent-red:hover,
    .wedge.accent-red:focus-visible {
      filter: drop-shadow(0 0 16px var(--rec-glow));
    }
    .wedge.accent-red:hover path.slice,
    .wedge.accent-red:focus-visible path.slice {
      fill: rgba(244, 63, 94, 0.26);
      stroke: rgba(251, 113, 133, 0.92);
    }
    .backdrop[data-mode="record"] .wedge:hover,
    .backdrop[data-mode="record"] .wedge:focus-visible {
      filter: drop-shadow(0 0 14px var(--rec-glow));
    }
    .backdrop[data-mode="record"] .wedge:hover path.slice,
    .backdrop[data-mode="record"] .wedge:focus-visible path.slice {
      fill: rgba(244, 63, 94, 0.2);
      stroke: rgba(251, 113, 133, 0.88);
    }
    .backdrop[data-mode="convert"] .wedge path.slice {
      fill: rgba(28, 26, 44, 0.86);
      stroke: rgba(255, 255, 255, 0.13);
      stroke-width: 1.15;
    }
    .backdrop[data-mode="convert"] .wedge:hover,
    .backdrop[data-mode="convert"] .wedge:focus-visible {
      transform: scale(1.018);
      filter: drop-shadow(0 0 14px rgba(139, 92, 246, 0.3));
    }
    .backdrop[data-mode="convert"] .wedge:hover path.slice,
    .backdrop[data-mode="convert"] .wedge:focus-visible path.slice {
      fill: rgba(54, 38, 92, 0.92);
      stroke: rgba(168, 85, 247, 0.68);
    }
    .backdrop[data-mode="convert"] .wedge:hover g.icon,
    .backdrop[data-mode="convert"] .wedge:focus-visible g.icon {
      color: #c4b5fd;
    }
    .wedge.accent-purple:hover,
    .wedge.accent-purple:focus-visible {
      filter: drop-shadow(0 0 15px var(--conv-glow));
    }
    .wedge.accent-purple:hover path.slice,
    .wedge.accent-purple:focus-visible path.slice {
      fill: rgba(168, 85, 247, 0.24);
      stroke: rgba(192, 132, 252, 0.9);
    }
    .backdrop[data-mode="tools"] .mode-pill {
      background:
        linear-gradient(rgba(16, 28, 52, 0.92), rgba(22, 30, 62, 0.92)) padding-box,
        linear-gradient(110deg, #38bdf8 0%, #6366f1 55%, #818cf8 100%) border-box;
      border: 1.5px solid transparent;
      box-shadow:
        0 0 24px rgba(56, 189, 248, 0.24),
        0 0 42px rgba(99, 102, 241, 0.16),
        inset 0 1px 0 rgba(255, 255, 255, 0.12);
    }
    .backdrop[data-mode="tools"] .wheel-wrap {
      border-color: rgba(148, 163, 184, 0.18);
      background: radial-gradient(circle at 50% 50%, rgba(11, 18, 36, 0.48), rgba(8, 13, 26, 0.82) 82%, rgba(13, 21, 42, 0.92));
      box-shadow:
        0 28px 72px rgba(0, 0, 0, 0.62),
        0 0 44px rgba(56, 189, 248, 0.1),
        inset 0 1px 1px rgba(255, 255, 255, 0.08);
    }
    .backdrop[data-mode="tools"] .wedge path.slice {
      fill: rgba(13, 20, 38, 0.86);
      stroke: rgba(148, 163, 184, 0.18);
      stroke-width: 1.15;
    }
    .backdrop[data-mode="tools"] .wedge:hover,
    .backdrop[data-mode="tools"] .wedge:focus-visible {
      transform: scale(1.018);
      filter: drop-shadow(0 0 12px rgba(56, 189, 248, 0.28));
    }
    .backdrop[data-mode="tools"] .wedge:hover path.slice,
    .backdrop[data-mode="tools"] .wedge:focus-visible path.slice {
      fill: rgba(22, 36, 66, 0.95);
      stroke: rgba(56, 189, 248, 0.72);
    }
    .backdrop[data-mode="tools"] .wedge:hover g.icon,
    .backdrop[data-mode="tools"] .wedge:focus-visible g.icon {
      color: #38bdf8;
    }
    .backdrop[data-mode="tools"] .hub {
      background:
        radial-gradient(circle at 50% 25%, rgba(22, 33, 60, 0.96) 0%, rgba(10, 15, 30, 0.97) 100%) padding-box,
        linear-gradient(155deg, rgba(129, 140, 248, 0.85) 0%, rgba(56, 189, 248, 0.9) 55%, rgba(168, 85, 247, 0.75) 100%) border-box;
      border: 1.5px solid transparent;
      box-shadow:
        0 18px 45px rgba(2, 6, 23, 0.75),
        0 0 28px rgba(56, 189, 248, 0.14),
        inset 0 1px 1px rgba(255, 255, 255, 0.1);
    }
    .tools-hub-badge {
      width: 38px;
      height: 38px;
      border-radius: 12px;
      background: linear-gradient(135deg, #38bdf8 0%, #6366f1 55%, #a855f7 100%);
      box-shadow: 0 6px 18px rgba(99, 102, 241, 0.4);
      color: #ffffff;
      display: grid;
      place-items: center;
      margin-bottom: 2px;
    }
    .tools-hub-preview-icon {
      width: 38px;
      height: 38px;
      border-radius: 12px;
      background: rgba(14, 165, 233, 0.15);
      border: 1px solid rgba(56, 189, 248, 0.42);
      color: #38bdf8;
      display: grid;
      place-items: center;
      margin-bottom: 2px;
    }
    .tools-hub-btn {
      margin-top: 4px;
      padding: 4px 12px;
      border-radius: 999px;
      background: rgba(15, 29, 56, 0.85);
      border: 1px solid rgba(56, 189, 248, 0.45);
      color: #cbd5e1;
      font-size: 10px;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.18s ease;
    }
    .tools-hub-btn:hover {
      background: rgba(24, 48, 88, 0.95);
      border-color: rgba(56, 189, 248, 0.85);
      color: #ffffff;
      box-shadow: 0 0 16px rgba(56, 189, 248, 0.3);
      transform: translateY(-1px);
    }
    .tools-hub-shortcut {
      margin-top: 4px;
      padding: 2px 8px;
      border-radius: 999px;
      background: rgba(30, 41, 59, 0.9);
      border: 1px solid rgba(71, 85, 105, 0.8);
      color: #7dd3fc;
      font-size: 9px;
      font-weight: 700;
      letter-spacing: 0.04em;
      text-transform: uppercase;
    }
    .backdrop[data-mode="convert"] .hub {
      background:
        radial-gradient(circle at 50% 18%, rgba(139, 92, 246, 0.22), transparent 62%),
        linear-gradient(180deg, rgba(26, 23, 42, 0.94), rgba(16, 15, 28, 0.97));
      border: 1.75px solid rgba(168, 85, 247, 0.85);
      box-shadow:
        0 0 28px rgba(139, 92, 246, 0.38),
        inset 0 1px 1px rgba(255, 255, 255, 0.16),
        inset 0 -16px 28px rgba(0, 0, 0, 0.35);
    }
    .conv-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      width: 100%;
      max-width: 142px;
      height: 32px;
      padding: 0 14px;
      border-radius: 999px;
      border: none;
      background: linear-gradient(90deg, #9b6dff 0%, #7c3aed 100%);
      box-shadow:
        0 6px 20px rgba(124, 58, 237, 0.48),
        inset 0 1px 0 rgba(255, 255, 255, 0.28);
      color: #fff;
      font-size: 11px;
      font-weight: 600;
      cursor: pointer;
      transition: transform 0.15s ease, filter 0.15s ease, box-shadow 0.15s ease;
    }
    .conv-btn:hover {
      transform: scale(1.03);
      filter: brightness(1.08);
      box-shadow: 0 8px 24px rgba(139, 92, 246, 0.62);
    }
    .conv-btn.secondary {
      height: 26px;
      background: rgba(255, 255, 255, 0.06);
      border: 1px solid rgba(255, 255, 255, 0.16);
      box-shadow: none;
      font-size: 10px;
      font-weight: 500;
    }
    .conv-btn svg { width: 13px; height: 13px; }
    .wedge.active path.slice {
      fill: rgba(56, 189, 248, 0.26);
      stroke: rgba(56, 189, 248, 0.9);
    }
    .backdrop[data-mode="record"] .wedge.active path.slice {
      fill: rgba(244, 63, 94, 0.28);
      stroke: rgba(244, 63, 94, 0.95);
    }
    .wedge:active {
      transform: scale(0.985);
    }
    .wedge g.icon {
      color: var(--text);
      pointer-events: none;
    }
    .wedge.accent-red g.icon {
      color: #f87171;
    }
    .wedge[data-id="color-picker"] g.icon {
      color: #c4b5fd;
    }
    .wedge[data-id="entire-screen"] g.icon {
      color: #cbd5e1;
    }
    .wedge[data-id="more-tools"] g.icon {
      color: #cbd5e1;
    }
    .backdrop[data-mode="screenshot"] .wedge[data-id="screen-record"] g.icon { color: #fb7185; }
    .backdrop[data-mode="screenshot"] .wedge[data-id="color-picker"] g.icon { color: #a78bfa; }
    .backdrop[data-mode="screenshot"] .wedge[data-id="convert"] g.icon { color: #6ee7b7; }
    .backdrop[data-mode="screenshot"] .wedge[data-id="more-tools"] g.icon { color: #a5b4fc; }
    .backdrop[data-mode="screenshot"] .wedge[data-id="entire-screen"] g.icon,
    .backdrop[data-mode="screenshot"] .wedge[data-id="full-page"] g.icon,
    .backdrop[data-mode="screenshot"] .wedge[data-id="visible-page"] g.icon { color: #7dd3fc; }
    .backdrop[data-mode="screenshot"] .wedge[data-id="capture-area"] g.icon { color: #67e8f9; }
    .backdrop[data-mode="screenshot"] .mode-pill {
      background:
        linear-gradient(rgba(11, 16, 30, 0.88), rgba(11, 16, 30, 0.88)) padding-box,
        linear-gradient(115deg, #22d3ee 0%, #3b82f6 50%, #6366f1 100%) border-box;
      border: 1.5px solid transparent;
      box-shadow:
        0 0 28px -3px rgba(56, 189, 248, 0.34),
        0 12px 28px -6px rgba(0, 0, 0, 0.7),
        inset 0 1px 0 rgba(255, 255, 255, 0.08);
    }
    .backdrop[data-mode="screenshot"] .wedge path.slice {
      fill: rgba(14, 20, 35, 0.82);
      stroke: rgba(148, 163, 184, 0.14);
      stroke-width: 1.15;
    }
    .backdrop[data-mode="screenshot"] .wedge[data-id="screen-record"] path.slice {
      fill: rgba(44, 18, 28, 0.76);
    }
    .backdrop[data-mode="screenshot"] .wedge[data-id="color-picker"] path.slice {
      fill: rgba(28, 22, 52, 0.76);
    }
    .backdrop[data-mode="screenshot"] .wedge[data-id="convert"] path.slice {
      fill: rgba(14, 38, 42, 0.76);
    }
    .backdrop[data-mode="screenshot"] .wedge[data-id="more-tools"] path.slice {
      fill: rgba(14, 36, 32, 0.76);
    }
    .backdrop[data-mode="screenshot"] .wedge[data-id="entire-screen"] path.slice,
    .backdrop[data-mode="screenshot"] .wedge[data-id="full-page"] path.slice,
    .backdrop[data-mode="screenshot"] .wedge[data-id="visible-page"] path.slice,
    .backdrop[data-mode="screenshot"] .wedge[data-id="capture-area"] path.slice {
      fill: rgba(14, 24, 44, 0.78);
    }
    .backdrop[data-mode="screenshot"] .wedge:hover g.icon {
      filter: drop-shadow(0 0 10px currentColor);
    }
    .backdrop[data-mode="screenshot"] .wedge[data-id="screen-record"]:hover path.slice {
      fill: rgba(22, 33, 56, 0.9);
      stroke: #fb7185;
    }
    .backdrop[data-mode="screenshot"] .wedge[data-id="color-picker"]:hover path.slice {
      fill: rgba(22, 33, 56, 0.9);
      stroke: #a78bfa;
    }
    .backdrop[data-mode="screenshot"] .wedge[data-id="convert"]:hover path.slice {
      fill: rgba(22, 33, 56, 0.9);
      stroke: #34d399;
    }
    .backdrop[data-mode="screenshot"] .wedge[data-id="more-tools"]:hover path.slice {
      fill: rgba(22, 33, 56, 0.9);
      stroke: #818cf8;
    }
    .backdrop[data-mode="screenshot"] .wedge[data-id="entire-screen"]:hover path.slice,
    .backdrop[data-mode="screenshot"] .wedge[data-id="full-page"]:hover path.slice,
    .backdrop[data-mode="screenshot"] .wedge[data-id="visible-page"]:hover path.slice {
      fill: rgba(22, 33, 56, 0.9);
      stroke: #38bdf8;
    }
    .backdrop[data-mode="screenshot"] .wedge[data-id="capture-area"]:hover path.slice {
      fill: rgba(22, 33, 56, 0.9);
      stroke: #22d3ee;
    }
    .backdrop[data-mode="screenshot"] .wedge .icon-well {
      fill: rgba(255, 255, 255, 0.06);
      stroke: rgba(255, 255, 255, 0.1);
      stroke-width: 1;
      transition: fill 0.2s ease, stroke 0.2s ease;
    }
    .backdrop[data-mode="screenshot"] .wedge:hover .icon-well {
      fill: rgba(255, 255, 255, 0.11);
      stroke: rgba(255, 255, 255, 0.26);
    }
    .wedge.active g.icon {
      color: #7dd3fc;
    }
    .backdrop[data-mode="record"] .wedge.active g.icon {
      color: #fda4af;
    }
    .wedge text {
      pointer-events: none;
      fill: var(--text);
      text-anchor: middle;
    }
    .wedge text.title {
      font-size: 12.2px;
      font-weight: 700;
      letter-spacing: 0.01em;
    }
    .wedge text.sub {
      font-size: 9.8px;
      fill: var(--muted);
      font-weight: 500;
    }

    .divider-line {
      stroke: rgba(255, 255, 255, 0.16);
      stroke-width: 1.5;
      stroke-dasharray: 3 4;
      pointer-events: none;
    }

    /* Center Hub */
    .hub {
      position: absolute;
      top: 50%;
      left: 50%;
      width: 40%;
      height: 40%;
      min-width: 162px;
      min-height: 162px;
      transform: translate(-50%, -50%);
      border-radius: 50%;
      background:
        radial-gradient(circle at 50% 25%, #162038 0%, #0b1020 75%) padding-box,
        linear-gradient(135deg, #38bdf8 0%, #818cf8 50%, #38bdf8 100%) border-box;
      backdrop-filter: blur(26px) saturate(185%);
      -webkit-backdrop-filter: blur(26px) saturate(185%);
      border: 2px solid transparent;
      box-shadow: 0 0 32px rgba(56, 189, 248, 0.28), 0 0 60px rgba(99, 102, 241, 0.16);
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 12px;
      gap: 7px;
      color: var(--text);
      text-align: center;
      transition: border-color 0.25s ease, box-shadow 0.25s ease;
    }
    .backdrop[data-mode="record"] .hub {
      background:
        radial-gradient(circle at 50% 24%, rgba(225, 45, 86, 0.16) 0%, transparent 62%),
        linear-gradient(180deg, rgba(24, 27, 40, 0.94) 0%, rgba(13, 15, 24, 0.97) 100%);
      border: 1px solid rgba(255, 255, 255, 0.14);
      box-shadow:
        0 16px 40px rgba(0, 0, 0, 0.65),
        inset 0 1px 1px rgba(255, 255, 255, 0.16),
        0 0 28px rgba(225, 45, 86, 0.12);
    }
    .hub[data-state="capturing"],
    .hub[data-state="processing"],
    .hub[data-state="saving"] {
      border-color: var(--accent);
      animation: hubStatePulse 1.1s ease-in-out infinite;
    }

    .hub-brand {
      display: flex;
      align-items: center;
      gap: 6px;
    }
    .hub-logo {
      width: 28px;
      height: 28px;
      border-radius: 9px;
      background: linear-gradient(135deg, #38bdf8 0%, #3b82f6 52%, #6366f1 100%);
      color: #ffffff;
      font: 800 15px/1 system-ui, sans-serif;
      display: grid;
      place-items: center;
      flex-shrink: 0;
      box-shadow: 0 4px 16px rgba(56, 189, 248, 0.45), 0 0 24px -4px rgba(56, 189, 248, 0.55);
    }
    .hub-title {
      font-size: 13px;
      font-weight: 800;
      letter-spacing: -0.01em;
    }

    .fmt-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 3px;
      width: 100%;
      max-width: 150px;
      padding: 3px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.06);
      border: 1px solid rgba(255, 255, 255, 0.12);
    }
    .fmt-btn {
      border: 0;
      border-radius: 999px;
      padding: 3.5px 0;
      background: transparent;
      color: var(--muted);
      font-size: 9.5px;
      font-weight: 700;
      cursor: pointer;
      transition: background 0.15s ease, color 0.15s ease;
    }
    .fmt-btn:hover {
      color: var(--text);
      background: rgba(255, 255, 255, 0.1);
    }
    .fmt-btn.active {
      background: linear-gradient(135deg, #38bdf8, #6366f1);
      color: #ffffff;
      box-shadow: 0 2px 10px rgba(56, 189, 248, 0.35);
    }
    .fmt-btn:focus-visible,
    .hub-chip:focus-visible,
    .icon-btn:focus-visible,
    .rec-start-btn:focus-visible,
    .rec-ctrl-btn:focus-visible {
      outline: 2px solid var(--accent);
      outline-offset: 1px;
    }

    .hub-row {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 5px;
    }
    .hub-chip {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      border: 1px solid rgba(255, 255, 255, 0.16);
      background: rgba(255, 255, 255, 0.06);
      color: var(--text);
      border-radius: 999px;
      padding: 3px 9px;
      font-size: 9.5px;
      font-weight: 600;
      cursor: pointer;
      transition: background 0.15s ease, border-color 0.15s ease;
    }
    .hub-chip svg {
      width: 11px;
      height: 11px;
      opacity: 0.9;
    }
    .hub-chip:hover {
      background: rgba(255, 255, 255, 0.14);
    }
    .hub-chip.active {
      background: rgba(56, 189, 248, 0.2);
      border-color: var(--accent-border);
      color: #bae6fd;
    }
    .backdrop[data-mode="record"] .hub-chip.active {
      background: rgba(244, 63, 94, 0.2);
      border-color: var(--rec-border);
      color: #fecdd3;
    }

    .icon-btn {
      width: 26px;
      height: 26px;
      border-radius: 50%;
      border: 1px solid rgba(255, 255, 255, 0.16);
      background: rgba(255, 255, 255, 0.06);
      color: var(--muted);
      display: grid;
      place-items: center;
      cursor: pointer;
      transition: background 0.15s ease, color 0.15s ease, transform 0.15s ease;
    }
    .icon-btn:hover {
      background: rgba(255, 255, 255, 0.15);
      color: var(--text);
      transform: scale(1.08);
    }
    .icon-btn[data-action="history"] {
      border-color: rgba(56, 189, 248, 0.6);
      color: #7dd3fc;
      box-shadow: 0 0 12px rgba(56, 189, 248, 0.26);
    }
    .icon-btn svg {
      width: 13px;
      height: 13px;
    }

    .hub-status {
      font-size: 9.5px;
      font-weight: 600;
      color: #7dd3fc;
      min-height: 12px;
    }

    /* Record hub controls */
    .rec-badge {
      width: 34px;
      height: 34px;
      border-radius: 50%;
      border: 2px solid var(--rec);
      display: grid;
      place-items: center;
      box-shadow: 0 0 16px rgba(244, 63, 94, 0.35);
    }
    .rec-badge-inner {
      width: 16px;
      height: 16px;
      border-radius: 50%;
      background: var(--rec);
    }
    .rec-badge.live .rec-badge-inner {
      animation: pulseDot 1s ease-in-out infinite;
    }
    .rec-badge.paused {
      border-color: #f59e0b;
      box-shadow: 0 0 14px rgba(245, 158, 11, 0.3);
    }
    .rec-badge.paused .rec-badge-inner {
      background: #f59e0b;
      animation: none;
    }
    .rec-sub {
      font-size: 10px;
      color: var(--muted);
    }
    .rec-timer {
      font: 700 20px/1 ui-monospace, SFMono-Regular, Menlo, monospace;
      color: var(--text);
      letter-spacing: 0.04em;
    }
    .rec-start-btn {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 7px 14px;
      border-radius: 999px;
      border: 1px solid rgba(255, 255, 255, 0.2);
      background: linear-gradient(135deg, #f43f5e, #e11d48);
      color: #fff;
      font-size: 11px;
      font-weight: 700;
      cursor: pointer;
      box-shadow: 0 8px 20px rgba(244, 63, 94, 0.42);
      transition: transform 0.15s ease, filter 0.15s ease;
    }
    .rec-start-btn:hover {
      transform: scale(1.05);
      filter: brightness(1.08);
    }
    .rec-start-btn:active {
      transform: scale(0.96);
    }
    .rec-start-dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: #fff;
    }
    .rec-ctrl-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 32px;
      height: 32px;
      border-radius: 50%;
      border: 1px solid rgba(255, 255, 255, 0.2);
      background: rgba(255, 255, 255, 0.1);
      color: #fff;
      cursor: pointer;
      transition: transform 0.15s ease, background 0.15s ease;
    }
    .rec-ctrl-btn:hover {
      transform: scale(1.08);
      background: rgba(255, 255, 255, 0.2);
    }
    .rec-ctrl-btn.stop {
      background: var(--rec);
      border-color: rgba(255, 255, 255, 0.3);
    }
    .rec-ctrl-btn svg {
      width: 14px;
      height: 14px;
    }

    /* Toast & Countdown & Mini pill */
    .toast {
      position: fixed;
      bottom: 24px;
      left: 50%;
      transform: translateX(-50%);
      padding: 9px 18px;
      border-radius: 999px;
      background: rgba(15, 23, 42, 0.9);
      backdrop-filter: blur(18px);
      border: 1px solid var(--accent-border);
      color: var(--text);
      font-size: 12.5px;
      font-weight: 600;
      box-shadow: 0 10px 28px rgba(0, 0, 0, 0.45);
      pointer-events: none;
      opacity: 0;
      transition: opacity 0.2s ease, transform 0.2s ease;
      z-index: 20;
    }
    .toast.show {
      opacity: 1;
      transform: translateX(-50%) translateY(-4px);
    }
    .toast.error {
      border-color: var(--rec-border);
    }

    .countdown-pill {
      position: fixed;
      top: 20px;
      left: 50%;
      transform: translateX(-50%);
      padding: 9px 20px;
      border-radius: 999px;
      background: rgba(15, 23, 42, 0.86);
      backdrop-filter: blur(18px);
      border: 1px solid var(--accent-border);
      color: var(--text);
      font-size: 13px;
      font-weight: 700;
      box-shadow: 0 12px 32px rgba(0, 0, 0, 0.5);
      pointer-events: none;
    }
    .countdown-pill.record {
      border-color: var(--rec-border);
    }

    .rec-glow-frame {
      position: fixed;
      inset: 0;
      pointer-events: none;
      z-index: 2147483645;
      border-radius: 6px;
      box-shadow:
        inset 0 0 0 3px rgba(244, 63, 94, 0.78),
        inset 0 0 32px rgba(244, 63, 94, 0.34);
      animation: recFramePulse 2.2s ease-in-out infinite;
    }
    .rec-glow-frame.paused {
      box-shadow:
        inset 0 0 0 3px rgba(245, 158, 11, 0.65),
        inset 0 0 24px rgba(245, 158, 11, 0.2);
      animation: none;
    }
    @keyframes recFramePulse {
      0%, 100% { box-shadow: inset 0 0 0 3px rgba(244, 63, 94, 0.78), inset 0 0 32px rgba(244, 63, 94, 0.34); }
      50% { box-shadow: inset 0 0 0 3px rgba(251, 113, 133, 0.95), inset 0 0 46px rgba(244, 63, 94, 0.48); }
    }

    .mini-rec-pill {
      position: fixed;
      bottom: 20px;
      left: 50%;
      transform: translateX(-50%);
      display: inline-flex;
      align-items: center;
      gap: 10px;
      padding: 8px 14px;
      border-radius: 999px;
      pointer-events: auto;
      background: rgba(15, 19, 28, 0.94);
      backdrop-filter: blur(22px) saturate(160%);
      -webkit-backdrop-filter: blur(22px) saturate(160%);
      border: 1px solid rgba(244, 63, 94, 0.4);
      box-shadow:
        0 18px 44px rgba(0, 0, 0, 0.65),
        0 0 28px rgba(244, 63, 94, 0.24),
        inset 0 1px 0 rgba(255, 255, 255, 0.08);
      color: #f8fafc;
      font: 600 12.5px/1 ui-monospace, SFMono-Regular, Menlo, monospace;
      z-index: 2147483647;
    }
    .mini-grip {
      display: grid;
      grid-template-columns: repeat(2, 3px);
      gap: 3px;
      opacity: 0.4;
      cursor: grab;
      padding: 2px;
    }
    .mini-grip span {
      width: 3px;
      height: 3px;
      border-radius: 50%;
      background: #cbd5e1;
    }
    .mini-rec-badge {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 4px 10px;
      border-radius: 999px;
      background: rgba(244, 63, 94, 0.16);
      border: 1px solid rgba(244, 63, 94, 0.35);
      color: #fda4af;
      font: 700 10.5px/1 system-ui, sans-serif;
      letter-spacing: 0.04em;
    }
    .mini-rec-badge.paused {
      background: rgba(245, 158, 11, 0.16);
      border-color: rgba(245, 158, 11, 0.4);
      color: #fcd34d;
    }
    .mini-sep {
      width: 1px;
      height: 20px;
      background: rgba(255, 255, 255, 0.12);
    }
    .mini-eq {
      display: inline-flex;
      align-items: center;
      gap: 2px;
      height: 14px;
    }
    .mini-eq span {
      width: 2px;
      height: 6px;
      border-radius: 99px;
      background: #94a3b8;
      animation: eqBounce 1.1s ease-in-out infinite;
    }
    .mini-eq span:nth-child(2) { height: 12px; animation-delay: 0.15s; }
    .mini-eq span:nth-child(3) { height: 8px; animation-delay: 0.3s; }
    .mini-eq span:nth-child(4) { height: 10px; animation-delay: 0.45s; }
    @keyframes eqBounce {
      0%, 100% { transform: scaleY(0.5); }
      50% { transform: scaleY(1.1); }
    }
    .mini-rec-pill button {
      border: 0;
      width: 30px;
      height: 30px;
      border-radius: 50%;
      background: rgba(255, 255, 255, 0.06);
      color: #cbd5e1;
      display: grid;
      place-items: center;
      cursor: pointer;
      transition: background 0.15s ease, color 0.15s ease, transform 0.15s ease;
    }
    .mini-rec-pill button:hover {
      background: rgba(255, 255, 255, 0.14);
      color: #fff;
      transform: scale(1.06);
    }
    .mini-rec-pill button.active-opt {
      color: #fda4af;
      background: rgba(244, 63, 94, 0.16);
    }
    .mini-rec-pill button.pause-btn {
      background: rgba(255, 255, 255, 0.12);
      color: #fff;
      border: 1px solid rgba(255, 255, 255, 0.16);
    }
    .mini-rec-pill button.stop {
      width: 32px;
      height: 32px;
      background: #f43f5e;
      color: #fff;
      box-shadow: 0 0 16px rgba(244, 63, 94, 0.65);
    }
    .mini-rec-pill button.stop:hover {
      background: #e11d48;
    }
    .mini-rec-pill button svg {
      width: 15px;
      height: 15px;
    }

    .webcam-pip {
      position: fixed;
      bottom: 72px;
      right: 22px;
      width: 124px;
      height: 124px;
      border-radius: 50%;
      overflow: hidden;
      border: 2.5px solid var(--rec);
      box-shadow: 0 12px 32px rgba(0, 0, 0, 0.55);
      pointer-events: auto;
      cursor: grab;
      background: #0b1120;
    }
    .webcam-pip video {
      width: 100%;
      height: 100%;
      object-fit: cover;
      transform: scaleX(-1);
    }

    /* Inline Area Selector for Area Recording */
    .area-overlay {
      position: fixed;
      inset: 0;
      pointer-events: auto;
      cursor: crosshair;
      background: rgba(6, 10, 22, 0.35);
      z-index: 30;
    }
    .area-box {
      position: fixed;
      display: none;
      border: 2px solid var(--rec);
      box-shadow: 0 0 0 9999px rgba(6, 10, 22, 0.45);
      pointer-events: none;
    }
    .area-hint {
      position: fixed;
      top: 18px;
      left: 50%;
      transform: translateX(-50%);
      padding: 8px 16px;
      border-radius: 999px;
      background: rgba(15, 23, 42, 0.9);
      border: 1px solid var(--rec-border);
      color: #fff;
      font-size: 12.5px;
      font-weight: 600;
      pointer-events: none;
    }

    @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
    @keyframes fadeOut { from { opacity: 1; } to { opacity: 0; } }
    @keyframes dropIn {
      from { opacity: 0; transform: translateY(-10px) scale(0.95); }
      to { opacity: 1; transform: translateY(0) scale(1); }
    }
    @keyframes popIn {
      from { opacity: 0; transform: scale(0.84) rotate(-4deg); }
      to { opacity: 1; transform: scale(1) rotate(0deg); }
    }
    @keyframes popOut {
      from { opacity: 1; transform: scale(1); }
      to { opacity: 0; transform: scale(0.88); }
    }
    @keyframes wheelMorph {
      0% { opacity: 0.72; transform: scale(0.93) rotate(-6deg); }
      100% { opacity: 1; transform: scale(1) rotate(0deg); }
    }
    @keyframes wedgeIn {
      from { opacity: 0; transform: scale(0.88); }
      to { opacity: 1; transform: scale(1); }
    }
    @keyframes pulseDot {
      0%, 100% { opacity: 1; transform: scale(1); }
      50% { opacity: 0.55; transform: scale(0.85); }
    }
    @keyframes hubStatePulse {
      0%, 100% { box-shadow: 0 12px 34px rgba(0, 0, 0, 0.52), 0 0 0 0 rgba(56, 189, 248, 0.35); }
      50% { box-shadow: 0 12px 34px rgba(0, 0, 0, 0.52), 0 0 0 10px rgba(56, 189, 248, 0); }
    }

    @media (prefers-reduced-motion: reduce) {
      .backdrop,
      .mode-bar,
      .wheel-wrap,
      .wheel-wrap.morphing,
      .wedge,
      .rec-dot,
      .rec-badge.live .rec-badge-inner,
      .hub {
        animation: none !important;
        transition: none !important;
      }
      .wedge { opacity: 1; }
    }
  `;

  // Geometry constants: 8 segments, split along vertical 0/180 axis
  const SIZE = 464;
  const CX = 232;
  const CY = 232;
  const R_INNER = 98;
  const R_OUTER = 218;
  const GAP_DEG = 2.4;

  function polar(r: number, deg: number) {
    const rad = ((deg - 90) * Math.PI) / 180;
    return { x: CX + r * Math.cos(rad), y: CY + r * Math.sin(rad) };
  }

  function wedgePath(startDeg: number, endDeg: number): string {
    const cornerR = 10;
    const dOut = (cornerR / R_OUTER) * (180 / Math.PI);
    const dIn = (cornerR / R_INNER) * (180 / Math.PI);

    const oStart = polar(R_OUTER, startDeg + dOut);
    const oEnd = polar(R_OUTER, endDeg - dOut);
    const oStartRad = polar(R_OUTER - cornerR, startDeg);
    const oEndRad = polar(R_OUTER - cornerR, endDeg);

    const iEndRad = polar(R_INNER + cornerR, endDeg);
    const iStartRad = polar(R_INNER + cornerR, startDeg);
    const iEnd = polar(R_INNER, endDeg - dIn);
    const iStart = polar(R_INNER, startDeg + dIn);

    const c1 = polar(R_OUTER, startDeg);
    const c2 = polar(R_OUTER, endDeg);
    const c3 = polar(R_INNER, endDeg);
    const c4 = polar(R_INNER, startDeg);

    const largeArc = endDeg - startDeg - dOut * 2 > 180 ? 1 : 0;
    return [
      `M ${oStart.x.toFixed(2)} ${oStart.y.toFixed(2)}`,
      `A ${R_OUTER} ${R_OUTER} 0 ${largeArc} 1 ${oEnd.x.toFixed(2)} ${oEnd.y.toFixed(2)}`,
      `Q ${c2.x.toFixed(2)} ${c2.y.toFixed(2)} ${oEndRad.x.toFixed(2)} ${oEndRad.y.toFixed(2)}`,
      `L ${iEndRad.x.toFixed(2)} ${iEndRad.y.toFixed(2)}`,
      `Q ${c3.x.toFixed(2)} ${c3.y.toFixed(2)} ${iEnd.x.toFixed(2)} ${iEnd.y.toFixed(2)}`,
      `A ${R_INNER} ${R_INNER} 0 ${largeArc} 0 ${iStart.x.toFixed(2)} ${iStart.y.toFixed(2)}`,
      `Q ${c4.x.toFixed(2)} ${c4.y.toFixed(2)} ${iStartRad.x.toFixed(2)} ${iStartRad.y.toFixed(2)}`,
      `L ${oStartRad.x.toFixed(2)} ${oStartRad.y.toFixed(2)}`,
      `Q ${c1.x.toFixed(2)} ${c1.y.toFixed(2)} ${oStart.x.toFixed(2)} ${oStart.y.toFixed(2)}`,
      'Z',
    ].join(' ');
  }

  interface WedgeDef {
    id: string;
    startDeg: number;
    endDeg: number;
    title: string;
    sub: string;
    detail?: string;
    shortcut?: string;
    icon: string;
    accentRed?: boolean;
    accentPurple?: boolean;
    active?: boolean;
    ariaLabel: string;
    onSelect: () => void;
  }

  // State
  let wheelMode: WheelMode = 'screenshot';
  let currentFormat: ExportFormat = DEFAULT_PREFS.defaultFormat;
  let quickDownload = DEFAULT_PREFS.quickDownload;
  let captureDelay: 0 | 3 | 5 = 0;
  let hubState: HubState = 'idle';
  let hubStatusText = '';

  const recPrefs: RecordingPreferences = { ...DEFAULT_REC_PREFS };
  let recState: RecordingState = 'idle';
  let isMinimized = false;
  let elapsedSec = 0;
  let elapsedTimer: number | null = null;
  let toastTimer: number | null = null;

  // Live recording resources
  let mediaRecorder: MediaRecorder | null = null;
  let recordedChunks: Blob[] = [];
  let displayStream: MediaStream | null = null;
  let micStream: MediaStream | null = null;
  let webcamStream: MediaStream | null = null;
  let audioCtx: AudioContext | null = null;
  let cropRafId: number | null = null;
  let cropVideo: HTMLVideoElement | null = null;
  let webcamPipEl: HTMLDivElement | null = null;

  // Root DOM inside Shadow DOM
  const backdrop = document.createElement('div');
  backdrop.className = 'backdrop';
  backdrop.dataset.mode = 'screenshot';
  backdrop.setAttribute('role', 'dialog');
  backdrop.setAttribute('aria-modal', 'true');
  backdrop.setAttribute('aria-label', 'Screenly radial menu');

  const modeBar = document.createElement('div');
  modeBar.className = 'mode-bar';

  const backBtn = document.createElement('button');
  backBtn.type = 'button';
  backBtn.className = 'back-btn hidden';
  backBtn.setAttribute('aria-label', 'Back to Screenshot wheel');
  backBtn.innerHTML = `<svg viewBox="0 0 24 24">${ICONS.back}</svg><span>Back</span>`;

  const modePill = document.createElement('button');
  modePill.type = 'button';
  modePill.className = 'mode-pill';
  modePill.setAttribute('aria-haspopup', 'menu');
  modePill.setAttribute('aria-expanded', 'false');

  const modeMenu = document.createElement('div');
  modeMenu.className = 'mode-menu hidden';
  modeMenu.setAttribute('role', 'menu');

  const ORBIT_OPTIONS: Array<{ mode: WheelMode; label: string; color: string; icon: string }> = [
    { mode: 'screenshot', label: 'Screenshot Mode', color: '#38bdf8', icon: ICONS.camera },
    { mode: 'record', label: 'Screen Record', color: '#f87171', icon: ICONS.record },
    { mode: 'convert', label: 'Convert — Universal', color: '#c084fc', icon: ICONS.convert },
    { mode: 'tools', label: 'More Tools', color: '#38bdf8', icon: ICONS.moreTools },
  ];

  modeMenu.innerHTML = ORBIT_OPTIONS.map(
    (opt) =>
      `<button type="button" class="mode-menu-item" role="menuitem" data-mode="${opt.mode}">
        <span style="color:${opt.color};display:inline-flex;"><svg viewBox="0 0 24 24">${opt.icon}</svg></span>
        <span>${opt.label}</span>
      </button>`
  ).join('');

  modePill.addEventListener('click', (e) => {
    e.stopPropagation();
    const isHidden = modeMenu.classList.toggle('hidden');
    modePill.setAttribute('aria-expanded', String(!isHidden));
  });

  modeMenu.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach((item) => {
    item.addEventListener('click', (e) => {
      e.stopPropagation();
      const target = item.dataset.mode as WheelMode;
      modeMenu.classList.add('hidden');
      modePill.setAttribute('aria-expanded', 'false');
      if (target) switchMode(target);
    });
  });

  backdrop.addEventListener('click', () => {
    modeMenu.classList.add('hidden');
    modePill.setAttribute('aria-expanded', 'false');
  });

  modeBar.append(backBtn, modePill, modeMenu);

  const wheelWrap = document.createElement('div');
  wheelWrap.className = 'wheel-wrap';

  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('class', 'wheel');
  svg.setAttribute('viewBox', `0 0 ${SIZE} ${SIZE}`);

  const hub = document.createElement('div');
  hub.className = 'hub';
  hub.dataset.state = 'idle';

  const toastEl = document.createElement('div');
  toastEl.className = 'toast';
  toastEl.setAttribute('role', 'status');
  toastEl.setAttribute('aria-live', 'polite');

  const miniPill = document.createElement('div');
  miniPill.className = 'mini-rec-pill hidden';

  function showToast(msg: string, isError = false) {
    toastEl.textContent = msg;
    toastEl.classList.toggle('error', isError);
    toastEl.classList.add('show');
    if (toastTimer) window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toastEl.classList.remove('show'), 2600);
  }

  let isClosing = false;

  function closeWheel(afterClose?: () => void) {
    if (isClosing) return;
    if (recState === 'recording' || recState === 'paused') {
      // Never kill an active recording on backdrop click/Esc — minimize instead
      setMinimized(true);
      afterClose?.();
      return;
    }
    isClosing = true;
    window.removeEventListener('keydown', onKeyDown, true);
    window.removeEventListener('paste', onPaste);
    backdrop.classList.add('closing');
    setTimeout(() => {
      host.remove();
      afterClose?.();
    }, 170);
  }

  function setMinimized(min: boolean) {
    isMinimized = min;
    backdrop.classList.toggle('minimized', min);
    miniPill.classList.toggle('hidden', !min || (recState !== 'recording' && recState !== 'paused'));
    renderMiniPill();
  }

  host.__screenlyExpand = () => {
    backdrop.style.visibility = 'visible';
    if (isMinimized) {
      setMinimized(false);
    } else if (recState === 'recording' || recState === 'paused') {
      setMinimized(true);
    } else {
      closeWheel();
    }
  };

  function switchMode(next: WheelMode) {
    if (wheelMode === next) return;
    wheelMode = next;
    backdrop.dataset.mode = next;
    wheelWrap.classList.remove('morphing');
    // Force reflow for replay
    void wheelWrap.offsetWidth;
    wheelWrap.classList.add('morphing');
    renderAll();
  }

  async function savePrefs() {
    await chrome.storage.local.set({
      defaultFormat: currentFormat,
      quickDownload,
    });
  }

  async function saveRecPrefs() {
    await chrome.storage.local.set({ screenly_rec_prefs: recPrefs });
  }

  function getScreenshotWedges(): WedgeDef[] {
    // Left half (180 -> 360), top to bottom:
    //   Capture Area (315-360), Visible Page (270-315), Full Page (225-270), Entire Screen (180-225)
    // Right half (0 -> 180), top to bottom:
    //   Screen Record (0-45), Color Picker (45-90), Convert (90-135), More Tools (135-180)
    return [
      {
        id: 'capture-area',
        startDeg: 315,
        endDeg: 360,
        title: 'Capture Area',
        sub: 'Drag region',
        icon: ICONS.captureArea,
        ariaLabel: 'Capture Area screenshot',
        onSelect: () => triggerScreenshot('selected'),
      },
      {
        id: 'visible-page',
        startDeg: 270,
        endDeg: 315,
        title: 'Visible Page',
        sub: 'Current view',
        icon: ICONS.visible,
        ariaLabel: 'Visible Page screenshot',
        onSelect: () => triggerScreenshot('visible'),
      },
      {
        id: 'full-page',
        startDeg: 225,
        endDeg: 270,
        title: 'Full Page',
        sub: 'Entire scroll',
        icon: ICONS.fullPage,
        ariaLabel: 'Full Page screenshot',
        onSelect: () => triggerScreenshot('fullpage'),
      },
      {
        id: 'entire-screen',
        startDeg: 180,
        endDeg: 225,
        title: 'Entire Screen',
        sub: 'Full monitor',
        icon: ICONS.entireScreen,
        ariaLabel: 'Entire Screen screenshot',
        onSelect: () => captureEntireScreen(),
      },
      {
        id: 'screen-record',
        startDeg: 0,
        endDeg: 45,
        title: 'Screen Record',
        sub: 'Tab / Screen',
        icon: ICONS.record,
        accentRed: true,
        ariaLabel: 'Switch to Screen Record wheel',
        onSelect: () => switchMode('record'),
      },
      {
        id: 'color-picker',
        startDeg: 45,
        endDeg: 90,
        title: 'Color Picker',
        sub: 'Pick & copy',
        icon: ICONS.colorPicker,
        ariaLabel: 'Color Picker',
        onSelect: () => runColorPicker(),
      },
      {
        id: 'convert',
        startDeg: 90,
        endDeg: 135,
        title: 'Convert',
        sub: 'All file types',
        icon: ICONS.convert,
        accentPurple: true,
        ariaLabel: 'Switch to Universal File Converter wheel',
        onSelect: () => switchMode('convert'),
      },
      {
        id: 'more-tools',
        startDeg: 135,
        endDeg: 180,
        title: 'More Tools',
        sub: 'Utilities',
        icon: ICONS.moreTools,
        ariaLabel: 'Switch to More Tools wheel',
        onSelect: () => switchMode('tools'),
      },
    ];
  }

  function getRecordWedges(): WedgeDef[] {
    const q = recPrefs.quality;
    return [
      // Left half: Recording sources (top to bottom)
      {
        id: 'rec-tab',
        startDeg: 315,
        endDeg: 360,
        title: 'Current Tab',
        sub: 'This tab',
        icon: ICONS.tab,
        active: recPrefs.source === 'tab',
        ariaLabel: 'Record Current Tab',
        onSelect: () => {
          recPrefs.source = 'tab';
          saveRecPrefs();
          renderAll();
        },
      },
      {
        id: 'rec-screen',
        startDeg: 270,
        endDeg: 315,
        title: 'Entire Screen',
        sub: 'Full monitor',
        icon: ICONS.entireScreen,
        active: recPrefs.source === 'screen',
        ariaLabel: 'Record Entire Screen',
        onSelect: () => {
          recPrefs.source = 'screen';
          saveRecPrefs();
          renderAll();
        },
      },
      {
        id: 'rec-window',
        startDeg: 225,
        endDeg: 270,
        title: 'App Window',
        sub: 'Pick window',
        icon: ICONS.window,
        active: recPrefs.source === 'window',
        ariaLabel: 'Record Application Window',
        onSelect: () => {
          recPrefs.source = 'window';
          saveRecPrefs();
          renderAll();
        },
      },
      {
        id: 'rec-area',
        startDeg: 180,
        endDeg: 225,
        title: 'Selected Area',
        sub: 'Crop region',
        icon: ICONS.captureArea,
        active: recPrefs.source === 'area',
        ariaLabel: 'Record Selected Area',
        onSelect: () => {
          recPrefs.source = 'area';
          saveRecPrefs();
          renderAll();
        },
      },
      // Right half: Recording options (top to bottom)
      {
        id: 'rec-audio',
        startDeg: 0,
        endDeg: 45,
        title: 'Tab Audio',
        sub: recPrefs.tabAudio ? 'On' : 'Off',
        icon: ICONS.tabAudio,
        active: recPrefs.tabAudio,
        ariaLabel: `Toggle Tab Audio (${recPrefs.tabAudio ? 'On' : 'Off'})`,
        onSelect: () => {
          recPrefs.tabAudio = !recPrefs.tabAudio;
          saveRecPrefs();
          renderAll();
        },
      },
      {
        id: 'rec-mic',
        startDeg: 45,
        endDeg: 90,
        title: 'Microphone',
        sub: recPrefs.microphone ? 'On' : 'Off',
        icon: ICONS.mic,
        active: recPrefs.microphone,
        ariaLabel: `Toggle Microphone (${recPrefs.microphone ? 'On' : 'Off'})`,
        onSelect: () => {
          recPrefs.microphone = !recPrefs.microphone;
          saveRecPrefs();
          renderAll();
        },
      },
      {
        id: 'rec-webcam',
        startDeg: 90,
        endDeg: 135,
        title: 'Webcam',
        sub: recPrefs.webcam ? 'PiP On' : 'Off',
        icon: ICONS.webcam,
        active: recPrefs.webcam,
        ariaLabel: `Toggle Webcam Overlay (${recPrefs.webcam ? 'On' : 'Off'})`,
        onSelect: () => {
          recPrefs.webcam = !recPrefs.webcam;
          saveRecPrefs();
          renderAll();
        },
      },
      {
        id: 'rec-quality',
        startDeg: 135,
        endDeg: 180,
        title: 'Quality',
        sub: `${q} · 30fps`,
        icon: ICONS.quality,
        ariaLabel: `Cycle recording quality (current ${q})`,
        onSelect: () => {
          recPrefs.quality = q === '720p' ? '1080p' : q === '1080p' ? '1440p' : '720p';
          saveRecPrefs();
          renderAll();
        },
      },
    ];
  }

  function inferConvertCategory(filename: string, mime: string): string {
    const ext = filename.split('.').pop()?.toLowerCase() ?? '';
    const m = mime.toLowerCase();
    if (ext === 'pdf' || m === 'application/pdf') return 'pdf';
    if (['xls', 'xlsx', 'csv', 'tsv', 'ods'].includes(ext) || m.includes('spreadsheet')) return 'spreadsheets';
    if (['ppt', 'pptx', 'odp'].includes(ext) || m.includes('presentation')) return 'presentations';
    if (['doc', 'docx', 'txt', 'rtf', 'html', 'htm', 'md', 'odt'].includes(ext) || m === 'text/plain' || m === 'text/html') return 'documents';
    if (['mp4', 'webm', 'mov', 'avi', 'mkv', 'mp3', 'wav', 'aac', 'flac'].includes(ext) || m.startsWith('video/') || m.startsWith('audio/')) return 'media';
    return 'images';
  }

  async function openConvertWorkspace(category: string, files?: FileList | File[], remoteUrl?: string) {
    const stagedFiles: Array<{ name: string; type: string; dataUrl: string }> = [];
    let resolvedCategory = category;

    if (files && files.length > 0) {
      const list = Array.from(files);
      resolvedCategory = inferConvertCategory(list[0].name, list[0].type);
      const maxStageBytes = 8 * 1024 * 1024;
      let total = 0;
      for (const f of list) {
        if (total + f.size > maxStageBytes) {
          showToast('Large file — opening workspace so you can add it directly.');
          break;
        }
        total += f.size;
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = () => reject(new Error('Failed to read file'));
          reader.readAsDataURL(f);
        });
        stagedFiles.push({ name: f.name, type: f.type, dataUrl });
      }
    }

    await chrome.runtime.sendMessage({
      type: 'OPEN_CONVERT_WORKSPACE',
      category: resolvedCategory,
      stagedFiles,
      remoteUrl: remoteUrl ?? '',
    });
    closeWheel();
  }

  function runRulerTool() {
    closeWheel(() => {
      const rHost = document.createElement('div');
      rHost.id = 'screenly-ruler-root';
      rHost.style.cssText = 'position:fixed!important;inset:0!important;z-index:2147483647!important;cursor:crosshair!important;';
      const rs = rHost.attachShadow({ mode: 'closed' });
      const st = document.createElement('style');
      st.textContent = `
        * { box-sizing: border-box; user-select: none; font-family: system-ui, -apple-system, sans-serif; }
        .layer { position: fixed; inset: 0; cursor: crosshair; }
        .box { position: fixed; display: none; border: 1.5px solid #22d3ee; background: rgba(34,211,238,0.12); pointer-events: none; }
        .label { position: fixed; display: none; padding: 4px 9px; border-radius: 999px; background: rgba(11,17,32,0.92); border: 1px solid #22d3ee; color: #f8fafc; font: 700 11.5px/1 ui-monospace, monospace; pointer-events: none; white-space: nowrap; }
        .bar { position: fixed; top: 16px; left: 50%; transform: translateX(-50%); display: flex; align-items: center; gap: 8px; padding: 7px 12px; border-radius: 999px; background: rgba(11,17,32,0.9); backdrop-filter: blur(18px); border: 1px solid rgba(34,211,238,0.55); color: #f8fafc; font-size: 12px; font-weight: 600; box-shadow: 0 12px 30px rgba(0,0,0,0.45); }
        .bar button { padding: 4px 10px; border-radius: 999px; border: 1px solid rgba(255,255,255,0.18); background: rgba(255,255,255,0.08); color: #fff; font-size: 11px; font-weight: 600; cursor: pointer; }
        .bar button:hover { background: rgba(34,211,238,0.25); }
      `;
      const layer = document.createElement('div');
      layer.className = 'layer';
      const box = document.createElement('div');
      box.className = 'box';
      const label = document.createElement('div');
      label.className = 'label';
      const bar = document.createElement('div');
      bar.className = 'bar';
      bar.innerHTML = `<span id="r-info">Ruler: Drag to measure or hover element (CSS px)</span><button id="r-copy" type="button">Copy</button><button id="r-clear" type="button">Clear</button><button id="r-exit" type="button">Exit</button>`;
      rs.append(st, layer, box, label, bar);
      document.documentElement.appendChild(rHost);

      let dragging = false;
      let sx = 0;
      let sy = 0;
      let lastText = '';
      const infoEl = bar.querySelector('#r-info') as HTMLSpanElement;

      const cleanup = () => {
        window.removeEventListener('keydown', onEsc, true);
        window.removeEventListener('mousemove', onMove, true);
        window.removeEventListener('mouseup', onUp, true);
        rHost.remove();
      };
      const onEsc = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); cleanup(); } };
      const onMove = (e: MouseEvent) => {
        if (!dragging) {
          rHost.style.pointerEvents = 'none';
          const el = document.elementFromPoint(e.clientX, e.clientY);
          rHost.style.pointerEvents = 'auto';
          if (el) {
            const r = el.getBoundingClientRect();
            box.style.display = 'block';
            box.style.left = `${r.left}px`;
            box.style.top = `${r.top}px`;
            box.style.width = `${r.width}px`;
            box.style.height = `${r.height}px`;
            lastText = `${Math.round(r.width)} × ${Math.round(r.height)} px`;
            label.style.display = 'block';
            label.textContent = `${lastText} (${el.tagName.toLowerCase()})`;
            label.style.left = `${Math.min(window.innerWidth - 150, Math.max(8, r.left))}px`;
            label.style.top = `${Math.max(58, r.top - 26)}px`;
          }
          return;
        }
        const x = Math.min(sx, e.clientX);
        const y = Math.min(sy, e.clientY);
        const w = Math.abs(e.clientX - sx);
        const h = Math.abs(e.clientY - sy);
        const dist = Math.round(Math.hypot(w, h));
        box.style.display = 'block';
        box.style.left = `${x}px`;
        box.style.top = `${y}px`;
        box.style.width = `${w}px`;
        box.style.height = `${h}px`;
        lastText = `${Math.round(w)} × ${Math.round(h)} px (diag ${dist}px)`;
        label.style.display = 'block';
        label.textContent = lastText;
        label.style.left = `${Math.min(window.innerWidth - 180, Math.max(8, x))}px`;
        label.style.top = `${Math.max(58, y - 26)}px`;
        infoEl.textContent = lastText;
      };
      const onUp = () => { dragging = false; };
      layer.addEventListener('mousedown', (e) => {
        if (e.button !== 0) return;
        dragging = true;
        sx = e.clientX;
        sy = e.clientY;
      });
      bar.querySelector('#r-copy')?.addEventListener('click', (e) => {
        e.stopPropagation();
        if (lastText) navigator.clipboard.writeText(lastText).catch(() => {});
        infoEl.textContent = `Copied: ${lastText}`;
      });
      bar.querySelector('#r-clear')?.addEventListener('click', (e) => {
        e.stopPropagation();
        box.style.display = 'none';
        label.style.display = 'none';
        infoEl.textContent = 'Ruler: Drag to measure or hover element (CSS px)';
      });
      bar.querySelector('#r-exit')?.addEventListener('click', (e) => { e.stopPropagation(); cleanup(); });
      window.addEventListener('mousemove', onMove, true);
      window.addEventListener('mouseup', onUp, true);
      window.addEventListener('keydown', onEsc, true);
    });
  }

  function runFontInspector() {
    closeWheel(() => {
      const fHost = document.createElement('div');
      fHost.id = 'screenly-font-root';
      fHost.style.cssText = 'position:fixed!important;inset:0!important;z-index:2147483647!important;pointer-events:none!important;';
      const fs = fHost.attachShadow({ mode: 'closed' });
      const st = document.createElement('style');
      st.textContent = `
        * { box-sizing: border-box; font-family: system-ui, -apple-system, sans-serif; }
        .hl { position: fixed; border: 1.5px solid #a855f7; background: rgba(168,85,247,0.1); pointer-events: none; border-radius: 4px; }
        .card { position: fixed; width: 270px; padding: 12px 14px; border-radius: 14px; background: rgba(11,17,32,0.92); backdrop-filter: blur(20px); border: 1px solid rgba(168,85,247,0.55); color: #f8fafc; font-size: 11.5px; box-shadow: 0 14px 36px rgba(0,0,0,0.5); pointer-events: auto; }
        .card h4 { margin: 0 0 8px; font-size: 12.5px; color: #d8b4fe; display: flex; justify-content: space-between; align-items: center; }
        .row { display: flex; justify-content: space-between; gap: 8px; padding: 2px 0; }
        .row span:first-child { color: #94a3b8; }
        .row span:last-child { font-weight: 600; text-align: right; max-width: 160px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .acts { display: flex; gap: 6px; margin-top: 10px; }
        .acts button { flex: 1; padding: 5px 8px; border-radius: 999px; border: 1px solid rgba(255,255,255,0.16); background: rgba(255,255,255,0.08); color: #fff; font-size: 11px; font-weight: 600; cursor: pointer; }
        .acts button:hover { background: rgba(168,85,247,0.28); }
      `;
      const hl = document.createElement('div');
      hl.className = 'hl';
      const card = document.createElement('div');
      card.className = 'card';
      card.style.left = '20px';
      card.style.top = '20px';
      card.innerHTML = `<h4><span>Font Inspector</span><span id="f-pin">Hovering</span></h4><div id="f-body">Hover any text element on the page…</div><div class="acts"><button id="f-copy" type="button">Copy CSS</button><button id="f-exit" type="button">Exit</button></div>`;
      fs.append(st, hl, card);
      document.documentElement.appendChild(fHost);

      let pinned = false;
      let lastCss = '';
      const fBody = card.querySelector('#f-body') as HTMLDivElement;
      const fPin = card.querySelector('#f-pin') as HTMLSpanElement;

      const cleanup = () => {
        window.removeEventListener('mousemove', onMove, true);
        window.removeEventListener('click', onClick, true);
        window.removeEventListener('keydown', onEsc, true);
        fHost.remove();
      };
      const inspectEl = (el: Element) => {
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        hl.style.left = `${r.left}px`;
        hl.style.top = `${r.top}px`;
        hl.style.width = `${r.width}px`;
        hl.style.height = `${r.height}px`;
        lastCss = `font-family: ${cs.fontFamily};\nfont-size: ${cs.fontSize};\nfont-weight: ${cs.fontWeight};\nline-height: ${cs.lineHeight};\nletter-spacing: ${cs.letterSpacing};\ncolor: ${cs.color};\ntext-align: ${cs.textAlign};\nfont-style: ${cs.fontStyle};`;
        fBody.innerHTML = `
          <div class="row"><span>Family</span><span title="${cs.fontFamily}">${cs.fontFamily.split(',')[0]}</span></div>
          <div class="row"><span>Size / Weight</span><span>${cs.fontSize} / ${cs.fontWeight}</span></div>
          <div class="row"><span>Line / Tracking</span><span>${cs.lineHeight} / ${cs.letterSpacing}</span></div>
          <div class="row"><span>Color</span><span>${cs.color}</span></div>
          <div class="row"><span>Align / Style</span><span>${cs.textAlign} / ${cs.fontStyle}</span></div>
          <div class="row"><span>Box</span><span>${Math.round(r.width)} × ${Math.round(r.height)} px</span></div>
        `;
      };
      const onMove = (e: MouseEvent) => {
        if (pinned) return;
        const el = document.elementFromPoint(e.clientX, e.clientY);
        if (el && el !== fHost) {
          inspectEl(el);
          const lx = e.clientX + 290 > window.innerWidth ? e.clientX - 286 : e.clientX + 18;
          const ly = e.clientY + 210 > window.innerHeight ? e.clientY - 200 : e.clientY + 18;
          card.style.left = `${Math.max(10, lx)}px`;
          card.style.top = `${Math.max(10, ly)}px`;
        }
      };
      const onClick = (e: MouseEvent) => {
        const path = e.composedPath();
        if (path.includes(card)) return;
        e.preventDefault();
        e.stopPropagation();
        pinned = !pinned;
        fPin.textContent = pinned ? 'Pinned' : 'Hovering';
      };
      const onEsc = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); cleanup(); } };
      card.querySelector('#f-copy')?.addEventListener('click', (e) => {
        e.stopPropagation();
        if (lastCss) navigator.clipboard.writeText(lastCss).catch(() => {});
        fPin.textContent = 'Copied CSS!';
      });
      card.querySelector('#f-exit')?.addEventListener('click', (e) => { e.stopPropagation(); cleanup(); });
      window.addEventListener('mousemove', onMove, true);
      window.addEventListener('click', onClick, true);
      window.addEventListener('keydown', onEsc, true);
    });
  }

  function getMoreToolsWedges(): WedgeDef[] {
    const openTool = (tool: string) => {
      chrome.runtime.sendMessage({
        type: 'OPEN_TOOL',
        tool,
        pageUrl: window.location.href,
      });
      closeWheel();
    };
    return [
      // Ordered clockwise starting from top-left (11 o'clock)
      { id: 'mt-ruler', startDeg: 315, endDeg: 360, title: 'Ruler & Measure', sub: 'Measure pixels', detail: 'Drag on page to measure exact pixel distances', shortcut: 'Alt + R', icon: ICONS.ruler, ariaLabel: 'Ruler and Measure', onSelect: () => runRulerTool() },
      { id: 'mt-ocr', startDeg: 0, endDeg: 45, title: 'OCR', sub: 'Extract text', detail: 'Select any image or area to copy text instantly', shortcut: 'Alt + O', icon: ICONS.ocr, ariaLabel: 'OCR Text Extractor', onSelect: () => openTool('ocr') },
      { id: 'mt-redact', startDeg: 45, endDeg: 90, title: 'Blur & Redact', sub: 'Hide private', detail: 'Blur or redact sensitive data before capture', shortcut: 'Alt + B', icon: ICONS.blur, ariaLabel: 'Blur and Redact', onSelect: () => openTool('redact') },
      { id: 'mt-qr', startDeg: 90, endDeg: 135, title: 'QR Code', sub: 'Create or scan', detail: 'Generate a QR code for this tab or scan on screen', shortcut: 'Alt + Q', icon: ICONS.qr, ariaLabel: 'QR Code Generator and Scanner', onSelect: () => openTool('qr') },
      { id: 'mt-guide', startDeg: 135, endDeg: 180, title: 'Visual Guide', sub: 'Step-by-step', detail: 'Build clean step-by-step visual instructions', shortcut: 'Alt + G', icon: ICONS.guide, ariaLabel: 'Visual Guide Builder', onSelect: () => openTool('guide') },
      { id: 'mt-compress', startDeg: 180, endDeg: 225, title: 'Image Compress', sub: 'Reduce size', detail: 'Smart compression for faster local sharing', shortcut: 'Alt + C', icon: ICONS.compress, ariaLabel: 'Image Compress', onSelect: () => openTool('compress') },
      { id: 'mt-resize', startDeg: 225, endDeg: 270, title: 'Image Resize', sub: 'Change size', detail: 'Crop or scale captures to exact dimensions', shortcut: 'Alt + S', icon: ICONS.resize, ariaLabel: 'Image Resize', onSelect: () => openTool('resize') },
      { id: 'mt-font', startDeg: 270, endDeg: 315, title: 'Font Inspector', sub: 'Identify type', detail: 'Hover any text to inspect font family, size & weight', shortcut: 'Alt + F', icon: ICONS.font, ariaLabel: 'Font Inspector', onSelect: () => runFontInspector() },
    ];
  }

  function getConvertWedges(): WedgeDef[] {
    // 6 equal 60-degree wedges
    return [
      {
        id: 'conv-images',
        startDeg: 300,
        endDeg: 360,
        title: 'Images',
        sub: 'PNG, JPG, WebP…',
        icon: ICONS.images,
        ariaLabel: 'Convert Images',
        onSelect: () => openConvertWorkspace('images'),
      },
      {
        id: 'conv-docs',
        startDeg: 0,
        endDeg: 60,
        title: 'Documents',
        sub: 'TXT, MD, HTML…',
        icon: ICONS.docs,
        ariaLabel: 'Convert Documents',
        onSelect: () => openConvertWorkspace('documents'),
      },
      {
        id: 'conv-slides',
        startDeg: 60,
        endDeg: 120,
        title: 'Presentations',
        sub: 'PPT, PPTX, ODP',
        icon: ICONS.slides,
        ariaLabel: 'Convert Presentations',
        onSelect: () => openConvertWorkspace('presentations'),
      },
      {
        id: 'conv-media',
        startDeg: 120,
        endDeg: 180,
        title: 'Media',
        sub: 'MP4, WebM, MP3',
        icon: ICONS.media,
        ariaLabel: 'Convert Media',
        onSelect: () => openConvertWorkspace('media'),
      },
      {
        id: 'conv-sheets',
        startDeg: 180,
        endDeg: 240,
        title: 'Spreadsheets',
        sub: 'XLSX, CSV, ODS',
        icon: ICONS.sheets,
        ariaLabel: 'Convert Spreadsheets',
        onSelect: () => openConvertWorkspace('spreadsheets'),
      },
      {
        id: 'conv-pdf',
        startDeg: 240,
        endDeg: 300,
        title: 'PDF',
        sub: 'Merge, split…',
        icon: ICONS.pdf,
        ariaLabel: 'PDF Toolkit',
        onSelect: () => openConvertWorkspace('pdf'),
      },
    ];
  }

  async function runCountdown(seconds: number, isRecord: boolean): Promise<boolean> {
    if (seconds <= 0) return true;
    let cancelled = false;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        cancelled = true;
      }
    };
    window.addEventListener('keydown', onEsc, true);

    const pillHost = document.createElement('div');
    pillHost.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:2147483647;';
    const pillShadow = pillHost.attachShadow({ mode: 'closed' });
    const pillStyle = document.createElement('style');
    pillStyle.textContent = style.textContent;
    const pill = document.createElement('div');
    pill.className = `countdown-pill${isRecord ? ' record' : ''}`;
    pillShadow.append(pillStyle, pill);
    document.documentElement.appendChild(pillHost);

    try {
      for (let s = seconds; s > 0; s--) {
        if (cancelled) return false;
        pill.textContent = isRecord
          ? `Screenly: Recording in ${s}s… (Esc to cancel)`
          : `Screenly: Capturing in ${s}s… (Esc to cancel)`;
        await new Promise((r) => setTimeout(r, 1000));
      }
      if (cancelled) return false;
      pillHost.remove();
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      return true;
    } finally {
      window.removeEventListener('keydown', onEsc, true);
      pillHost.remove();
    }
  }

  async function triggerScreenshot(mode: CaptureMode) {
    const waitSec = captureDelay;
    hubState = 'capturing';
    hubStatusText = 'Capturing…';
    renderHub();

    closeWheel(async () => {
      if (waitSec > 0) {
        const ok = await runCountdown(waitSec, false);
        if (!ok) return;
      }
      chrome.runtime.sendMessage({
        type: 'POPUP_CAPTURE',
        mode,
        format: currentFormat,
        quickDownload,
      });
    });
  }

  async function captureEntireScreen() {
    if (!navigator.mediaDevices?.getDisplayMedia) {
      showToast('Entire screen capture is not supported in this browser.', true);
      return;
    }
    hubState = 'capturing';
    hubStatusText = 'Select screen…';
    renderHub();

    let stream: MediaStream | null = null;
    try {
      backdrop.style.visibility = 'hidden';
      stream = await navigator.mediaDevices.getDisplayMedia({
        video: { displaySurface: 'monitor' } as MediaTrackConstraints,
        audio: false,
      });
      hubState = 'processing';
      hubStatusText = 'Processing…';
      const video = document.createElement('video');
      video.srcObject = stream;
      video.muted = true;
      await video.play();
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

      const width = video.videoWidth || window.screen.width;
      const height = video.videoHeight || window.screen.height;
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas unavailable');
      ctx.drawImage(video, 0, 0, width, height);
      const dataUrl = canvas.toDataURL('image/png');

      hubState = 'saving';
      hubStatusText = 'Saving…';
      renderHub();

      const resp = (await chrome.runtime.sendMessage({
        type: 'ENTIRE_SCREEN_CAPTURED',
        dataUrl,
        width,
        height,
        format: currentFormat,
        quickDownload,
      })) as { ok: boolean; error?: string };

      if (!resp?.ok) throw new Error(resp?.error || 'Failed to save screen capture');
      backdrop.style.visibility = 'visible';
      closeWheel();
    } catch (err) {
      backdrop.style.visibility = 'visible';
      hubState = 'idle';
      hubStatusText = '';
      renderHub();
      const msg = err instanceof Error ? err.message : String(err);
      if (!msg.toLowerCase().includes('cancel') && !msg.toLowerCase().includes('permission')) {
        showToast(msg, true);
      } else {
        showToast('Screen capture cancelled.');
      }
    } finally {
      if (stream) stream.getTracks().forEach((t) => t.stop());
    }
  }

  function rgbToHex(r: number, g: number, b: number): string {
    const h = (n: number) => n.toString(16).padStart(2, '0').toUpperCase();
    return `#${h(r)}${h(g)}${h(b)}`;
  }

  function rgbToHsl(r: number, g: number, b: number): { h: number; s: number; l: number } {
    const rn = r / 255;
    const gn = g / 255;
    const bn = b / 255;
    const max = Math.max(rn, gn, bn);
    const min = Math.min(rn, gn, bn);
    const l = (max + min) / 2;
    let h = 0;
    let s = 0;
    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
      else if (max === gn) h = (bn - rn) / d + 2;
      else h = (rn - gn) / d + 4;
      h /= 6;
    }
    return {
      h: Math.round(h * 360),
      s: Math.round(s * 100),
      l: Math.round(l * 100),
    };
  }

  async function runColorPicker() {
    backdrop.style.visibility = 'hidden';
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

    let sampleCanvas: HTMLCanvasElement | null = null;
    let sampleCtx: CanvasRenderingContext2D | null = null;
    let colorFormat: 'hex' | 'rgb' | 'hsl' = 'hex';
    let saveHistory = true;
    let autoCopy = true;

    try {
      const prefs = await chrome.storage.local.get({
        colorFormat: 'hex',
        saveColorHistory: true,
        autoCopyColor: true,
      });
      colorFormat = (prefs.colorFormat as 'hex' | 'rgb' | 'hsl') || 'hex';
      saveHistory = prefs.saveColorHistory !== false;
      autoCopy = prefs.autoCopyColor !== false;

      const resp = (await chrome.runtime.sendMessage({
        type: 'FULLPAGE_CAPTURE_FRAME',
      })) as { ok: boolean; dataUrl?: string };

      if (!resp?.ok || !resp.dataUrl) {
        throw new Error('Could not capture viewport for Color Picker');
      }

      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('Failed to load viewport snapshot'));
        img.src = resp.dataUrl!;
      });

      sampleCanvas = document.createElement('canvas');
      sampleCanvas.width = img.naturalWidth || window.innerWidth;
      sampleCanvas.height = img.naturalHeight || window.innerHeight;
      sampleCtx = sampleCanvas.getContext('2d', { willReadFrequently: true });
      if (!sampleCtx) throw new Error('Canvas unavailable');
      sampleCtx.drawImage(img, 0, 0);
    } catch (err) {
      backdrop.style.visibility = 'visible';
      // Graceful fallback to native EyeDropper if snapshot isn't available
      if (window.EyeDropper) {
        try {
          const result = await new window.EyeDropper().open();
          await navigator.clipboard.writeText(result.sRGBHex);
          showToast(`Copied color ${result.sRGBHex}`);
        } catch { /* cancelled */ }
        return;
      }
      showToast(err instanceof Error ? err.message : 'Color Picker unavailable on this page.', true);
      return;
    }

    const pickerOverlay = document.createElement('div');
    pickerOverlay.style.cssText =
      'position:fixed;inset:0;z-index:2147483647;pointer-events:auto;cursor:none;';

    const card = document.createElement('div');
    card.style.cssText = [
      'position:fixed',
      'width:168px',
      'height:206px',
      'border-radius:16px',
      'border:2px solid rgba(255,255,255,0.9)',
      'box-shadow:0 18px 44px rgba(0,0,0,0.55)',
      'pointer-events:none',
      'overflow:hidden',
      'background:#0d1117',
      'display:flex',
      'flex-direction:column',
      'justify-content:space-between',
      'transform:translate(-9999px,-9999px)',
    ].join(';');

    const swatch = document.createElement('div');
    swatch.style.cssText =
      'position:relative;flex:1;display:grid;place-items:center;transition:background-color 0.04s linear;';

    const centerBox = document.createElement('div');
    centerBox.style.cssText =
      'width:14px;height:14px;border:1.5px solid rgba(255,255,255,0.95);border-radius:2px;box-shadow:0 0 0 1px rgba(0,0,0,0.45);';
    swatch.appendChild(centerBox);

    const readout = document.createElement('div');
    readout.style.cssText =
      'padding:10px 12px;font:700 11.5px/1.45 system-ui,-apple-system,sans-serif;letter-spacing:0.01em;background:rgba(13,17,23,0.45);color:#f8fafc;backdrop-filter:blur(6px);';
    readout.innerHTML = '<div>HEX: #0D1117</div><div>RGB: 13, 17, 23</div><div>HSL: 216, 28%, 7%</div>';

    // Movable sleek pencil / eyedropper pointer
    const pointer = document.createElement('div');
    pointer.style.cssText =
      'position:fixed;width:24px;height:24px;pointer-events:none;z-index:2147483647;transform:translate(-9999px,-9999px);filter:drop-shadow(0 2px 6px rgba(0,0,0,0.65));';
    pointer.innerHTML = `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="#ffffff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 5 4 4-9.5 9.5a2 2 0 0 1-1 .55L5 20l.95-3.5a2 2 0 0 1 .55-1Z" fill="rgba(15,23,42,0.85)"/><path d="m13 7 4 4"/></svg>`;

    const hint = document.createElement('div');
    hint.className = 'countdown-pill';
    hint.textContent = 'Click to pick & copy · Esc to cancel';

    card.append(swatch, readout);
    pickerOverlay.append(card, pointer, hint);
    shadow.appendChild(pickerOverlay);

    let lastHex = '#0D1117';
    let lastRgb = '13, 17, 23';
    let lastHsl = '216, 28%, 7%';

    const sampleAt = (clientX: number, clientY: number) => {
      if (!sampleCanvas || !sampleCtx) return;
      const sx = sampleCanvas.width / Math.max(1, window.innerWidth);
      const sy = sampleCanvas.height / Math.max(1, window.innerHeight);
      const px = Math.max(0, Math.min(sampleCanvas.width - 1, Math.round(clientX * sx)));
      const py = Math.max(0, Math.min(sampleCanvas.height - 1, Math.round(clientY * sy)));
      const d = sampleCtx.getImageData(px, py, 1, 1).data;
      const [r, g, b] = [d[0], d[1], d[2]];
      const hex = rgbToHex(r, g, b);
      const hsl = rgbToHsl(r, g, b);
      lastHex = hex;
      lastRgb = `${r}, ${g}, ${b}`;
      lastHsl = `${hsl.h}, ${hsl.s}%, ${hsl.l}%`;

      // Auto-contrast card border/readout text for light vs dark colors
      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      const isLight = lum > 0.62;
      card.style.background = hex;
      card.style.borderColor = isLight ? 'rgba(15,23,42,0.85)' : 'rgba(255,255,255,0.92)';
      centerBox.style.borderColor = isLight ? '#0f172a' : '#ffffff';
      readout.style.color = isLight ? '#0f172a' : '#f8fafc';
      readout.style.background = isLight ? 'rgba(255,255,255,0.52)' : 'rgba(13,17,23,0.42)';
      readout.innerHTML = `<div>HEX: ${hex}</div><div>RGB: ${lastRgb}</div><div>HSL: ${lastHsl}</div>`;

      // Position card smoothly beside cursor, keeping inside viewport
      const cardW = 168;
      const cardH = 206;
      const left = clientX + 26 + cardW > window.innerWidth ? clientX - cardW - 18 : clientX + 26;
      const top = clientY + 26 + cardH > window.innerHeight ? clientY - cardH - 18 : clientY + 26;
      card.style.transform = `translate(${Math.max(8, left)}px, ${Math.max(8, top)}px)`;
      // Pencil tip sits right at (clientX, clientY)
      pointer.style.transform = `translate(${clientX - 4}px, ${clientY - 20}px)`;
    };

    const cleanup = () => {
      window.removeEventListener('mousemove', onMove, true);
      window.removeEventListener('keydown', onEsc, true);
      pickerOverlay.remove();
      sampleCanvas = null;
      sampleCtx = null;
      backdrop.style.visibility = 'visible';
    };

    const onMove = (e: MouseEvent) => sampleAt(e.clientX, e.clientY);
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        cleanup();
      }
    };

    pickerOverlay.addEventListener('click', async (e) => {
      e.preventDefault();
      e.stopPropagation();
      const formatted =
        colorFormat === 'rgb'
          ? `rgb(${lastRgb})`
          : colorFormat === 'hsl'
            ? `hsl(${lastHsl})`
            : lastHex;
      cleanup();
      if (autoCopy) {
        try {
          await navigator.clipboard.writeText(formatted);
        } catch { /* ignore clipboard errors */ }
      }
      if (saveHistory) {
        try {
          const st = await chrome.storage.local.get({ screenly_color_history: [] });
          const list = Array.isArray(st.screenly_color_history) ? st.screenly_color_history : [];
          const next = [lastHex, ...list.filter((c: string) => c !== lastHex)].slice(0, 16);
          await chrome.storage.local.set({ screenly_color_history: next });
        } catch { /* ignore */ }
      }
      showToast(autoCopy ? `Copied ${formatted}` : `Picked ${formatted}`);
    });

    window.addEventListener('mousemove', onMove, true);
    window.addEventListener('keydown', onEsc, true);
  }

  function selectAreaForRecording(): Promise<{ x: number; y: number; width: number; height: number } | null> {
    return new Promise((resolve) => {
      const overlay = document.createElement('div');
      overlay.className = 'area-overlay';
      const hint = document.createElement('div');
      hint.className = 'area-hint';
      hint.textContent = 'Drag to select area to record • Press Esc to cancel';
      const box = document.createElement('div');
      box.className = 'area-box';
      overlay.append(box, hint);
      shadow.appendChild(overlay);

      let dragging = false;
      let sx = 0;
      let sy = 0;

      const done = (rect: { x: number; y: number; width: number; height: number } | null) => {
        window.removeEventListener('keydown', onEsc, true);
        window.removeEventListener('mousemove', onMove, true);
        window.removeEventListener('mouseup', onUp, true);
        overlay.remove();
        resolve(rect);
      };
      const onEsc = (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          done(null);
        }
      };
      const onMove = (e: MouseEvent) => {
        if (!dragging) return;
        const x = Math.min(sx, e.clientX);
        const y = Math.min(sy, e.clientY);
        const width = Math.abs(e.clientX - sx);
        const height = Math.abs(e.clientY - sy);
        box.style.left = `${x}px`;
        box.style.top = `${y}px`;
        box.style.width = `${width}px`;
        box.style.height = `${height}px`;
      };
      const onUp = (e: MouseEvent) => {
        if (!dragging) return;
        dragging = false;
        const x = Math.min(sx, e.clientX);
        const y = Math.min(sy, e.clientY);
        const width = Math.abs(e.clientX - sx);
        const height = Math.abs(e.clientY - sy);
        done(width >= 16 && height >= 16 ? { x, y, width, height } : null);
      };

      overlay.addEventListener('mousedown', (e) => {
        if (e.button !== 0) return;
        dragging = true;
        sx = e.clientX;
        sy = e.clientY;
        box.style.display = 'block';
        box.style.left = `${sx}px`;
        box.style.top = `${sy}px`;
        box.style.width = '0px';
        box.style.height = '0px';
      });
      window.addEventListener('mousemove', onMove, true);
      window.addEventListener('mouseup', onUp, true);
      window.addEventListener('keydown', onEsc, true);
    });
  }

  function mountWebcamPip(stream: MediaStream) {
    removeWebcamPip();
    const pip = document.createElement('div');
    pip.className = 'webcam-pip';
    const video = document.createElement('video');
    video.srcObject = stream;
    video.muted = true;
    video.autoplay = true;
    video.playsInline = true;
    pip.appendChild(video);

    let dragging = false;
    let ox = 0;
    let oy = 0;
    pip.addEventListener('mousedown', (e) => {
      dragging = true;
      const r = pip.getBoundingClientRect();
      ox = e.clientX - r.left;
      oy = e.clientY - r.top;
      pip.style.cursor = 'grabbing';
    });
    window.addEventListener('mousemove', (e) => {
      if (!dragging) return;
      pip.style.left = `${Math.max(8, Math.min(window.innerWidth - 132, e.clientX - ox))}px`;
      pip.style.top = `${Math.max(8, Math.min(window.innerHeight - 132, e.clientY - oy))}px`;
      pip.style.right = 'auto';
      pip.style.bottom = 'auto';
    });
    window.addEventListener('mouseup', () => {
      if (dragging) {
        dragging = false;
        pip.style.cursor = 'grab';
      }
    });

    shadow.appendChild(pip);
    webcamPipEl = pip;
  }

  function removeWebcamPip() {
    if (webcamPipEl) {
      webcamPipEl.remove();
      webcamPipEl = null;
    }
  }

  function cleanupRecordingResources() {
    if (elapsedTimer) {
      window.clearInterval(elapsedTimer);
      elapsedTimer = null;
    }
    if (cropRafId !== null) {
      cancelAnimationFrame(cropRafId);
      cropRafId = null;
    }
    if (cropVideo) {
      cropVideo.srcObject = null;
      cropVideo = null;
    }
    if (displayStream) {
      displayStream.getTracks().forEach((t) => t.stop());
      displayStream = null;
    }
    if (micStream) {
      micStream.getTracks().forEach((t) => t.stop());
      micStream = null;
    }
    if (webcamStream) {
      webcamStream.getTracks().forEach((t) => t.stop());
      webcamStream = null;
    }
    if (audioCtx) {
      audioCtx.close().catch(() => {});
      audioCtx = null;
    }
    removeWebcamPip();
    mediaRecorder = null;
    isMinimized = false;
    backdrop.classList.remove('minimized');
    miniPill.classList.add('hidden');
  }

  async function startRecording() {
    if (!navigator.mediaDevices?.getDisplayMedia) {
      showToast('Screen recording is not supported in this browser.', true);
      return;
    }

    let areaRect: { x: number; y: number; width: number; height: number } | null = null;
    if (recPrefs.source === 'area') {
      backdrop.style.visibility = 'hidden';
      areaRect = await selectAreaForRecording();
      backdrop.style.visibility = 'visible';
      if (!areaRect) {
        showToast('Area selection cancelled.');
        return;
      }
    }

    const q = QUALITY_MAP[recPrefs.quality];
    const videoConstraints: MediaTrackConstraints & { displaySurface?: string } = {
      width: { ideal: q.width },
      height: { ideal: q.height },
      frameRate: { ideal: q.fps, max: 30 },
    };
    if (recPrefs.source === 'screen') videoConstraints.displaySurface = 'monitor';
    if (recPrefs.source === 'window') videoConstraints.displaySurface = 'window';

    try {
      backdrop.style.visibility = 'hidden';
      const displayOpts: DisplayMediaStreamOptions & { preferCurrentTab?: boolean } = {
        video: videoConstraints,
        audio: recPrefs.tabAudio,
      };
      if (recPrefs.source === 'tab' || recPrefs.source === 'area') {
        displayOpts.preferCurrentTab = true;
      }

      displayStream = await navigator.mediaDevices.getDisplayMedia(displayOpts);

      if (recPrefs.microphone) {
        try {
          micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
        } catch {
          showToast('Microphone permission denied — recording without mic.', true);
        }
      }

      if (recPrefs.webcam) {
        try {
          webcamStream = await navigator.mediaDevices.getUserMedia({
            video: { width: { ideal: 320 }, height: { ideal: 320 } },
            audio: false,
          });
          mountWebcamPip(webcamStream);
        } catch {
          showToast('Webcam permission denied — recording without webcam.', true);
        }
      }

      // Countdown before recording actually begins
      if (recPrefs.countdown > 0) {
        recState = 'countdown';
        const ok = await runCountdown(recPrefs.countdown, true);
        if (!ok) {
          cleanupRecordingResources();
          recState = 'idle';
          backdrop.style.visibility = 'visible';
          renderAll();
          return;
        }
      }

      // Build final video stream (with optional local canvas crop for Selected Area)
      let finalVideoTrack = displayStream.getVideoTracks()[0];
      if (recPrefs.source === 'area' && areaRect) {
        const video = document.createElement('video');
        video.srcObject = displayStream;
        video.muted = true;
        await video.play();
        cropVideo = video;

        const scaleX = video.videoWidth / Math.max(1, window.innerWidth);
        const scaleY = video.videoHeight / Math.max(1, window.innerHeight);
        const sx = Math.max(0, Math.round(areaRect.x * scaleX));
        const sy = Math.max(0, Math.round(areaRect.y * scaleY));
        const sw = Math.max(2, Math.round(areaRect.width * scaleX));
        const sh = Math.max(2, Math.round(areaRect.height * scaleY));

        const canvas = document.createElement('canvas');
        canvas.width = sw;
        canvas.height = sh;
        const ctx = canvas.getContext('2d');
        const drawLoop = () => {
          if (ctx && cropVideo) {
            ctx.drawImage(cropVideo, sx, sy, sw, sh, 0, 0, sw, sh);
            cropRafId = requestAnimationFrame(drawLoop);
          }
        };
        drawLoop();
        const croppedStream = canvas.captureStream(30);
        finalVideoTrack = croppedStream.getVideoTracks()[0];
      }

      // Mix audio tracks locally when both tab audio and mic are active
      const outTracks: MediaStreamTrack[] = [finalVideoTrack];
      const dispAudio = displayStream.getAudioTracks();
      const micAudio = micStream ? micStream.getAudioTracks() : [];

      if (dispAudio.length > 0 && micAudio.length > 0) {
        audioCtx = new AudioContext();
        const dest = audioCtx.createMediaStreamDestination();
        audioCtx.createMediaStreamSource(new MediaStream(dispAudio)).connect(dest);
        audioCtx.createMediaStreamSource(new MediaStream(micAudio)).connect(dest);
        outTracks.push(...dest.stream.getAudioTracks());
      } else if (dispAudio.length > 0) {
        outTracks.push(...dispAudio);
      } else if (micAudio.length > 0) {
        outTracks.push(...micAudio);
      }

      const finalStream = new MediaStream(outTracks);
      const mimeType = pickSupportedMimeType();
      recordedChunks = [];
      mediaRecorder = new MediaRecorder(finalStream, { mimeType });

      mediaRecorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) recordedChunks.push(ev.data);
      };

      mediaRecorder.onstop = () => {
        const blob = new Blob(recordedChunks, { type: mimeType });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = buildRecordingFilename();
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 5000);
        cleanupRecordingResources();
        recState = 'idle';
        elapsedSec = 0;
        backdrop.style.visibility = 'visible';
        renderAll();
        showToast('Recording saved locally as WebM!');
      };

      // Handle user clicking browser's native "Stop sharing" button
      displayStream.getVideoTracks()[0].addEventListener('ended', () => {
        if (mediaRecorder && mediaRecorder.state !== 'inactive') {
          mediaRecorder.stop();
        }
      });

      mediaRecorder.start(250);
      recState = 'recording';
      elapsedSec = 0;
      elapsedTimer = window.setInterval(() => {
        if (recState === 'recording') {
          elapsedSec += 1;
          updateTimerLabels();
        }
      }, 1000);

      backdrop.style.visibility = 'visible';
      renderAll();
    } catch (err) {
      backdrop.style.visibility = 'visible';
      cleanupRecordingResources();
      recState = 'idle';
      renderAll();
      const msg = err instanceof Error ? err.message : String(err);
      if (!msg.toLowerCase().includes('cancel') && !msg.toLowerCase().includes('denied')) {
        showToast(msg, true);
      } else {
        showToast('Recording permission cancelled.');
      }
    }
  }

  function togglePauseResume() {
    if (!mediaRecorder) return;
    if (recState === 'recording' && mediaRecorder.state === 'recording') {
      mediaRecorder.pause();
      recState = 'paused';
      renderAll();
    } else if (recState === 'paused' && mediaRecorder.state === 'paused') {
      mediaRecorder.resume();
      recState = 'recording';
      renderAll();
    }
  }

  function stopRecording() {
    if (mediaRecorder && mediaRecorder.state !== 'inactive') {
      mediaRecorder.stop();
    } else {
      cleanupRecordingResources();
      recState = 'idle';
      renderAll();
    }
  }

  function updateTimerLabels() {
    const label = formatElapsed(elapsedSec);
    const hubTime = hub.querySelector('.rec-timer');
    if (hubTime) hubTime.textContent = label;
    const miniTime = miniPill.querySelector('.mini-time');
    if (miniTime) miniTime.textContent = label;
  }

  const recGlowFrame = document.createElement('div');
  recGlowFrame.className = 'rec-glow-frame hidden';
  shadow.appendChild(recGlowFrame);

  let miniDockCollapsed = false;
  let miniDockPinned = true;

  function renderMiniPill() {
    const isLive = recState === 'recording' || recState === 'paused';
    recGlowFrame.classList.toggle('hidden', !isLive);
    recGlowFrame.classList.toggle('paused', recState === 'paused');

    const pinIcon = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/></svg>`;
    const collapseIcon = miniDockCollapsed
      ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>`
      : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="4 14 10 14 10 20"/><polyline points="20 10 14 10 14 4"/><line x1="14" y1="10" x2="21" y2="3"/><line x1="3" y1="21" x2="10" y2="14"/></svg>`;

    if (miniDockCollapsed) {
      miniPill.innerHTML = `
        <span class="mini-rec-badge${recState === 'paused' ? ' paused' : ''}">
          <span class="rec-dot" style="${recState === 'paused' ? 'background:#f59e0b;box-shadow:0 0 8px #f59e0b;animation:none;' : ''}"></span>
          <span class="mini-time">${formatElapsed(elapsedSec)}</span>
        </span>
        <button type="button" class="pause-btn mini-pause" title="${recState === 'paused' ? 'Resume' : 'Pause'}" aria-label="${recState === 'paused' ? 'Resume' : 'Pause'}">
          <svg viewBox="0 0 24 24">${recState === 'paused' ? ICONS.play : ICONS.pause}</svg>
        </button>
        <button type="button" class="stop mini-stop" title="Stop recording" aria-label="Stop recording">
          <svg viewBox="0 0 24 24">${ICONS.stop}</svg>
        </button>
        <button type="button" class="mini-collapse" title="Expand controls" aria-label="Expand controls">
          ${collapseIcon}
        </button>
      `;
    } else {
      miniPill.innerHTML = `
        <div class="mini-grip" aria-hidden="true"><span></span><span></span><span></span><span></span><span></span><span></span></div>
        <span class="mini-rec-badge${recState === 'paused' ? ' paused' : ''}">
          <span class="rec-dot" style="${recState === 'paused' ? 'background:#f59e0b;box-shadow:0 0 8px #f59e0b;animation:none;' : ''}"></span>
          <span>${recState === 'paused' ? 'PAUSED' : 'REC'}</span>
        </span>
        <span class="mini-time">${formatElapsed(elapsedSec)}</span>
        <div class="mini-eq" aria-hidden="true"><span></span><span></span><span></span><span></span></div>
        <span class="mini-sep"></span>
        <button type="button" class="mini-mic${recPrefs.microphone ? ' active-opt' : ''}" title="${recPrefs.microphone ? 'Mute microphone' : 'Unmute microphone'}" aria-label="Toggle microphone">
          <svg viewBox="0 0 24 24">${ICONS.mic}</svg>
        </button>
        <button type="button" class="mini-cam${recPrefs.webcam ? ' active-opt' : ''}" title="${recPrefs.webcam ? 'Hide webcam' : 'Show webcam'}" aria-label="Toggle webcam">
          <svg viewBox="0 0 24 24">${ICONS.record}</svg>
        </button>
        <button type="button" class="mini-audio${recPrefs.tabAudio ? ' active-opt' : ''}" title="${recPrefs.tabAudio ? 'Mute tab audio' : 'Unmute tab audio'}" aria-label="Toggle tab audio">
          <svg viewBox="0 0 24 24">${ICONS.tabAudio}</svg>
        </button>
        <span class="mini-sep"></span>
        <button type="button" class="mini-snap" title="Take screenshot snapshot" aria-label="Take screenshot">
          <svg viewBox="0 0 24 24">${ICONS.camera}</svg>
        </button>
        <span class="mini-sep"></span>
        <button type="button" class="pause-btn mini-pause" title="${recState === 'paused' ? 'Resume' : 'Pause'}" aria-label="${recState === 'paused' ? 'Resume' : 'Pause'}">
          <svg viewBox="0 0 24 24">${recState === 'paused' ? ICONS.play : ICONS.pause}</svg>
        </button>
        <button type="button" class="stop mini-stop" title="Stop recording" aria-label="Stop recording">
          <svg viewBox="0 0 24 24">${ICONS.stop}</svg>
        </button>
        <span class="mini-sep"></span>
        <button type="button" class="mini-pin${miniDockPinned ? ' active-opt' : ''}" title="${miniDockPinned ? 'Unpin toolbar' : 'Pin toolbar'}" aria-label="Pin toolbar">
          ${pinIcon}
        </button>
        <button type="button" class="mini-collapse" title="Collapse toolbar" aria-label="Collapse toolbar">
          ${collapseIcon}
        </button>
        <button type="button" class="mini-settings" title="Settings" aria-label="Open settings">
          <svg viewBox="0 0 24 24">${ICONS.settings}</svg>
        </button>
      `;
    }

    miniPill.querySelector('.mini-mic')?.addEventListener('click', (e) => {
      e.stopPropagation();
      recPrefs.microphone = !recPrefs.microphone;
      if (micStream) {
        micStream.getAudioTracks().forEach((t) => {
          t.enabled = recPrefs.microphone;
        });
      }
      saveRecPrefs();
      showToast(recPrefs.microphone ? 'Microphone unmuted' : 'Microphone muted');
      renderMiniPill();
    });
    miniPill.querySelector('.mini-cam')?.addEventListener('click', (e) => {
      e.stopPropagation();
      recPrefs.webcam = !recPrefs.webcam;
      if (webcamPipEl) {
        webcamPipEl.style.display = recPrefs.webcam ? '' : 'none';
      }
      saveRecPrefs();
      showToast(recPrefs.webcam ? 'Webcam visible' : 'Webcam hidden');
      renderMiniPill();
    });
    miniPill.querySelector('.mini-audio')?.addEventListener('click', (e) => {
      e.stopPropagation();
      recPrefs.tabAudio = !recPrefs.tabAudio;
      if (displayStream) {
        displayStream.getAudioTracks().forEach((t) => {
          t.enabled = recPrefs.tabAudio;
        });
      }
      saveRecPrefs();
      showToast(recPrefs.tabAudio ? 'Tab audio unmuted' : 'Tab audio muted');
      renderMiniPill();
    });
    miniPill.querySelector('.mini-snap')?.addEventListener('click', async (e) => {
      e.stopPropagation();
      miniPill.style.visibility = 'hidden';
      recGlowFrame.style.visibility = 'hidden';
      await new Promise((r) => window.setTimeout(r, 90));
      chrome.runtime.sendMessage({
        type: 'POPUP_CAPTURE',
        mode: 'visible',
        format: currentFormat,
        quickDownload,
      });
      window.setTimeout(() => {
        miniPill.style.visibility = '';
        recGlowFrame.style.visibility = '';
      }, 220);
    });
    miniPill.querySelector('.mini-pause')?.addEventListener('click', (e) => {
      e.stopPropagation();
      togglePauseResume();
    });
    miniPill.querySelector('.mini-stop')?.addEventListener('click', (e) => {
      e.stopPropagation();
      stopRecording();
    });
    miniPill.querySelector('.mini-pin')?.addEventListener('click', (e) => {
      e.stopPropagation();
      miniDockPinned = !miniDockPinned;
      showToast(miniDockPinned ? 'Toolbar pinned' : 'Toolbar unpinned');
      renderMiniPill();
    });
    miniPill.querySelector('.mini-collapse')?.addEventListener('click', (e) => {
      e.stopPropagation();
      miniDockCollapsed = !miniDockCollapsed;
      renderMiniPill();
    });
    miniPill.querySelector('.mini-settings')?.addEventListener('click', (e) => {
      e.stopPropagation();
      chrome.runtime.sendMessage({ type: 'OPEN_SETTINGS' });
    });
  }

  function renderModeBar() {
    modeMenu.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach((item) => {
      item.classList.toggle('active', item.dataset.mode === wheelMode);
    });
    const chev = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="opacity:0.75;margin-left:2px"><path d="m6 9 6 6 6-6"/></svg>`;
    if (wheelMode === 'screenshot') {
      backBtn.classList.add('hidden');
      modePill.innerHTML = `<span class="mode-icon"><svg viewBox="0 0 24 24">${ICONS.camera}</svg></span><span>Screenshot Mode</span>${chev}`;
    } else if (wheelMode === 'convert') {
      backBtn.classList.remove('hidden');
      modePill.innerHTML = `<span class="mode-icon" style="color:#b78bfa"><svg viewBox="0 0 24 24">${ICONS.convert}</svg></span><span>Convert — Universal</span>${chev}`;
    } else if (wheelMode === 'tools') {
      backBtn.classList.remove('hidden');
      modePill.innerHTML = `<span class="mode-icon" style="color:#38bdf8"><svg viewBox="0 0 24 24">${ICONS.moreTools}</svg></span><span>More Tools</span>${chev}`;
    } else {
      backBtn.classList.remove('hidden');
      modePill.innerHTML = `<span class="rec-dot"></span><span>Screen Record</span>${chev}`;
    }
  }

  function renderWedges() {
    svg.innerHTML = '';

    const defs =
      wheelMode === 'screenshot'
        ? getScreenshotWedges()
        : wheelMode === 'convert'
          ? getConvertWedges()
          : wheelMode === 'tools'
            ? getMoreToolsWedges()
            : getRecordWedges();
    defs.forEach((def, idx) => {
      const start = def.startDeg + GAP_DEG / 2;
      const end = def.endDeg - GAP_DEG / 2;
      const mid = (start + end) / 2;
      const contentPos = polar((R_INNER + R_OUTER) / 2, mid);

      const g = document.createElementNS(svgNS, 'g');
      g.setAttribute(
        'class',
        `wedge${def.accentRed ? ' accent-red' : ''}${def.accentPurple ? ' accent-purple' : ''}${def.active ? ' active' : ''}`
      );
      g.setAttribute('data-id', def.id);
      g.setAttribute('role', 'button');
      g.setAttribute('tabindex', '0');
      g.setAttribute('aria-label', def.ariaLabel);
      g.style.animationDelay = `${idx * 22}ms`;

      const path = document.createElementNS(svgNS, 'path');
      path.setAttribute('class', 'slice');
      path.setAttribute('d', wedgePath(start, end));

      const iconGroup = document.createElementNS(svgNS, 'g');
      iconGroup.setAttribute('class', 'icon');
      iconGroup.setAttribute(
        'transform',
        `translate(${(contentPos.x - 10).toFixed(1)}, ${(contentPos.y - 26).toFixed(1)}) scale(0.84)`
      );
      iconGroup.innerHTML = def.icon;

      const titleEl = document.createElementNS(svgNS, 'text');
      titleEl.setAttribute('class', 'title');
      titleEl.setAttribute('x', contentPos.x.toFixed(1));
      titleEl.setAttribute('y', (contentPos.y + 6).toFixed(1));
      titleEl.textContent = def.title;

      const subEl = document.createElementNS(svgNS, 'text');
      subEl.setAttribute('class', 'sub');
      subEl.setAttribute('x', contentPos.x.toFixed(1));
      subEl.setAttribute('y', (contentPos.y + 20).toFixed(1));
      subEl.textContent = def.sub;

      g.append(path, iconGroup, titleEl, subEl);
      g.addEventListener('mouseenter', () => {
        if (wheelMode === 'tools' && def.detail) {
          renderToolsHubPreview(def);
        }
      });
      g.addEventListener('mouseleave', () => {
        if (wheelMode === 'tools') {
          renderHub();
        }
      });
      g.addEventListener('click', (e) => {
        e.stopPropagation();
        def.onSelect();
      });
      g.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          e.stopPropagation();
          def.onSelect();
        }
      });

      svg.appendChild(g);
    });
  }

  function renderToolsHubPreview(def: WedgeDef) {
    hub.innerHTML = `
      <div class="tools-hub-preview-icon">
        <svg viewBox="0 0 24 24" width="19" height="19">${def.icon}</svg>
      </div>
      <div class="hub-title" style="font-size:13.5px;">${def.title}</div>
      <div class="rec-sub" style="font-size:9.8px;max-width:138px;line-height:1.3;color:#cbd5e1;">${def.detail ?? def.sub}</div>
      ${def.shortcut ? `<span class="tools-hub-shortcut">${def.shortcut}</span>` : ''}
    `;
  }

  function renderHub() {
    hub.dataset.state = hubState;

    if (wheelMode === 'screenshot') {
      const fmtButtonsHtml = FORMAT_LIST.map(
        (fmt) =>
          `<button type="button" class="fmt-btn${fmt === currentFormat ? ' active' : ''}" data-fmt="${fmt}" aria-pressed="${fmt === currentFormat}">${FORMAT_LABELS[fmt]}</button>`
      ).join('');

      hub.innerHTML = `
        <div class="hub-brand">
          <div class="hub-logo">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M16.5 7.5C16.5 5.84 14.48 4.5 12 4.5C9.52 4.5 7.5 5.84 7.5 7.5C7.5 9.16 9.2 10.1 12 10.75C14.8 11.4 16.5 12.34 16.5 14.5C16.5 16.43 14.48 18 12 18C9.52 18 7.5 16.43 7.5 14.5" stroke="#ffffff" stroke-width="2.6" stroke-linecap="round"/>
              <circle cx="16.8" cy="6.8" r="1.5" fill="#ffffff" fill-opacity="0.85"/>
            </svg>
          </div>
          <div class="hub-title">Screenly</div>
        </div>
        <div class="fmt-grid" role="group" aria-label="Export format">
          ${fmtButtonsHtml}
        </div>
        <div class="hub-row">
          <button type="button" class="hub-chip${quickDownload ? ' active' : ''}" data-action="quick" aria-pressed="${quickDownload}">
            <svg viewBox="0 0 24 24">${ICONS.images}</svg><span>${quickDownload ? 'Instant' : 'Preview'}</span>
          </button>
          <button type="button" class="hub-chip${captureDelay > 0 ? ' active' : ''}" data-action="timer" title="Capture timer delay">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M10 2h4"/></svg><span>${captureDelay}s</span>
          </button>
        </div>
        <div class="hub-row">
          <button type="button" class="icon-btn" data-action="history" title="History" aria-label="Open capture history">
            <svg viewBox="0 0 24 24">${ICONS.history}</svg>
          </button>
          <button type="button" class="icon-btn" data-action="settings" title="Settings" aria-label="Open settings">
            <svg viewBox="0 0 24 24">${ICONS.settings}</svg>
          </button>
        </div>
        <div class="hub-status">${hubStatusText}</div>
      `;

      hub.querySelectorAll<HTMLButtonElement>('[data-fmt]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const fmt = btn.dataset.fmt as ExportFormat;
          currentFormat = fmt;
          savePrefs();
          renderHub();
        });
      });

      hub.querySelector('[data-action="quick"]')?.addEventListener('click', (e) => {
        e.stopPropagation();
        quickDownload = !quickDownload;
        savePrefs();
        renderHub();
      });

      hub.querySelector('[data-action="timer"]')?.addEventListener('click', (e) => {
        e.stopPropagation();
        captureDelay = captureDelay === 0 ? 3 : captureDelay === 3 ? 5 : 0;
        renderHub();
      });

      hub.querySelector('[data-action="history"]')?.addEventListener('click', (e) => {
        e.stopPropagation();
        chrome.runtime.sendMessage({ type: 'OPEN_HISTORY' });
        closeWheel();
      });

      hub.querySelector('[data-action="settings"]')?.addEventListener('click', (e) => {
        e.stopPropagation();
        chrome.runtime.sendMessage({ type: 'OPEN_SETTINGS' });
        closeWheel();
      });
      return;
    }

    if (wheelMode === 'tools') {
      hub.innerHTML = `
        <div class="tools-hub-badge">
          <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/></svg>
        </div>
        <div class="hub-title" style="font-size:14.5px;">More Tools</div>
        <div class="rec-sub" style="font-size:10px;max-width:136px;line-height:1.3;">Everyday tools, all in one place.</div>
        <button type="button" class="tools-hub-btn" data-action="tools-back">← Back to Main</button>
      `;
      hub.querySelector('[data-action="tools-back"]')?.addEventListener('click', (e) => {
        e.stopPropagation();
        switchMode('screenshot');
      });
      return;
    }

    if (wheelMode === 'convert') {
      hub.innerHTML = `
        <div style="color:#c084fc;display:flex;"><svg width="24" height="24" viewBox="0 0 24 24">${ICONS.upload}</svg></div>
        <div class="hub-title" style="font-size:12px;">Upload or Drop</div>
        <div class="rec-sub" style="font-size:9.2px;">Paste image · Auto-detect</div>
        <input id="conv-file-input" type="file" multiple class="hidden" />
        <button type="button" class="conv-btn" data-action="conv-upload">
          <svg viewBox="0 0 24 24">${ICONS.upload}</svg>
          <span>Upload Files</span>
        </button>
      `;

      const fileInput = hub.querySelector('#conv-file-input') as HTMLInputElement;
      fileInput.addEventListener('change', () => {
        if (fileInput.files && fileInput.files.length > 0) {
          openConvertWorkspace('images', fileInput.files);
        }
      });

      hub.querySelector('[data-action="conv-upload"]')?.addEventListener('click', (e) => {
        e.stopPropagation();
        fileInput.click();
      });
      return;
    }

    // Screen Record Hub
    if (recState === 'recording' || recState === 'paused') {
      hub.innerHTML = `
        <div class="rec-badge ${recState === 'paused' ? 'paused' : 'live'}">
          <div class="rec-badge-inner"></div>
        </div>
        <div class="rec-sub">${recState === 'paused' ? 'Paused' : 'Recording'}</div>
        <div class="rec-timer">${formatElapsed(elapsedSec)}</div>
        <div class="hub-row">
          <button type="button" class="rec-ctrl-btn" data-action="pause" aria-label="${recState === 'paused' ? 'Resume recording' : 'Pause recording'}" title="${recState === 'paused' ? 'Resume' : 'Pause'}">
            <svg viewBox="0 0 24 24">${recState === 'paused' ? ICONS.play : ICONS.pause}</svg>
          </button>
          <button type="button" class="rec-ctrl-btn stop" data-action="stop" aria-label="Stop recording" title="Stop & Save">
            <svg viewBox="0 0 24 24">${ICONS.stop}</svg>
          </button>
          <button type="button" class="rec-ctrl-btn" data-action="minimize" aria-label="Minimize controls" title="Minimize">
            <svg viewBox="0 0 24 24">${ICONS.minimize}</svg>
          </button>
        </div>
      `;

      hub.querySelector('[data-action="pause"]')?.addEventListener('click', (e) => {
        e.stopPropagation();
        togglePauseResume();
      });
      hub.querySelector('[data-action="stop"]')?.addEventListener('click', (e) => {
        e.stopPropagation();
        stopRecording();
      });
      hub.querySelector('[data-action="minimize"]')?.addEventListener('click', (e) => {
        e.stopPropagation();
        setMinimized(true);
      });
      return;
    }

    const srcLabels: Record<RecordSource, string> = {
      tab: 'Current Tab',
      screen: 'Entire Screen',
      window: 'App Window',
      area: 'Selected Area',
    };

    hub.innerHTML = `
      <div class="rec-badge">
        <div class="rec-badge-inner"></div>
      </div>
      <div class="hub-title">Screen Record</div>
      <div class="rec-sub">${srcLabels[recPrefs.source]}</div>
      <div class="hub-row">
        <button type="button" class="hub-chip active" data-action="rec-countdown" title="Recording countdown">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 1.5M9 2h6"/></svg>
          <span>${recPrefs.countdown}s</span>
        </button>
        <button type="button" class="icon-btn" data-action="rec-settings" title="Settings" aria-label="Open settings">
          <svg viewBox="0 0 24 24">${ICONS.settings}</svg>
        </button>
      </div>
      <button type="button" class="rec-start-btn" data-action="rec-start">
        <span class="rec-start-dot"></span>
        <span>Start Recording</span>
      </button>
    `;

    hub.querySelector('[data-action="rec-countdown"]')?.addEventListener('click', (e) => {
      e.stopPropagation();
      recPrefs.countdown = recPrefs.countdown === 0 ? 3 : recPrefs.countdown === 3 ? 5 : 0;
      saveRecPrefs();
      renderHub();
    });

    hub.querySelector('[data-action="rec-settings"]')?.addEventListener('click', (e) => {
      e.stopPropagation();
      closeWheel(() => chrome.runtime.sendMessage({ type: 'OPEN_SETTINGS' }));
    });

    hub.querySelector('[data-action="rec-start"]')?.addEventListener('click', (e) => {
      e.stopPropagation();
      startRecording();
    });
  }

  function renderAll() {
    renderModeBar();
    renderWedges();
    renderHub();
    renderMiniPill();
  }

  function onKeyDown(e: KeyboardEvent) {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      if ((wheelMode === 'record' || wheelMode === 'convert' || wheelMode === 'tools') && recState === 'idle') {
        switchMode('screenshot');
      } else {
        closeWheel();
      }
      return;
    }
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      const focusables = Array.from(
        shadow.querySelectorAll<HTMLElement>('.wedge, .hub button, .back-btn:not(.hidden)')
      );
      if (focusables.length === 0) return;
      const idx = focusables.indexOf(shadow.activeElement as HTMLElement);
      const dir = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1;
      const next = (idx + dir + focusables.length) % focusables.length;
      e.preventDefault();
      focusables[next].focus();
    }
  }

  // Drag & drop + clipboard image paste for Convert wheel
  wheelWrap.addEventListener('dragover', (e) => {
    e.preventDefault();
    if (wheelMode === 'convert') {
      wheelWrap.classList.add('drag-over');
    }
  });
  wheelWrap.addEventListener('dragleave', () => {
    wheelWrap.classList.remove('drag-over');
  });
  wheelWrap.addEventListener('drop', (e) => {
    e.preventDefault();
    wheelWrap.classList.remove('drag-over');
    if (wheelMode !== 'convert') switchMode('convert');
    if (e.dataTransfer?.files && e.dataTransfer.files.length > 0) {
      openConvertWorkspace('images', e.dataTransfer.files);
    }
  });
  const onPaste = (e: ClipboardEvent) => {
    if (wheelMode !== 'convert') return;
    const files = e.clipboardData?.files;
    if (files && files.length > 0) {
      e.preventDefault();
      openConvertWorkspace('images', files);
    }
  };
  window.addEventListener('paste', onPaste);

  backBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (recState === 'recording' || recState === 'paused') {
      setMinimized(true);
      return;
    }
    switchMode('screenshot');
  });

  backdrop.addEventListener('click', () => closeWheel());
  wheelWrap.addEventListener('click', (e) => e.stopPropagation());
  window.addEventListener('keydown', onKeyDown, true);

  wheelWrap.append(svg, hub);
  backdrop.append(modeBar, wheelWrap);
  shadow.append(style, backdrop, miniPill, toastEl);
  document.documentElement.appendChild(host);

  renderAll();

  chrome.storage.local
    .get({
      ...DEFAULT_PREFS,
      captureDelay: 0,
      wheelSize: 'medium',
      enableAnimations: true,
      reducedMotion: false,
      screenly_rec_prefs: DEFAULT_REC_PREFS,
    })
    .then((stored) => {
      currentFormat = (stored.defaultFormat as ExportFormat) ?? 'png';
      quickDownload = Boolean(stored.quickDownload);
      if (stored.captureDelay === 0 || stored.captureDelay === 3 || stored.captureDelay === 5) {
        captureDelay = stored.captureDelay;
      }
      if (stored.wheelSize === 'small') {
        wheelWrap.style.width = 'min(400px, 90vw)';
        wheelWrap.style.height = 'min(400px, 90vw)';
      } else if (stored.wheelSize === 'large') {
        wheelWrap.style.width = 'min(520px, 94vw)';
        wheelWrap.style.height = 'min(520px, 94vw)';
      }
      if (stored.enableAnimations === false || stored.reducedMotion === true) {
        wheelWrap.style.animation = 'none';
        backdrop.style.animation = 'none';
      }
      if (stored.screenly_rec_prefs && typeof stored.screenly_rec_prefs === 'object') {
        Object.assign(recPrefs, DEFAULT_REC_PREFS, stored.screenly_rec_prefs);
      }
      // Update hub & active states WITHOUT tearing down SVG wedges mid-click
      renderHub();
      renderMiniPill();
      if (wheelMode === 'record') {
        renderWedges();
      }
    });
})();
