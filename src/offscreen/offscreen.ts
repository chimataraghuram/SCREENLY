import type { ExportFormat, FullPageFrame, FullPageMetrics, SelectionRect } from '../shared/types';
import {
  canvasToExportDataUrl,
  convertBlobToDataUrl,
  cropDataUrl,
  loadImage,
  stitchFullPageFrames,
} from '../utils/image-converter';

type OffscreenMessage =
  | {
      type: 'OFFSCREEN_CONVERT_IMAGE_URL';
      url: string;
      format: ExportFormat;
      quality?: number;
    }
  | {
      type: 'OFFSCREEN_CONVERT_DATA_URL';
      dataUrl: string;
      format: ExportFormat;
      quality?: number;
    }
  | {
      type: 'OFFSCREEN_CROP_IMAGE';
      dataUrl: string;
      rect: SelectionRect;
      format: ExportFormat;
      quality?: number;
    }
  | {
      type: 'OFFSCREEN_STITCH_FULL_PAGE';
      frames: FullPageFrame[];
      metrics: FullPageMetrics;
      format: ExportFormat;
      quality?: number;
    }
  | {
      type: 'OFFSCREEN_COPY_IMAGE_URL';
      url: string;
    };

async function fetchImageBlob(url: string): Promise<Blob> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to fetch image (${response.status})`);
  }
  return await response.blob();
}

async function dataUrlToPngBlob(dataUrl: string): Promise<Blob> {
  const img = await loadImage(dataUrl);
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth || img.width;
  canvas.height = img.naturalHeight || img.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');
  ctx.drawImage(img, 0, 0);

  return await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Failed to encode PNG blob'));
    }, 'image/png');
  });
}

chrome.runtime.onMessage.addListener((message: OffscreenMessage, _sender, sendResponse) => {
  if (!message?.type?.startsWith('OFFSCREEN_')) {
    return false;
  }

  (async () => {
    try {
      switch (message.type) {
        case 'OFFSCREEN_CONVERT_IMAGE_URL': {
          const blob = await fetchImageBlob(message.url);
          const result = await convertBlobToDataUrl(
            blob,
            message.format,
            message.quality ?? 0.92
          );
          sendResponse({ ok: true, ...result });
          break;
        }
        case 'OFFSCREEN_CONVERT_DATA_URL': {
          const img = await loadImage(message.dataUrl);
          const canvas = document.createElement('canvas');
          canvas.width = img.naturalWidth || img.width;
          canvas.height = img.naturalHeight || img.height;
          const ctx = canvas.getContext('2d');
          if (!ctx) throw new Error('Canvas 2D context unavailable');
          ctx.drawImage(img, 0, 0);
          const dataUrl = canvasToExportDataUrl(
            canvas,
            message.format,
            message.quality ?? 0.92
          );
          sendResponse({
            ok: true,
            dataUrl,
            width: canvas.width,
            height: canvas.height,
          });
          break;
        }
        case 'OFFSCREEN_CROP_IMAGE': {
          const result = await cropDataUrl(
            message.dataUrl,
            message.rect,
            message.format,
            message.quality ?? 0.92
          );
          sendResponse({ ok: true, ...result });
          break;
        }
        case 'OFFSCREEN_STITCH_FULL_PAGE': {
          const result = await stitchFullPageFrames(
            message.frames,
            message.metrics,
            message.format,
            message.quality ?? 0.92
          );
          sendResponse({ ok: true, ...result });
          break;
        }
        case 'OFFSCREEN_COPY_IMAGE_URL': {
          const blob = await fetchImageBlob(message.url);
          const { dataUrl } = await convertBlobToDataUrl(blob, 'png', 1);
          const pngBlob = await dataUrlToPngBlob(dataUrl);
          await navigator.clipboard.write([
            new ClipboardItem({ 'image/png': pngBlob }),
          ]);
          sendResponse({ ok: true });
          break;
        }
      }
    } catch (err) {
      sendResponse({
        ok: false,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  })();

  return true;
});
