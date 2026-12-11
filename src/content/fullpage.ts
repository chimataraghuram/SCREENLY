import type { FullPageFrame, FullPageMetrics } from '../shared/types';

(() => {
  const win = window as unknown as { __screenlyFullpageRunning?: boolean };
  if (win.__screenlyFullpageRunning) {
    return;
  }
  win.__screenlyFullpageRunning = true;

  const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

  async function run() {
    const originalX = window.scrollX;
    const originalY = window.scrollY;
    const htmlEl = document.documentElement;
    const originalScrollBehavior = htmlEl.style.scrollBehavior;
    htmlEl.style.scrollBehavior = 'auto';

    const hiddenFixed: Array<{ el: HTMLElement; visibility: string }> = [];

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
      let isFirstFrame = true;

      for (const y of yOffsets) {
        for (const x of xOffsets) {
          if (!isFirstFrame) {
            hideStickyAndFixed();
          }
          window.scrollTo(x, y);
          // Allow layout/paint and respect Chrome's captureVisibleTab rate limit
          await sleep(isFirstFrame ? 180 : 560);

          const resp = (await chrome.runtime.sendMessage({
            type: 'FULLPAGE_CAPTURE_FRAME',
          })) as { ok: boolean; dataUrl?: string; error?: string };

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

      await chrome.runtime.sendMessage({
        type: 'FULLPAGE_COMPLETE',
        frames,
        metrics,
      });
    } finally {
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
