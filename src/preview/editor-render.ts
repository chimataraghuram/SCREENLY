import type { AnnotationObject, DocumentTabState, ImageAdjustments } from './editor-types';

export function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load image data'));
    img.src = src;
  });
}

export function buildFilterString(adj: ImageAdjustments): string {
  const parts: string[] = [];
  if (adj.brightness !== 100) parts.push(`brightness(${adj.brightness}%)`);
  if (adj.contrast !== 100) parts.push(`contrast(${adj.contrast}%)`);
  if (adj.saturation !== 100) parts.push(`saturate(${adj.saturation}%)`);
  if (adj.grayscale !== 0) parts.push(`grayscale(${adj.grayscale}%)`);
  return parts.length > 0 ? parts.join(' ') : 'none';
}

export function getAnnotationBounds(ann: AnnotationObject): {
  x: number;
  y: number;
  w: number;
  h: number;
} {
  if ((ann.kind === 'pen' || ann.kind === 'highlighter') && ann.points && ann.points.length > 0) {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const p of ann.points) {
      if (p.x < minX) minX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.x > maxX) maxX = p.x;
      if (p.y > maxY) maxY = p.y;
    }
    return { x: minX - 6, y: minY - 6, w: Math.max(12, maxX - minX + 12), h: Math.max(12, maxY - minY + 12) };
  }
  if (ann.kind === 'marker') {
    const r = Math.max(14, ann.strokeWidth * 5);
    return { x: ann.x1 - r, y: ann.y1 - r, w: r * 2, h: r * 2 };
  }
  if (ann.kind === 'text') {
    const fs = ann.fontSize ?? 22;
    const estW = Math.max(60, (ann.text?.length ?? 4) * fs * 0.6);
    return { x: ann.x1 - 6, y: ann.y1 - fs, w: estW + 12, h: fs + 12 };
  }
  const x = Math.min(ann.x1, ann.x2);
  const y = Math.min(ann.y1, ann.y2);
  return { x, y, w: Math.max(6, Math.abs(ann.x2 - ann.x1)), h: Math.max(6, Math.abs(ann.y2 - ann.y1)) };
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

export function drawAnnotations(
  ctx: CanvasRenderingContext2D,
  baseCanvas: HTMLCanvasElement,
  annotations: AnnotationObject[],
  selectedId: string | null = null
) {
  for (const ann of annotations) {
    ctx.save();
    ctx.globalAlpha = ann.opacity ?? 1;

    switch (ann.kind) {
      case 'pen':
      case 'highlighter': {
        if (!ann.points || ann.points.length < 2) break;
        ctx.strokeStyle = ann.color;
        ctx.lineWidth = ann.kind === 'highlighter' ? Math.max(12, ann.strokeWidth * 4) : ann.strokeWidth;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        if (ann.kind === 'highlighter') {
          ctx.globalAlpha = Math.min(0.45, ann.opacity ?? 0.38);
          ctx.globalCompositeOperation = 'multiply';
        }
        ctx.beginPath();
        ctx.moveTo(ann.points[0].x, ann.points[0].y);
        for (let i = 1; i < ann.points.length; i++) {
          ctx.lineTo(ann.points[i].x, ann.points[i].y);
        }
        ctx.stroke();
        break;
      }

      case 'line':
      case 'arrow': {
        ctx.strokeStyle = ann.color;
        ctx.fillStyle = ann.color;
        ctx.lineWidth = ann.strokeWidth;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(ann.x1, ann.y1);
        ctx.lineTo(ann.x2, ann.y2);
        ctx.stroke();

        if (ann.kind === 'arrow') {
          const angle = Math.atan2(ann.y2 - ann.y1, ann.x2 - ann.x1);
          const headLen = Math.max(12, ann.strokeWidth * 4.2);
          ctx.beginPath();
          ctx.moveTo(ann.x2, ann.y2);
          ctx.lineTo(
            ann.x2 - headLen * Math.cos(angle - Math.PI / 6),
            ann.y2 - headLen * Math.sin(angle - Math.PI / 6)
          );
          ctx.lineTo(
            ann.x2 - headLen * Math.cos(angle + Math.PI / 6),
            ann.y2 - headLen * Math.sin(angle + Math.PI / 6)
          );
          ctx.closePath();
          ctx.fill();
        }
        break;
      }

      case 'rect':
      case 'roundRect': {
        const x = Math.min(ann.x1, ann.x2);
        const y = Math.min(ann.y1, ann.y2);
        const w = Math.abs(ann.x2 - ann.x1);
        const h = Math.abs(ann.y2 - ann.y1);
        ctx.strokeStyle = ann.color;
        ctx.fillStyle = ann.color;
        ctx.lineWidth = ann.strokeWidth;
        if (ann.kind === 'roundRect') {
          drawRoundedRectPath(ctx, x, y, w, h, Math.min(18, Math.min(w, h) * 0.2));
          if (ann.fill) {
            ctx.globalAlpha = (ann.opacity ?? 1) * 0.22;
            ctx.fill();
            ctx.globalAlpha = ann.opacity ?? 1;
          }
          ctx.stroke();
        } else {
          if (ann.fill) {
            ctx.globalAlpha = (ann.opacity ?? 1) * 0.22;
            ctx.fillRect(x, y, w, h);
            ctx.globalAlpha = ann.opacity ?? 1;
          }
          ctx.strokeRect(x, y, w, h);
        }
        break;
      }

      case 'ellipse': {
        const cx = (ann.x1 + ann.x2) / 2;
        const cy = (ann.y1 + ann.y2) / 2;
        const rx = Math.abs(ann.x2 - ann.x1) / 2;
        const ry = Math.abs(ann.y2 - ann.y1) / 2;
        ctx.beginPath();
        ctx.ellipse(cx, cy, Math.max(1, rx), Math.max(1, ry), 0, 0, Math.PI * 2);
        ctx.strokeStyle = ann.color;
        ctx.fillStyle = ann.color;
        ctx.lineWidth = ann.strokeWidth;
        if (ann.fill) {
          ctx.globalAlpha = (ann.opacity ?? 1) * 0.22;
          ctx.fill();
          ctx.globalAlpha = ann.opacity ?? 1;
        }
        ctx.stroke();
        break;
      }

      case 'text': {
        if (!ann.text) break;
        const fs = ann.fontSize ?? 22;
        const weight = ann.bold ? '700' : '500';
        const style = ann.italic ? 'italic' : 'normal';
        const family = ann.fontFamily || 'system-ui, -apple-system, sans-serif';
        ctx.font = `${style} ${weight} ${fs}px ${family}`;
        const metrics = ctx.measureText(ann.text);
        if (ann.bgColor && ann.bgColor !== 'transparent') {
          ctx.fillStyle = ann.bgColor;
          ctx.fillRect(ann.x1 - 6, ann.y1 - fs, metrics.width + 12, fs + 10);
        }
        ctx.fillStyle = ann.color;
        ctx.fillText(ann.text, ann.x1, ann.y1);
        if (ann.underline) {
          ctx.strokeStyle = ann.color;
          ctx.lineWidth = Math.max(1.5, fs * 0.08);
          ctx.beginPath();
          ctx.moveTo(ann.x1, ann.y1 + 3);
          ctx.lineTo(ann.x1 + metrics.width, ann.y1 + 3);
          ctx.stroke();
        }
        break;
      }

      case 'marker': {
        const r = Math.max(14, ann.strokeWidth * 4.5);
        ctx.fillStyle = ann.color;
        ctx.beginPath();
        ctx.arc(ann.x1, ann.y1, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#0b1120';
        ctx.font = `800 ${Math.round(r * 1.1)}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(ann.markerNumber ?? 1), ann.x1, ann.y1 + 1);
        break;
      }

      case 'blur': {
        const x = Math.max(0, Math.min(ann.x1, ann.x2));
        const y = Math.max(0, Math.min(ann.y1, ann.y2));
        const w = Math.max(1, Math.abs(ann.x2 - ann.x1));
        const h = Math.max(1, Math.abs(ann.y2 - ann.y1));
        ctx.beginPath();
        ctx.rect(x, y, w, h);
        ctx.clip();
        ctx.filter = `blur(${ann.blurIntensity ?? 14}px)`;
        ctx.drawImage(baseCanvas, 0, 0);
        break;
      }

      case 'pixelate': {
        const x = Math.max(0, Math.round(Math.min(ann.x1, ann.x2)));
        const y = Math.max(0, Math.round(Math.min(ann.y1, ann.y2)));
        const w = Math.max(2, Math.round(Math.abs(ann.x2 - ann.x1)));
        const h = Math.max(2, Math.round(Math.abs(ann.y2 - ann.y1)));
        const block = Math.max(4, Math.round(ann.blurIntensity ?? 12));
        const smallW = Math.max(1, Math.round(w / block));
        const smallH = Math.max(1, Math.round(h / block));
        const tmp = document.createElement('canvas');
        tmp.width = smallW;
        tmp.height = smallH;
        const tCtx = tmp.getContext('2d');
        if (tCtx) {
          tCtx.imageSmoothingEnabled = false;
          tCtx.drawImage(baseCanvas, x, y, w, h, 0, 0, smallW, smallH);
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(tmp, 0, 0, smallW, smallH, x, y, w, h);
        }
        break;
      }

      case 'redact': {
        const x = Math.min(ann.x1, ann.x2);
        const y = Math.min(ann.y1, ann.y2);
        const w = Math.abs(ann.x2 - ann.x1);
        const h = Math.abs(ann.y2 - ann.y1);
        ctx.globalAlpha = 1; // Always permanently opaque for real redaction
        ctx.fillStyle = ann.color || '#000000';
        ctx.fillRect(x, y, w, h);
        break;
      }
    }

    ctx.restore();

    if (selectedId && ann.id === selectedId) {
      const b = getAnnotationBounds(ann);
      ctx.save();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.strokeRect(b.x - 4, b.y - 4, b.w + 8, b.h + 8);
      ctx.restore();
    }
  }
}

export async function renderCompositeCanvas(
  doc: DocumentTabState,
  includeSelection: boolean = false
): Promise<HTMLCanvasElement> {
  const img = await loadHtmlImage(doc.baseDataUrl);
  const innerW = img.naturalWidth || doc.width;
  const innerH = img.naturalHeight || doc.height;

  // Step 1: Apply adjustments to base canvas (so blur/pixelate reflect adjusted pixels)
  const adjustedCanvas = document.createElement('canvas');
  adjustedCanvas.width = innerW;
  adjustedCanvas.height = innerH;
  const aCtx = adjustedCanvas.getContext('2d');
  if (!aCtx) throw new Error('Canvas 2D context unavailable');
  aCtx.filter = buildFilterString(doc.adjustments);
  aCtx.drawImage(img, 0, 0, innerW, innerH);
  aCtx.filter = 'none';

  // Step 2: Flatten annotations
  const workCanvas = document.createElement('canvas');
  workCanvas.width = innerW;
  workCanvas.height = innerH;
  const wCtx = workCanvas.getContext('2d');
  if (!wCtx) throw new Error('Canvas 2D context unavailable');
  wCtx.drawImage(adjustedCanvas, 0, 0);
  drawAnnotations(
    wCtx,
    adjustedCanvas,
    doc.annotations,
    includeSelection ? doc.selectedAnnotationId : null
  );

  // Step 3: Optional padding / frame / border
  const pad = Math.max(0, doc.frame.padding || 0);
  const bw = Math.max(0, doc.frame.borderWidth || 0);
  if (pad === 0 && bw === 0 && (doc.frame.radius || 0) === 0) {
    return workCanvas;
  }

  const out = document.createElement('canvas');
  out.width = innerW + pad * 2 + bw * 2;
  out.height = innerH + pad * 2 + bw * 2;
  const oCtx = out.getContext('2d');
  if (!oCtx) return workCanvas;

  if (pad > 0) {
    oCtx.fillStyle = doc.frame.bgColor || '#0f172a';
    oCtx.fillRect(0, 0, out.width, out.height);
  }
  oCtx.save();
  if (doc.frame.radius > 0) {
    drawRoundedRectPath(oCtx, pad + bw, pad + bw, innerW, innerH, doc.frame.radius);
    oCtx.clip();
  }
  oCtx.drawImage(workCanvas, pad + bw, pad + bw);
  oCtx.restore();

  if (bw > 0) {
    oCtx.strokeStyle = doc.frame.borderColor || '#38bdf8';
    oCtx.lineWidth = bw;
    oCtx.strokeRect(pad + bw / 2, pad + bw / 2, innerW + bw, innerH + bw);
  }

  return out;
}

export async function transformBaseImage(
  dataUrl: string,
  op: 'rotate90' | 'flipH' | 'flipV'
): Promise<{ dataUrl: string; width: number; height: number }> {
  const img = await loadHtmlImage(dataUrl);
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  const canvas = document.createElement('canvas');
  if (op === 'rotate90') {
    canvas.width = h;
    canvas.height = w;
  } else {
    canvas.width = w;
    canvas.height = h;
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');

  ctx.save();
  if (op === 'rotate90') {
    ctx.translate(h / 2, w / 2);
    ctx.rotate(Math.PI / 2);
    ctx.drawImage(img, -w / 2, -h / 2);
  } else if (op === 'flipH') {
    ctx.translate(w, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(img, 0, 0);
  } else {
    ctx.translate(0, h);
    ctx.scale(1, -1);
    ctx.drawImage(img, 0, 0);
  }
  ctx.restore();

  return {
    dataUrl: canvas.toDataURL('image/png'),
    width: canvas.width,
    height: canvas.height,
  };
}

export async function resizeBaseImage(
  dataUrl: string,
  targetWidth: number,
  targetHeight: number
): Promise<{ dataUrl: string; width: number; height: number }> {
  const img = await loadHtmlImage(dataUrl);
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(targetWidth));
  canvas.height = Math.max(1, Math.round(targetHeight));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return {
    dataUrl: canvas.toDataURL('image/png'),
    width: canvas.width,
    height: canvas.height,
  };
}
