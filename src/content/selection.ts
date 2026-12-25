(() => {
  const ROOT_ID = 'screenly-selection-root';
  if (document.getElementById(ROOT_ID)) {
    return;
  }

  const host = document.createElement('div');
  host.id = ROOT_ID;
  host.style.cssText =
    'position:fixed;inset:0;z-index:2147483647;pointer-events:auto;margin:0;padding:0;';

  const shadow = host.attachShadow({ mode: 'closed' });

  const style = document.createElement('style');
  style.textContent = `
    * { box-sizing: border-box; user-select: none; }
    .backdrop {
      position: fixed;
      inset: 0;
      cursor: crosshair;
      background: rgba(10, 14, 23, 0.35);
    }
    .hint {
      position: fixed;
      top: 16px;
      left: 50%;
      transform: translateX(-50%);
      padding: 8px 14px;
      border-radius: 999px;
      background: rgba(15, 23, 42, 0.9);
      color: #f8fafc;
      font: 500 13px/1.3 system-ui, -apple-system, sans-serif;
      border: 1px solid rgba(148, 163, 184, 0.25);
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.35);
      pointer-events: none;
    }
    .selection {
      position: fixed;
      display: none;
      border: 2px solid #38bdf8;
      background: transparent;
      box-shadow: 0 0 0 9999px rgba(10, 14, 23, 0.45);
      pointer-events: none;
    }
    .badge {
      position: fixed;
      display: none;
      padding: 3px 8px;
      border-radius: 6px;
      background: #0f172a;
      color: #e2e8f0;
      font: 600 11px/1.2 ui-monospace, SFMono-Regular, monospace;
      border: 1px solid rgba(56, 189, 248, 0.5);
      pointer-events: none;
    }
  `;

  const backdrop = document.createElement('div');
  backdrop.className = 'backdrop';

  const hint = document.createElement('div');
  hint.className = 'hint';
  hint.textContent = 'Drag to select an area • Press Esc to cancel';

  const selectionBox = document.createElement('div');
  selectionBox.className = 'selection';

  const badge = document.createElement('div');
  badge.className = 'badge';

  shadow.append(style, backdrop, selectionBox, badge, hint);
  document.documentElement.appendChild(host);

  let startX = 0;
  let startY = 0;
  let dragging = false;

  function safeSendMessage(message: unknown) {
    try {
      if (typeof chrome !== 'undefined' && chrome.runtime?.sendMessage) {
        const res = chrome.runtime.sendMessage(message);
        if (res && typeof (res as Promise<unknown>).catch === 'function') {
          (res as Promise<unknown>).catch(() => {});
        }
      }
    } catch {
      // Extension context may have been invalidated after reload
    }
  }

  function cleanup() {
    window.removeEventListener('keydown', onKeyDown, true);
    window.removeEventListener('mousemove', onMouseMove, true);
    window.removeEventListener('mouseup', onMouseUp, true);
    host.remove();
  }

  function onKeyDown(e: KeyboardEvent) {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      cleanup();
      safeSendMessage({ type: 'SELECTION_CANCELLED' });
    }
  }

  function getRect(curX: number, curY: number) {
    const x = Math.min(startX, curX);
    const y = Math.min(startY, curY);
    const width = Math.abs(curX - startX);
    const height = Math.abs(curY - startY);
    return { x, y, width, height };
  }

  function onMouseDown(e: MouseEvent) {
    if (e.button !== 0) return;
    e.preventDefault();
    dragging = true;
    startX = e.clientX;
    startY = e.clientY;
    backdrop.style.background = 'transparent';
    selectionBox.style.display = 'block';
    selectionBox.style.left = `${startX}px`;
    selectionBox.style.top = `${startY}px`;
    selectionBox.style.width = '0px';
    selectionBox.style.height = '0px';
  }

  function onMouseMove(e: MouseEvent) {
    if (!dragging) return;
    const { x, y, width, height } = getRect(e.clientX, e.clientY);
    selectionBox.style.left = `${x}px`;
    selectionBox.style.top = `${y}px`;
    selectionBox.style.width = `${width}px`;
    selectionBox.style.height = `${height}px`;

    badge.style.display = 'block';
    badge.textContent = `${Math.round(width)} × ${Math.round(height)}`;
    badge.style.left = `${Math.min(window.innerWidth - 96, x)}px`;
    badge.style.top = `${Math.max(8, y - 26)}px`;
  }

  function onMouseUp(e: MouseEvent) {
    if (!dragging) return;
    dragging = false;
    const { x, y, width, height } = getRect(e.clientX, e.clientY);
    cleanup();

    if (width < 4 || height < 4) {
      safeSendMessage({ type: 'SELECTION_CANCELLED' });
      return;
    }

    safeSendMessage({
      type: 'SELECTION_COMPLETE',
      rect: {
        x,
        y,
        width,
        height,
        devicePixelRatio: window.devicePixelRatio || 1,
      },
    });
  }

  backdrop.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mousemove', onMouseMove, true);
  window.addEventListener('mouseup', onMouseUp, true);
  window.addEventListener('keydown', onKeyDown, true);
})();
