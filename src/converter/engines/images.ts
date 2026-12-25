import type { ConvertedOutput } from '../zip';

export interface ImageConvertOptions {
  outputFormat: 'png' | 'jpg' | 'webp' | 'bmp' | 'ico' | 'pdf' | 'pptx';
  quality: number; // 0.1 - 1.0
  width?: number;
  height?: number;
  keepAspect: boolean;
  backgroundColor: string;
}

function stripExt(name: string): string {
  const idx = name.lastIndexOf('.');
  return idx > 0 ? name.slice(0, idx) : name;
}

function loadBitmapFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error(`Unable to decode "${file.name}". Format may not be supported by this browser.`));
    };
    img.src = url;
  });
}

function computeTargetDimensions(
  srcW: number,
  srcH: number,
  reqW?: number,
  reqH?: number,
  keepAspect: boolean = true
): { width: number; height: number } {
  const w = reqW && reqW > 0 ? Math.round(reqW) : undefined;
  const h = reqH && reqH > 0 ? Math.round(reqH) : undefined;
  if (!w && !h) return { width: srcW, height: srcH };
  if (!keepAspect) {
    return { width: w ?? srcW, height: h ?? srcH };
  }
  const ratio = srcW / Math.max(1, srcH);
  if (w && !h) return { width: w, height: Math.max(1, Math.round(w / ratio)) };
  if (!w && h) return { width: Math.max(1, Math.round(h * ratio)), height: h };
  // Both specified with keepAspect: fit inside box
  const scale = Math.min((w as number) / srcW, (h as number) / srcH);
  return {
    width: Math.max(1, Math.round(srcW * scale)),
    height: Math.max(1, Math.round(srcH * scale)),
  };
}

/**
 * Pure 24-bit BMP encoder from RGBA ImageData (no external dependencies).
 */
function encodeBmp(imageData: ImageData): Blob {
  const { width, height, data } = imageData;
  const rowSize = Math.floor((24 * width + 31) / 32) * 4;
  const pixelArraySize = rowSize * height;
  const fileSize = 54 + pixelArraySize;
  const buffer = new ArrayBuffer(fileSize);
  const view = new DataView(buffer);

  // BITMAPFILEHEADER
  view.setUint8(0, 0x42); // B
  view.setUint8(1, 0x4d); // M
  view.setUint32(2, fileSize, true);
  view.setUint32(10, 54, true);

  // BITMAPINFOHEADER
  view.setUint32(14, 40, true);
  view.setInt32(18, width, true);
  view.setInt32(22, height, true);
  view.setUint16(26, 1, true);
  view.setUint16(28, 24, true);
  view.setUint32(34, pixelArraySize, true);

  // Bottom-up BGR rows
  for (let y = 0; y < height; y++) {
    const srcRow = (height - 1 - y) * width * 4;
    const dstRow = 54 + y * rowSize;
    for (let x = 0; x < width; x++) {
      const si = srcRow + x * 4;
      const di = dstRow + x * 3;
      view.setUint8(di, data[si + 2]);     // B
      view.setUint8(di + 1, data[si + 1]); // G
      view.setUint8(di + 2, data[si]);     // R
    }
  }
  return new Blob([buffer], { type: 'image/bmp' });
}

/**
 * Packages a PNG blob (max 256x256) inside a standard Windows ICO container.
 */
async function wrapPngInIco(pngBlob: Blob, width: number, height: number): Promise<Blob> {
  const pngBytes = new Uint8Array(await pngBlob.arrayBuffer());
  const buf = new ArrayBuffer(22 + pngBytes.length);
  const view = new DataView(buf);
  // ICONDIR
  view.setUint16(0, 0, true); // reserved
  view.setUint16(2, 1, true); // type = icon
  view.setUint16(4, 1, true); // count = 1
  // ICONDIRENTRY
  view.setUint8(6, width >= 256 ? 0 : width);
  view.setUint8(7, height >= 256 ? 0 : height);
  view.setUint8(8, 0);
  view.setUint8(9, 0);
  view.setUint16(10, 1, true); // planes
  view.setUint16(12, 32, true); // bpp
  view.setUint32(14, pngBytes.length, true);
  view.setUint32(18, 22, true); // offset
  new Uint8Array(buf, 22).set(pngBytes);
  return new Blob([buf], { type: 'image/x-icon' });
}

function canvasToBlob(canvas: HTMLCanvasElement, mime: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error(`Browser failed to encode ${mime}`))),
      mime,
      quality
    );
  });
}

export async function convertImageFile(
  file: File,
  options: ImageConvertOptions
): Promise<ConvertedOutput> {
  const img = await loadBitmapFromFile(file);
  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;

  let { width, height } = computeTargetDimensions(
    srcW,
    srcH,
    options.width,
    options.height,
    options.keepAspect
  );

  // ICO icons are clamped to max 256x256
  if (options.outputFormat === 'ico' && (width > 256 || height > 256)) {
    const scale = 256 / Math.max(width, height);
    width = Math.max(1, Math.round(width * scale));
    height = Math.max(1, Math.round(height * scale));
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  const needsOpaqueBg = options.outputFormat === 'jpg' || options.outputFormat === 'bmp';
  if (needsOpaqueBg) {
    ctx.fillStyle = options.backgroundColor || '#ffffff';
    ctx.fillRect(0, 0, width, height);
  }
  ctx.drawImage(img, 0, 0, width, height);

  const baseName = stripExt(file.name);

  switch (options.outputFormat) {
    case 'png': {
      const blob = await canvasToBlob(canvas, 'image/png');
      return { filename: `${baseName}.png`, blob, mime: 'image/png' };
    }
    case 'jpg': {
      const blob = await canvasToBlob(canvas, 'image/jpeg', options.quality);
      return { filename: `${baseName}.jpg`, blob, mime: 'image/jpeg' };
    }
    case 'webp': {
      const blob = await canvasToBlob(canvas, 'image/webp', options.quality);
      return { filename: `${baseName}.webp`, blob, mime: 'image/webp' };
    }
    case 'bmp': {
      const data = ctx.getImageData(0, 0, width, height);
      const blob = encodeBmp(data);
      return { filename: `${baseName}.bmp`, blob, mime: 'image/bmp' };
    }
    case 'ico': {
      const pngBlob = await canvasToBlob(canvas, 'image/png');
      const blob = await wrapPngInIco(pngBlob, width, height);
      return { filename: `${baseName}.ico`, blob, mime: 'image/x-icon' };
    }
    case 'pdf': {
      const { jsPDF } = await import('jspdf');
      const dataUrl = canvas.toDataURL('image/png');
      const widthPt = Math.min(14000, width * 0.75);
      const heightPt = Math.min(14000, height * 0.75);
      const orientation = widthPt >= heightPt ? 'landscape' : 'portrait';
      const pdf = new jsPDF({
        orientation,
        unit: 'pt',
        format: [widthPt, heightPt],
        compress: true,
      });
      pdf.addImage(dataUrl, 'PNG', 0, 0, widthPt, heightPt, undefined, 'FAST');
      const blob = pdf.output('blob');
      return { filename: `${baseName}.pdf`, blob, mime: 'application/pdf' };
    }
    case 'pptx': {
      const { default: PptxGenJS } = await import('pptxgenjs');
      const pptx = new PptxGenJS();
      pptx.layout = width >= height ? 'LAYOUT_16x9' : 'LAYOUT_WIDE';
      const slide = pptx.addSlide();
      const dataUrl = canvas.toDataURL('image/png');
      const slideW = 10;
      const slideH = pptx.layout === 'LAYOUT_16x9' ? 5.625 : 7.5;
      const ratio = width / Math.max(1, height);
      let drawW = slideW;
      let drawH = slideW / ratio;
      if (drawH > slideH) {
        drawH = slideH;
        drawW = slideH * ratio;
      }
      slide.addImage({
        data: dataUrl,
        x: (slideW - drawW) / 2,
        y: (slideH - drawH) / 2,
        w: drawW,
        h: drawH,
      });
      const blob = (await pptx.write({ outputType: 'blob' })) as Blob;
      return {
        filename: `${baseName}.pptx`,
        blob,
        mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      };
    }
  }
}

export async function convertImagesToSinglePptx(
  files: File[],
  options: Omit<ImageConvertOptions, 'outputFormat'>
): Promise<ConvertedOutput> {
  const { default: PptxGenJS } = await import('pptxgenjs');
  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_16x9';
  const slideW = 10;
  const slideH = 5.625;

  for (const file of files) {
    const img = await loadBitmapFromFile(file);
    const srcW = img.naturalWidth || img.width;
    const srcH = img.naturalHeight || img.height;
    const { width, height } = computeTargetDimensions(
      srcW,
      srcH,
      options.width,
      options.height,
      options.keepAspect
    );
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) continue;
    ctx.drawImage(img, 0, 0, width, height);
    const dataUrl = canvas.toDataURL('image/png');
    const slide = pptx.addSlide();
    const ratio = width / Math.max(1, height);
    let drawW = slideW;
    let drawH = slideW / ratio;
    if (drawH > slideH) {
      drawH = slideH;
      drawW = slideH * ratio;
    }
    slide.addImage({
      data: dataUrl,
      x: (slideW - drawW) / 2,
      y: (slideH - drawH) / 2,
      w: drawW,
      h: drawH,
    });
  }

  const blob = (await pptx.write({ outputType: 'blob' })) as Blob;
  return {
    filename: 'screenly-slides.pptx',
    blob,
    mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  };
}
