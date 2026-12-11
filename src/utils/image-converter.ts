import { jsPDF } from 'jspdf';
import type { ExportFormat, FullPageFrame, FullPageMetrics, SelectionRect } from '../shared/types';

/**
 * Normalizes format extension and MIME type.
 */
export function getMimeType(format: Exclude<ExportFormat, 'pdf'>): string {
  switch (format) {
    case 'jpg':
      return 'image/jpeg';
    case 'webp':
      return 'image/webp';
    case 'png':
    default:
      return 'image/png';
  }
}

/**
 * Generates a clean, filesystem-safe filename with timestamp.
 */
export function buildFilename(
  prefix: string,
  format: ExportFormat,
  now: Date = new Date()
): string {
  const safePrefix =
    prefix
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'capture';

  const pad = (n: number) => String(n).padStart(2, '0');
  const stamp = [
    now.getFullYear(),
    pad(now.getMonth() + 1),
    pad(now.getDate()),
  ].join('-') +
    '_' +
    [pad(now.getHours()), pad(now.getMinutes()), pad(now.getSeconds())].join('-');

  return `screenly-${safePrefix}-${stamp}.${format}`;
}

/**
 * Computes scaled pixel crop bounds clamped to the source image dimensions.
 */
export function computeScaledCropRect(
  rect: SelectionRect,
  imageWidth: number,
  imageHeight: number
): { sx: number; sy: number; sw: number; sh: number } {
  const dpr = rect.devicePixelRatio > 0 ? rect.devicePixelRatio : 1;
  const sx = Math.max(0, Math.min(Math.round(rect.x * dpr), imageWidth - 1));
  const sy = Math.max(0, Math.min(Math.round(rect.y * dpr), imageHeight - 1));
  const sw = Math.max(1, Math.min(Math.round(rect.width * dpr), imageWidth - sx));
  const sh = Math.max(1, Math.min(Math.round(rect.height * dpr), imageHeight - sy));
  return { sx, sy, sw, sh };
}

/**
 * Computes PDF page size (in points) matching image aspect ratio,
 * clamping extreme sizes while preserving sharpness.
 */
export function computePdfPageDimensions(
  pixelWidth: number,
  pixelHeight: number
): { orientation: 'portrait' | 'landscape'; widthPt: number; heightPt: number } {
  const safeW = Math.max(1, pixelWidth);
  const safeH = Math.max(1, pixelHeight);
  // 1 CSS px ~ 0.75 pt (72 pt/in vs 96 px/in)
  const ptPerPx = 0.75;
  let widthPt = safeW * ptPerPx;
  let heightPt = safeH * ptPerPx;

  // jsPDF max page dimension is ~14400 pt; scale down proportionally if huge
  const maxPt = 14000;
  if (widthPt > maxPt || heightPt > maxPt) {
    const scale = maxPt / Math.max(widthPt, heightPt);
    widthPt *= scale;
    heightPt *= scale;
  }

  return {
    orientation: widthPt >= heightPt ? 'landscape' : 'portrait',
    widthPt,
    heightPt,
  };
}

/**
 * Loads an HTMLImageElement from a data URL or blob URL.
 */
export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to decode image'));
    img.src = src;
  });
}

/**
 * Converts a canvas to a Data URL in PNG, JPG, WebP, or PDF format.
 */
export function canvasToExportDataUrl(
  canvas: HTMLCanvasElement,
  format: ExportFormat,
  quality: number = 0.92
): string {
  if (format === 'pdf') {
    const pngDataUrl = canvas.toDataURL('image/png');
    const { orientation, widthPt, heightPt } = computePdfPageDimensions(
      canvas.width,
      canvas.height
    );
    const pdf = new jsPDF({
      orientation,
      unit: 'pt',
      format: [widthPt, heightPt],
      compress: true,
    });
    pdf.addImage(pngDataUrl, 'PNG', 0, 0, widthPt, heightPt, undefined, 'FAST');
    return pdf.output('datauristring');
  }

  const mime = getMimeType(format);
  if (format === 'jpg') {
    // Ensure white background when converting transparent PNG/WebP to JPEG
    const opaqueCanvas = document.createElement('canvas');
    opaqueCanvas.width = canvas.width;
    opaqueCanvas.height = canvas.height;
    const ctx = opaqueCanvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, opaqueCanvas.width, opaqueCanvas.height);
      ctx.drawImage(canvas, 0, 0);
      return opaqueCanvas.toDataURL(mime, quality);
    }
  }

  return canvas.toDataURL(mime, quality);
}

/**
 * Draws a Blob onto a canvas and exports it in the requested format.
 */
export async function convertBlobToDataUrl(
  blob: Blob,
  format: ExportFormat,
  quality: number = 0.92
): Promise<{ dataUrl: string; width: number; height: number }> {
  const objectUrl = URL.createObjectURL(blob);
  try {
    const img = await loadImage(objectUrl);
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth || img.width;
    canvas.height = img.naturalHeight || img.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable');
    ctx.drawImage(img, 0, 0);
    return {
      dataUrl: canvasToExportDataUrl(canvas, format, quality),
      width: canvas.width,
      height: canvas.height,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Crops a screenshot data URL to the given selection rectangle.
 */
export async function cropDataUrl(
  sourceDataUrl: string,
  rect: SelectionRect,
  format: ExportFormat,
  quality: number = 0.92
): Promise<{ dataUrl: string; width: number; height: number }> {
  const img = await loadImage(sourceDataUrl);
  const { sx, sy, sw, sh } = computeScaledCropRect(
    rect,
    img.naturalWidth || img.width,
    img.naturalHeight || img.height
  );

  const canvas = document.createElement('canvas');
  canvas.width = sw;
  canvas.height = sh;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
  return {
    dataUrl: canvasToExportDataUrl(canvas, format, quality),
    width: sw,
    height: sh,
  };
}

/**
 * Stitches multiple viewport captures into a single full-page canvas.
 */
export async function stitchFullPageFrames(
  frames: FullPageFrame[],
  metrics: FullPageMetrics,
  format: ExportFormat,
  quality: number = 0.92
): Promise<{ dataUrl: string; width: number; height: number }> {
  const dpr = metrics.devicePixelRatio > 0 ? metrics.devicePixelRatio : 1;
  const totalWidth = Math.max(1, Math.round(metrics.scrollWidth * dpr));
  const totalHeight = Math.max(1, Math.round(metrics.scrollHeight * dpr));

  const canvas = document.createElement('canvas');
  canvas.width = totalWidth;
  canvas.height = totalHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  for (const frame of frames) {
    const img = await loadImage(frame.dataUrl);
    const dx = Math.round(frame.x * dpr);
    const dy = Math.round(frame.y * dpr);
    ctx.drawImage(img, dx, dy);
  }

  return {
    dataUrl: canvasToExportDataUrl(canvas, format, quality),
    width: canvas.width,
    height: canvas.height,
  };
}
