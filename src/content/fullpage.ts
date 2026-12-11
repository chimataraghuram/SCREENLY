import type { FullPageFrame, FullPageMetrics } from '../shared/types';

(() => {
  const win = window as unknown as { __screenlyFullpageRunning?: boolean };
  if (win.__screenlyFullpageRunning) {
    return;
  }
  win.__screenlyFullpageRunning = true;

  const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
  const nextFrame = () =>
    new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
    );

  function createProgressBar() {
    const host = document.createElement('div');
    host.id = 'screenly-progress-root';
    host.style.cssText =
      'position:fixed;top:14px;left:50%;transform:translateX(-50%);z-index:2147483647;pointer-events:none;';
    const shadow = host.attachShadow({ mode: 'closed' });

    const style = document.createElement('style');
    style.textContent = `
      .card {
        min-width: 260px;
        padding: 10px 14px;
        border-radius: 12px;
        background: rgba(11, 17, 32, 0.94);
        border: 1px solid rgba(56, 189, 248, 0.45);
        box-shadow: 0 10px 30px rgba(0, 0, 0, 0.45);
        color: #f1f5f9;
        font: 600 12px/1.3 system-ui, -apple-system, sans-serif;
      }
      .row {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 7px;
        gap: 12px;
      }
      .pct {
        color: #38bdf8;
        font-variant-numeric: tabular-nums;
      }
      .track {
        width: 100%;
        height: 6px;
        border-radius: 999px;
        background: rgba(148, 163, 184, 0.2);
        overflow: hidden;
      }
      .fill {
        height: 100%;
        width: 0%;
        border-radius: 999px;
        background: linear-gradient(90deg, #38bdf8, #6366f1);
        transition: width 0.2s ease;
      }
    `;

    const card = document.createElement('div');
    card.className = 'card';
    card.innerHTML = `
      <div class="row">
        <span class="label">Screenly: Capturing page…</span>
        <span class="pct">0%</span>
      </div>
      <div class="track"><div class="fill"></div></div>
    `;

    shadow.append(style, card);
    document.documentElement.appendChild(host);

    const labelEl = card.querySelector('.label') as HTMLSpanElement;
    const pctEl = card.querySelector('.pct') as HTMLSpanElement;
    const fillEl = card.querySelector('.fill') as HTMLDivElement;

    return {
      update(current: number, total: number) {
        const pct = Math.min(100, Math.round((current / Math.max(1, total)) * 100));
        labelEl.textContent = `Screenly: Capturing (${current}/${total})…`;
        pctEl.textContent = `${pct}%`;
        fillEl.style.width = `${pct}%`;
      },
      async hideForCapture() {
        host.style.visibility = 'hidden';
        await nextFrame();
      },
      show() {
        host.style.visibility = 'visible';
      },
      setStitching() {
        labelEl.textContent = 'Screenly: Stitching full page…';
        pctEl.textContent = '100%';
        fillEl.style.width = '100%';
      },
      remove() {
        host.remove();
      },
    };
  }

  async function run() {
    const originalX = window.scrollX;
    const originalY = window.scrollY;
    const htmlEl = document.documentElement;
    const originalScrollBehavior = htmlEl.style.scrollBehavior;
    htmlEl.style.scrollBehavior = 'auto';

    const hiddenFixed: Array<{ el: HTMLElement; visibility: string }> = [];
    const progress = createProgressBar();
    let cancelled = false;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        cancelled = true;
      }
    };
    window.addEventListener('keydown', onKeyDown, true);

    const hideStickyAndFixed = () => {
      if (hiddenFixed.length > 0) return;
      const all = document.querySelectorAll<HTMLElement>('*');
      for (const el of all) {
        const pos = getComputedStyle(el).position;
        if (pos === 'fixed' || pos === 'sticky') {
          hiddenFixed.push({ el, visibility: el.style.visibility });
          el.style.visibility = 'hidden';
        }
      }
    };

    try {
      const viewportWidth = window.innerWidth;
      const viewportHeight = window.innerHeight;
      const scrollWidth = Math.max(
        document.documentElement.scrollWidth,
        document.body?.scrollWidth ?? 0,
        viewportWidth
      );
      const scrollHeight = Math.max(
        document.documentElement.scrollHeight,
        document.body?.scrollHeight ?? 0,
        viewportHeight
      );
      const devicePixelRatio = window.devicePixelRatio || 1;

      const metrics: FullPageMetrics = {
        scrollWidth,
        scrollHeight,
        viewportWidth,
        viewportHeight,
        devicePixelRatio,
      };

      const yOffsets: number[] = [];
      for (let y = 0; y < scrollHeight; y += viewportHeight) {
        const clampedY = Math.min(y, Math.max(0, scrollHeight - viewportHeight));
        if (yOffsets.length === 0 || yOffsets[yOffsets.length - 1] !== clampedY) {
          yOffsets.push(clampedY);
        }
        if (clampedY + viewportHeight >= scrollHeight) break;
      }

      const xOffsets: number[] = [];
      for (let x = 0; x < scrollWidth; x += viewportWidth) {
        const clampedX = Math.min(x, Math.max(0, scrollWidth - viewportWidth));
        if (xOffsets.length === 0 || xOffsets[xOffsets.length - 1] !== clampedX) {
          xOffsets.push(clampedX);
        }
        if (clampedX + viewportWidth >= scrollWidth) break;
      }

      const frames: FullPageFrame[] = [];
      const totalFrames = yOffsets.length * xOffsets.length;
      let frameIndex = 0;
      let isFirstFrame = true;

      for (const y of yOffsets) {
        for (const x of xOffsets) {
          if (cancelled) {
            return;
          }
          frameIndex += 1;
          progress.update(frameIndex, totalFrames);

          if (!isFirstFrame) {
            hideStickyAndFixed();
          }
          window.scrollTo(x, y);
          // Allow layout/paint and respect Chrome's captureVisibleTab rate limit
          await sleep(isFirstFrame ? 180 : 560);

          // Hide progress bar so it never appears in the captured screenshot
          await progress.hideForCapture();
          const resp = (await chrome.runtime.sendMessage({
            type: 'FULLPAGE_CAPTURE_FRAME',
          })) as { ok: boolean; dataUrl?: string; error?: string };
          progress.show();

          if (!resp?.ok || !resp.dataUrl) {
            throw new Error(resp?.error || 'Failed to capture frame');
          }

          frames.push({
            dataUrl: resp.dataUrl,
            x: window.scrollX,
            y: window.scrollY,
          });
          isFirstFrame = false;
        }
      }

      if (cancelled) {
        return;
      }
      progress.setStitching();
      await chrome.runtime.sendMessage({
        type: 'FULLPAGE_COMPLETE',
        frames,
        metrics,
      });
    } finally {
      window.removeEventListener('keydown', onKeyDown, true);
      progress.remove();
      for (const item of hiddenFixed) {
        item.el.style.visibility = item.visibility;
      }
      htmlEl.style.scrollBehavior = originalScrollBehavior;
      window.scrollTo(originalX, originalY);
      win.__screenlyFullpageRunning = false;
    }
  }

  run().catch((err) => {
    console.error('[Screenly] Full-page capture failed:', err);
    win.__screenlyFullpageRunning = false;
  });
})();
