import type { ConvertedOutput } from '../zip';
import { parsePageRange } from '../registry';

export interface PdfConvertOptions {
  operation: 'pdf-merge' | 'pdf-split' | 'pdf-rotate' | 'pdf-compress';
  pageRange: string;
  rotationDeg: 0 | 90 | 180 | 270;
}

function stripExt(name: string): string {
  const idx = name.lastIndexOf('.');
  return idx > 0 ? name.slice(0, idx) : name;
}

export async function processPdfFiles(
  files: File[],
  options: PdfConvertOptions
): Promise<ConvertedOutput> {
  if (files.length === 0) {
    throw new Error('Select at least one PDF file.');
  }
  const { PDFDocument, degrees } = await import('pdf-lib');

  if (options.operation === 'pdf-merge') {
    const merged = await PDFDocument.create();
    for (const file of files) {
      const bytes = await file.arrayBuffer();
      const src = await PDFDocument.load(bytes);
      const pages = await merged.copyPages(src, src.getPageIndices());
      pages.forEach((p) => merged.addPage(p));
    }
    const outBytes = await merged.save({ useObjectStreams: true });
    return {
      filename: 'screenly-merged.pdf',
      blob: new Blob([new Uint8Array(outBytes)], { type: 'application/pdf' }),
      mime: 'application/pdf',
    };
  }

  const first = files[0];
  const bytes = await first.arrayBuffer();
  const src = await PDFDocument.load(bytes);
  const totalPages = src.getPageCount();
  const baseName = stripExt(first.name);

  if (options.operation === 'pdf-split') {
    const indices = parsePageRange(options.pageRange, totalPages);
    if (indices.length === 0) {
      throw new Error(`No valid pages in range "${options.pageRange}" (PDF has ${totalPages} pages).`);
    }
    const out = await PDFDocument.create();
    const pages = await out.copyPages(src, indices);
    pages.forEach((p) => out.addPage(p));
    const outBytes = await out.save({ useObjectStreams: true });
    return {
      filename: `${baseName}-pages.pdf`,
      blob: new Blob([new Uint8Array(outBytes)], { type: 'application/pdf' }),
      mime: 'application/pdf',
    };
  }

  if (options.operation === 'pdf-rotate') {
    const indices = parsePageRange(options.pageRange, totalPages);
    const target = indices.length > 0 ? indices : src.getPageIndices();
    for (const idx of target) {
      const page = src.getPage(idx);
      const current = page.getRotation().angle;
      page.setRotation(degrees((current + options.rotationDeg) % 360));
    }
    const outBytes = await src.save({ useObjectStreams: true });
    return {
      filename: `${baseName}-rotated.pdf`,
      blob: new Blob([new Uint8Array(outBytes)], { type: 'application/pdf' }),
      mime: 'application/pdf',
    };
  }

  // pdf-compress (re-save with object streams optimization)
  const outBytes = await src.save({ useObjectStreams: true, addDefaultPage: false });
  return {
    filename: `${baseName}-optimized.pdf`,
    blob: new Blob([new Uint8Array(outBytes)], { type: 'application/pdf' }),
    mime: 'application/pdf',
  };
}
