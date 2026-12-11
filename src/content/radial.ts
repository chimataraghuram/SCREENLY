import type { CaptureMode, ExportFormat } from '../shared/types';

const DEFAULT_PREFS: { defaultFormat: ExportFormat; quickDownload: boolean } = {
  defaultFormat: 'png',
  quickDownload: false,
};

(() => {
  const ROOT_ID = 'screenly-radial-root';
  const existing = document.getElementById(ROOT_ID);
  if (existing) {
    existing.remove();
    return;
  }

  const host = document.createElement('div');
  host.id = ROOT_ID;
  host.style.cssText =
    'position:fixed;inset:0;z-index:2147483647;display:grid;place-items:center;margin:0;padding:0;';

  const shadow = host.attachShadow({ mode: 'closed' });

  const style = document.createElement('style');
  style.textContent = `
    * { box-sizing: border-box; user-select: none; }
    .backdrop {
      position: fixed;
      inset: 0;
      display: grid;
      place-items: center;
      background: rgba(8, 11, 22, 0.35);
      backdrop-filter: blur(6px);
      -webkit-backdrop-filter: blur(6px);
      animation: fadeIn 0.22s ease-out forwards;
    }
    .backdrop.closing {
      animation: fadeOut 0.18s ease-in forwards;
    }
    .wheel-wrap {
      position: relative;
      width: 360px;
      height: 360px;
      border-radius: 50%;
      background: rgba(15, 23, 42, 0.26);
      backdrop-filter: blur(28px) saturate(180%);
      -webkit-backdrop-filter: blur(28px) saturate(180%);
      border: 1px solid rgba(255, 255, 255, 0.22);
      box-shadow:
        0 24px 64px rgba(0, 0, 0, 0.45),
        inset 0 1px 2px rgba(255, 255, 255, 0.25);
      animation: popIn 0.3s cubic-bezier(0.22, 1.28, 0.36, 1) forwards;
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
      transform-origin: 180px 180px;
      opacity: 0;
      animation: wedgeIn 0.32s cubic-bezier(0.22, 1.28, 0.36, 1) forwards;
      transition: transform 0.2s cubic-bezier(0.22, 1.28, 0.36, 1), filter 0.2s ease;
    }
    .wedge path.slice {
      fill: rgba(255, 255, 255, 0.06);
      stroke: rgba(255, 255, 255, 0.12);
      stroke-width: 1.2;
      transition: fill 0.2s ease, stroke 0.2s ease;
    }
    .wedge:hover {
      transform: scale(1.045);
      filter: drop-shadow(0 0 14px rgba(56, 189, 248, 0.4));
    }
    .wedge:hover path.slice {
      fill: rgba(255, 255, 255, 0.18);
      stroke: rgba(255, 255, 255, 0.55);
    }
    .wedge:active {
      transform: scale(0.98);
    }
    .wedge.active path.slice {
      fill: rgba(56, 189, 248, 0.28);
      stroke: rgba(56, 189, 248, 0.85);
      animation: activePulse 2.2s ease-in-out infinite;
    }
    .wedge text {
      pointer-events: none;
      fill: #f8fafc;
      text-anchor: middle;
      font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
    }
    .wedge text.title {
      font-size: 12.5px;
      font-weight: 700;
      letter-spacing: 0.01em;
    }
    .wedge text.sub {
      font-size: 9.5px;
      fill: rgba(226, 232, 240, 0.78);
      font-weight: 500;
    }
    .hub {
      position: absolute;
      top: 50%;
      left: 50%;
      width: 112px;
      height: 112px;
      transform: translate(-50%, -50%);
      border-radius: 50%;
      background: rgba(15, 23, 42, 0.45);
      backdrop-filter: blur(22px) saturate(180%);
      -webkit-backdrop-filter: blur(22px) saturate(180%);
      border: 1.5px solid rgba(255, 255, 255, 0.26);
      box-shadow: 0 8px 28px rgba(0, 0, 0, 0.45);
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 3px;
      color: #f8fafc;
      cursor: pointer;
      transition: transform 0.2s cubic-bezier(0.22, 1.28, 0.36, 1), border-color 0.2s ease;
    }
    .hub:hover {
      transform: translate(-50%, -50%) scale(1.06);
      border-color: rgba(56, 189, 248, 0.8);
    }
    .hub:active {
      transform: translate(-50%, -50%) scale(0.96);
    }
    .hub-logo {
      width: 28px;
      height: 28px;
      border-radius: 8px;
      background: linear-gradient(135deg, #38bdf8, #0284c7);
      color: #0b1120;
      font: 800 15px/1 system-ui, sans-serif;
      display: grid;
      place-items: center;
      margin-bottom: 2px;
    }
    .hub-title {
      font: 700 12px/1.1 system-ui, sans-serif;
    }
    .hub-sub {
      font: 600 10px/1.1 system-ui, sans-serif;
      color: #38bdf8;
      text-transform: uppercase;
    }
    @keyframes fadeIn {
      from { opacity: 0; }
      to { opacity: 1; }
    }
    @keyframes fadeOut {
      from { opacity: 1; }
      to { opacity: 0; }
    }
    @keyframes popIn {
      from { opacity: 0; transform: scale(0.78) rotate(-8deg); }
      to { opacity: 1; transform: scale(1) rotate(0deg); }
    }
    @keyframes popOut {
      from { opacity: 1; transform: scale(1); }
      to { opacity: 0; transform: scale(0.84); }
    }
    @keyframes wedgeIn {
      from { opacity: 0; transform: scale(0.82); }
      to { opacity: 1; transform: scale(1); }
    }
    @keyframes activePulse {
      0%, 100% { stroke: rgba(56, 189, 248, 0.75); }
      50% { stroke: rgba(125, 211, 252, 1); }
    }
    .countdown-pill {
      position: fixed;
      top: 18px;
      left: 50%;
      transform: translateX(-50%);
      padding: 8px 18px;
      border-radius: 999px;
      background: rgba(15, 23, 42, 0.78);
      backdrop-filter: blur(16px);
      border: 1px solid rgba(56, 189, 248, 0.6);
      color: #f8fafc;
      font: 700 13px/1.2 system-ui, sans-serif;
      box-shadow: 0 10px 30px rgba(0, 0, 0, 0.45);
    }
  `;

  type WedgeItem =
    | { kind: 'capture'; mode: CaptureMode; title: string; sub: string }
    | { kind: 'format'; format: ExportFormat; title: string; sub: string }
    | { kind: 'toggle'; title: string; sub: string };

  const ITEMS: WedgeItem[] = [
    { kind: 'capture', mode: 'fullpage', title: 'Full Page', sub: 'Entire scroll' },
    { kind: 'capture', mode: 'visible', title: 'Visible', sub: 'Current view' },
    { kind: 'capture', mode: 'selected', title: 'Selected', sub: 'Drag crop' },
    { kind: 'format', format: 'webp', title: 'WebP', sub: 'For web' },
    { kind: 'format', format: 'pdf', title: 'PDF', sub: 'Document' },
    { kind: 'format', format: 'jpg', title: 'JPG', sub: 'Smaller' },
    { kind: 'format', format: 'png', title: 'PNG', sub: 'Lossless' },
    { kind: 'toggle', title: 'Quick', sub: 'Preview' },
  ];

  const cx = 180;
  const cy = 180;
  const rInner = 64;
  const rOuter = 168;
  const gapDeg = 2.4;
  const sliceDeg = 360 / ITEMS.length;

  function polar(r: number, deg: number) {
    const rad = ((deg - 90) * Math.PI) / 180;
    return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
  }

  function wedgePath(startDeg: number, endDeg: number): string {
    const p1 = polar(rOuter, startDeg);
    const p2 = polar(rOuter, endDeg);
    const p3 = polar(rInner, endDeg);
    const p4 = polar(rInner, startDeg);
    const largeArc = endDeg - startDeg > 180 ? 1 : 0;
    return [
      `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`,
      `A ${rOuter} ${rOuter} 0 ${largeArc} 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`,
      `L ${p3.x.toFixed(2)} ${p3.y.toFixed(2)}`,
      `A ${rInner} ${rInner} 0 ${largeArc} 0 ${p4.x.toFixed(2)} ${p4.y.toFixed(2)}`,
      'Z',
    ].join(' ');
  }

  const backdrop = document.createElement('div');
  backdrop.className = 'backdrop';

  const wrap = document.createElement('div');
  wrap.className = 'wheel-wrap';

  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('class', 'wheel');
  svg.setAttribute('viewBox', '0 0 360 360');

  const defs = document.createElementNS(svgNS, 'defs');
  defs.innerHTML = `
    <linearGradient id="screenlyHoverGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#a855f7" stop-opacity="0.88" />
      <stop offset="100%" stop-color="#ec4899" stop-opacity="0.88" />
    </linearGradient>
  `;
  svg.appendChild(defs);

  let currentFormat: ExportFormat = DEFAULT_PREFS.defaultFormat;
  let quickDownload = DEFAULT_PREFS.quickDownload;
  let delaySeconds = 0;

  const hub = document.createElement('button');
  hub.type = 'button';
  hub.className = 'hub';
  hub.title = 'Click to cycle timer (0s / 3s / 5s)';
  hub.innerHTML = `
    <div class="hub-logo">S</div>
    <div class="hub-title">Screenly</div>
    <div class="hub-sub" id="hub-fmt">PNG</div>
    <div class="hub-sub" id="hub-timer" style="color:#94a3b8;font-size:9px;">Timer: 0s</div>
  `;
  const hubFmt = hub.querySelector('#hub-fmt') as HTMLDivElement;
  const hubTimer = hub.querySelector('#hub-timer') as HTMLDivElement;

  const wedgeGroups: Array<{ g: SVGGElement; item: WedgeItem; subEl: SVGTextElement }> = [];

  ITEMS.forEach((item, idx) => {
    const start = idx * sliceDeg - sliceDeg / 2 + gapDeg / 2;
    const end = (idx + 1) * sliceDeg - sliceDeg / 2 - gapDeg / 2;
    const mid = (start + end) / 2;
    const labelPos = polar((rInner + rOuter) / 2, mid);

    const g = document.createElementNS(svgNS, 'g');
    g.setAttribute('class', 'wedge');
    g.style.animationDelay = `${idx * 28}ms`;

    const path = document.createElementNS(svgNS, 'path');
    path.setAttribute('class', 'slice');
    path.setAttribute('d', wedgePath(start, end));

    const titleEl = document.createElementNS(svgNS, 'text');
    titleEl.setAttribute('class', 'title');
    titleEl.setAttribute('x', labelPos.x.toFixed(1));
    titleEl.setAttribute('y', (labelPos.y - 3).toFixed(1));
    titleEl.textContent = item.title;

    const subEl = document.createElementNS(svgNS, 'text');
    subEl.setAttribute('class', 'sub');
    subEl.setAttribute('x', labelPos.x.toFixed(1));
    subEl.setAttribute('y', (labelPos.y + 11).toFixed(1));
    subEl.textContent = item.sub;

    g.append(path, titleEl, subEl);
    svg.appendChild(g);
    wedgeGroups.push({ g, item, subEl });
  });

  function syncUI() {
    hubFmt.textContent = `${currentFormat.toUpperCase()} • ${quickDownload ? 'FAST' : 'PREVIEW'}`;
    hubTimer.textContent = `Timer: ${delaySeconds}s`;
    for (const { g, item, subEl } of wedgeGroups) {
      if (item.kind === 'format') {
        g.classList.toggle('active', item.format === currentFormat);
      } else if (item.kind === 'toggle') {
        g.classList.toggle('active', quickDownload);
        subEl.textContent = quickDownload ? 'Instant' : 'Preview';
      }
    }
  }

  function closeWheel(afterClose?: () => void) {
    window.removeEventListener('keydown', onKeyDown, true);
    backdrop.classList.add('closing');
    setTimeout(() => {
      host.remove();
      afterClose?.();
    }, 180);
  }

  function onKeyDown(e: KeyboardEvent) {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      closeWheel();
    }
  }

  for (const { g, item } of wedgeGroups) {
    g.addEventListener('click', async (e) => {
      e.stopPropagation();
      if (item.kind === 'format') {
        currentFormat = item.format;
        syncUI();
        await chrome.storage.local.set({ defaultFormat: currentFormat });
      } else if (item.kind === 'toggle') {
        quickDownload = !quickDownload;
        syncUI();
        await chrome.storage.local.set({ quickDownload });
      } else if (item.kind === 'capture') {
        const mode = item.mode;
        const waitSec = delaySeconds;
        closeWheel(async () => {
          if (waitSec > 0) {
            const pillHost = document.createElement('div');
            pillHost.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:2147483647;';
            const pillShadow = pillHost.attachShadow({ mode: 'closed' });
            const pillStyle = document.createElement('style');
            pillStyle.textContent = style.textContent;
            const pill = document.createElement('div');
            pill.className = 'countdown-pill';
            pillShadow.append(pillStyle, pill);
            document.documentElement.appendChild(pillHost);

            for (let s = waitSec; s > 0; s--) {
              pill.textContent = `Screenly: Capturing in ${s}s…`;
              await new Promise((r) => setTimeout(r, 1000));
            }
            pillHost.remove();
            await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
          }
          chrome.runtime.sendMessage({
            type: 'POPUP_CAPTURE',
            mode,
            format: currentFormat,
            quickDownload,
          });
        });
      }
    });
  }

  hub.addEventListener('click', (e) => {
    e.stopPropagation();
    delaySeconds = delaySeconds === 0 ? 3 : delaySeconds === 3 ? 5 : 0;
    syncUI();
  });

  backdrop.addEventListener('click', () => closeWheel());
  window.addEventListener('keydown', onKeyDown, true);

  wrap.append(svg, hub);
  backdrop.appendChild(wrap);
  shadow.append(style, backdrop);
  document.documentElement.appendChild(host);

  chrome.storage.local.get(DEFAULT_PREFS).then((stored) => {
    currentFormat = (stored.defaultFormat as ExportFormat) ?? 'png';
    quickDownload = Boolean(stored.quickDownload);
    syncUI();
  });
})();
