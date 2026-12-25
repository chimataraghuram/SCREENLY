export type ConvertCategory =
  | 'images'
  | 'documents'
  | 'pdf'
  | 'presentations'
  | 'spreadsheets'
  | 'media';

export interface CategoryMeta {
  id: ConvertCategory;
  label: string;
  shortSub: string;
  description: string;
  listedFormats: string[];
  accent: string;
}

export interface OutputFormatOption {
  id: string;
  label: string;
  ext: string;
  mime: string;
  supported: boolean;
  engine: string;
  note?: string;
}

export interface DetectedFileInfo {
  name: string;
  ext: string;
  mime: string;
  size: number;
  category: ConvertCategory;
  signatureMatch: string | null;
}

export const CONVERT_CATEGORIES: CategoryMeta[] = [
  {
    id: 'images',
    label: 'Images',
    shortSub: 'PNG, JPG, WebP…',
    description: 'PNG, JPG, JPEG, WebP, SVG, GIF, BMP, TIFF, ICO, AVIF and HEIC.',
    listedFormats: ['png', 'jpg', 'jpeg', 'webp', 'svg', 'gif', 'bmp', 'tiff', 'ico', 'avif', 'heic'],
    accent: '#a78bfa',
  },
  {
    id: 'documents',
    label: 'Documents',
    shortSub: 'TXT, MD, HTML…',
    description: 'DOC, DOCX, TXT, RTF, HTML, Markdown and ODT.',
    listedFormats: ['doc', 'docx', 'txt', 'rtf', 'html', 'md', 'odt'],
    accent: '#60a5fa',
  },
  {
    id: 'pdf',
    label: 'PDF',
    shortSub: 'Merge, split…',
    description: 'Convert, merge, split, compress, rotate and organize.',
    listedFormats: ['pdf'],
    accent: '#f43f5e',
  },
  {
    id: 'presentations',
    label: 'Presentations',
    shortSub: 'PPT, PPTX, ODP',
    description: 'PPT, PPTX and ODP (Image(s) → PPTX supported locally).',
    listedFormats: ['ppt', 'pptx', 'odp'],
    accent: '#fb923c',
  },
  {
    id: 'spreadsheets',
    label: 'Spreadsheets',
    shortSub: 'XLSX, CSV, ODS',
    description: 'XLS, XLSX, CSV, TSV and ODS.',
    listedFormats: ['xls', 'xlsx', 'csv', 'tsv', 'ods'],
    accent: '#34d399',
  },
  {
    id: 'media',
    label: 'Media',
    shortSub: 'MP4, WebM, MP3',
    description: 'MP4, WebM, MOV, AVI, MKV, MP3, WAV, AAC, FLAC and GIF.',
    listedFormats: ['mp4', 'webm', 'mov', 'avi', 'mkv', 'mp3', 'wav', 'aac', 'flac', 'gif'],
    accent: '#c084fc',
  },
];

export const FILE_SIZE_LIMITS: Record<ConvertCategory, number> = {
  images: 40 * 1024 * 1024, // 40 MB
  documents: 25 * 1024 * 1024, // 25 MB
  pdf: 80 * 1024 * 1024, // 80 MB
  presentations: 60 * 1024 * 1024, // 60 MB
  spreadsheets: 30 * 1024 * 1024, // 30 MB
  media: 120 * 1024 * 1024, // 120 MB
};

export function getExtension(filename: string): string {
  const clean = filename.split('?')[0].split('#')[0];
  const idx = clean.lastIndexOf('.');
  if (idx === -1 || idx === clean.length - 1) return '';
  return clean.slice(idx + 1).toLowerCase();
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(kb < 10 ? 1 : 0)} KB`;
  const mb = kb / 1024;
  if (mb < 1024) return `${mb.toFixed(mb < 10 ? 1 : 0)} MB`;
  return `${(mb / 1024).toFixed(2)} GB`;
}

/**
 * Parses a human page range string such as "1, 3-5, 2" into 0-based page indices.
 */
export function parsePageRange(spec: string, totalPages: number): number[] {
  if (totalPages <= 0) return [];
  const trimmed = spec.trim();
  if (!trimmed) {
    return Array.from({ length: totalPages }, (_, i) => i);
  }
  const result: number[] = [];
  const parts = trimmed.split(',');
  for (const rawPart of parts) {
    const part = rawPart.trim();
    if (!part) continue;
    const rangeMatch = /^(\d+)\s*-\s*(\d+)$/.exec(part);
    if (rangeMatch) {
      const rawStart = parseInt(rangeMatch[1], 10);
      const rawEnd = parseInt(rangeMatch[2], 10);
      const lo = Math.max(1, Math.min(rawStart, rawEnd));
      const hi = Math.min(totalPages, Math.max(rawStart, rawEnd));
      if (lo > hi) continue;
      if (rawStart <= rawEnd) {
        for (let p = lo; p <= hi; p++) result.push(p - 1);
      } else {
        for (let p = hi; p >= lo; p--) result.push(p - 1);
      }
      continue;
    }
    const single = /^\d+$/.exec(part);
    if (single) {
      const p = parseInt(single[0], 10);
      if (p >= 1 && p <= totalPages) result.push(p - 1);
    }
  }
  return result;
}

/**
 * Inspects leading magic bytes to verify or refine file format detection.
 */
export function detectSignature(bytes: Uint8Array): { ext: string; label: string } | null {
  if (bytes.length < 4) return null;
  // PNG: 89 50 4E 47
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return { ext: 'png', label: 'PNG image signature' };
  }
  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { ext: 'jpg', label: 'JPEG image signature' };
  }
  // GIF: 47 49 46 38
  if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38) {
    return { ext: 'gif', label: 'GIF image signature' };
  }
  // BMP: 42 4D
  if (bytes[0] === 0x42 && bytes[1] === 0x4d) {
    return { ext: 'bmp', label: 'BMP image signature' };
  }
  // ICO: 00 00 01 00
  if (bytes[0] === 0x00 && bytes[1] === 0x00 && bytes[2] === 0x01 && bytes[3] === 0x00) {
    return { ext: 'ico', label: 'ICO icon signature' };
  }
  // PDF: %PDF
  if (bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46) {
    return { ext: 'pdf', label: 'PDF document signature' };
  }
  // WEBP: RIFF....WEBP
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return { ext: 'webp', label: 'WebP image signature' };
  }
  // ZIP / OOXML / ODF: 50 4B 03 04
  if (bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04) {
    return { ext: 'zip', label: 'ZIP / Office archive signature' };
  }
  // WebM/MKV: 1A 45 DF A3
  if (bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3) {
    return { ext: 'webm', label: 'Matroska / WebM signature' };
  }
  // MP4/MOV: ....ftyp
  if (
    bytes.length >= 8 &&
    bytes[4] === 0x66 &&
    bytes[5] === 0x74 &&
    bytes[6] === 0x79 &&
    bytes[7] === 0x70
  ) {
    return { ext: 'mp4', label: 'ISO Base Media (MP4/MOV) signature' };
  }
  return null;
}

export function classifyCategory(ext: string, mime: string): ConvertCategory {
  const e = ext.toLowerCase();
  const m = mime.toLowerCase();

  if (e === 'pdf' || m === 'application/pdf') return 'pdf';
  if (['xls', 'xlsx', 'csv', 'tsv', 'ods'].includes(e) || m.includes('spreadsheet') || m === 'text/csv' || m === 'text/tab-separated-values') {
    return 'spreadsheets';
  }
  if (['ppt', 'pptx', 'odp'].includes(e) || m.includes('presentation')) {
    return 'presentations';
  }
  if (['doc', 'docx', 'txt', 'rtf', 'html', 'htm', 'md', 'markdown', 'odt'].includes(e) || m === 'text/plain' || m === 'text/html' || m === 'text/markdown') {
    return 'documents';
  }
  if (['mp4', 'webm', 'mov', 'avi', 'mkv', 'mp3', 'wav', 'aac', 'flac', 'ogg', 'm4a'].includes(e) || m.startsWith('video/') || m.startsWith('audio/')) {
    return 'media';
  }
  if (['png', 'jpg', 'jpeg', 'webp', 'svg', 'gif', 'bmp', 'tiff', 'tif', 'ico', 'avif', 'heic'].includes(e) || m.startsWith('image/')) {
    return 'images';
  }
  return 'documents';
}

export async function detectFile(file: File): Promise<DetectedFileInfo> {
  let signature: { ext: string; label: string } | null = null;
  try {
    const slice = await file.slice(0, 16).arrayBuffer();
    signature = detectSignature(new Uint8Array(slice));
  } catch {
    signature = null;
  }

  let ext = getExtension(file.name);
  if (!ext && signature && signature.ext !== 'zip') {
    ext = signature.ext;
  }
  if (signature && ['png', 'jpg', 'gif', 'bmp', 'ico', 'webp', 'pdf'].includes(signature.ext)) {
    ext = signature.ext;
  }
  const mime = file.type || 'application/octet-stream';
  const category = classifyCategory(ext, mime);
  return {
    name: file.name,
    ext: ext || 'bin',
    mime,
    size: file.size,
    category,
    signatureMatch: signature ? signature.label : null,
  };
}

/**
 * Capability Registry — defines strictly which output conversions are genuinely
 * implemented and tested locally vs planned for a future release.
 */
export function getCompatibleOutputs(category: ConvertCategory, inputExt: string): OutputFormatOption[] {
  const ext = inputExt.toLowerCase();

  switch (category) {
    case 'images': {
      const canDecodeInBrowser = !['heic', 'tiff', 'tif'].includes(ext);
      return [
        { id: 'png', label: 'PNG', ext: 'png', mime: 'image/png', supported: canDecodeInBrowser, engine: 'Canvas' },
        { id: 'jpg', label: 'JPG', ext: 'jpg', mime: 'image/jpeg', supported: canDecodeInBrowser, engine: 'Canvas' },
        { id: 'webp', label: 'WebP', ext: 'webp', mime: 'image/webp', supported: canDecodeInBrowser, engine: 'Canvas' },
        { id: 'bmp', label: 'BMP', ext: 'bmp', mime: 'image/bmp', supported: canDecodeInBrowser, engine: 'Canvas BMP Encoder' },
        { id: 'ico', label: 'ICO', ext: 'ico', mime: 'image/x-icon', supported: canDecodeInBrowser, engine: 'Canvas ICO Packager' },
        { id: 'pdf', label: 'PDF', ext: 'pdf', mime: 'application/pdf', supported: canDecodeInBrowser, engine: 'jsPDF' },
        { id: 'pptx', label: 'PPTX', ext: 'pptx', mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', supported: canDecodeInBrowser, engine: 'PptxGenJS' },
        { id: 'avif', label: 'AVIF', ext: 'avif', mime: 'image/avif', supported: false, engine: 'WASM Encoder (Planned)', note: 'Planned — browser encoding varies' },
        { id: 'svg', label: 'SVG', ext: 'svg', mime: 'image/svg+xml', supported: false, engine: 'Vectorizer (Planned)', note: 'Planned' },
      ];
    }

    case 'documents': {
      const isTextBased = ['txt', 'md', 'markdown', 'html', 'htm'].includes(ext);
      return [
        { id: 'pdf', label: 'PDF', ext: 'pdf', mime: 'application/pdf', supported: isTextBased, engine: 'jsPDF', note: isTextBased ? undefined : 'Complex Office layout engine planned' },
        { id: 'txt', label: 'TXT', ext: 'txt', mime: 'text/plain', supported: isTextBased, engine: 'Local Text Engine' },
        { id: 'html', label: 'HTML', ext: 'html', mime: 'text/html', supported: isTextBased, engine: 'Local HTML Engine' },
        { id: 'md', label: 'Markdown', ext: 'md', mime: 'text/markdown', supported: isTextBased, engine: 'Local Markdown Engine' },
        { id: 'docx', label: 'DOCX', ext: 'docx', mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', supported: false, engine: 'DOCX Engine (Planned)', note: 'Planned' },
        { id: 'rtf', label: 'RTF', ext: 'rtf', mime: 'application/rtf', supported: false, engine: 'Planned', note: 'Planned' },
        { id: 'odt', label: 'ODT', ext: 'odt', mime: 'application/vnd.oasis.opendocument.text', supported: false, engine: 'Planned', note: 'Planned' },
      ];
    }

    case 'pdf': {
      return [
        { id: 'pdf-merge', label: 'Merge PDF', ext: 'pdf', mime: 'application/pdf', supported: true, engine: 'pdf-lib' },
        { id: 'pdf-split', label: 'Split / Extract Pages', ext: 'pdf', mime: 'application/pdf', supported: true, engine: 'pdf-lib' },
        { id: 'pdf-rotate', label: 'Rotate Pages', ext: 'pdf', mime: 'application/pdf', supported: true, engine: 'pdf-lib' },
        { id: 'pdf-compress', label: 'Optimize / Re-save', ext: 'pdf', mime: 'application/pdf', supported: true, engine: 'pdf-lib' },
        { id: 'png', label: 'Pages → PNG', ext: 'png', mime: 'image/png', supported: false, engine: 'PDF.js (Planned)', note: 'Planned — requires PDF.js renderer' },
      ];
    }

    case 'presentations': {
      return [
        { id: 'pdf', label: 'PDF', ext: 'pdf', mime: 'application/pdf', supported: false, engine: 'Slide Renderer (Planned)', note: 'Planned — faithful PPTX rendering requires server/WASM engine' },
        { id: 'png', label: 'Slides → PNG', ext: 'png', mime: 'image/png', supported: false, engine: 'Slide Renderer (Planned)', note: 'Planned' },
        { id: 'pptx', label: 'PPTX', ext: 'pptx', mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', supported: false, engine: 'Planned', note: 'Use Images → PPTX to create slides locally' },
      ];
    }

    case 'spreadsheets': {
      const isSupportedSheet = ['xls', 'xlsx', 'csv', 'tsv', 'ods'].includes(ext);
      return [
        { id: 'xlsx', label: 'XLSX', ext: 'xlsx', mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', supported: isSupportedSheet, engine: 'SheetJS' },
        { id: 'xls', label: 'XLS', ext: 'xls', mime: 'application/vnd.ms-excel', supported: isSupportedSheet, engine: 'SheetJS' },
        { id: 'csv', label: 'CSV', ext: 'csv', mime: 'text/csv', supported: isSupportedSheet, engine: 'SheetJS' },
        { id: 'tsv', label: 'TSV', ext: 'tsv', mime: 'text/tab-separated-values', supported: isSupportedSheet, engine: 'SheetJS' },
        { id: 'ods', label: 'ODS', ext: 'ods', mime: 'application/vnd.oasis.opendocument.spreadsheet', supported: isSupportedSheet, engine: 'SheetJS' },
        { id: 'json', label: 'JSON', ext: 'json', mime: 'application/json', supported: isSupportedSheet, engine: 'SheetJS' },
        { id: 'html', label: 'HTML Table', ext: 'html', mime: 'text/html', supported: isSupportedSheet, engine: 'SheetJS' },
        { id: 'pdf', label: 'PDF Table', ext: 'pdf', mime: 'application/pdf', supported: isSupportedSheet, engine: 'SheetJS + jsPDF' },
      ];
    }

    case 'media': {
      return [
        { id: 'mp4', label: 'MP4', ext: 'mp4', mime: 'video/mp4', supported: false, engine: 'FFmpeg WASM (Planned)', note: 'Planned — requires FFmpeg WASM bundle' },
        { id: 'webm', label: 'WebM', ext: 'webm', mime: 'video/webm', supported: false, engine: 'FFmpeg WASM (Planned)', note: 'Planned' },
        { id: 'gif', label: 'GIF', ext: 'gif', mime: 'image/gif', supported: false, engine: 'FFmpeg WASM (Planned)', note: 'Planned' },
        { id: 'mp3', label: 'MP3', ext: 'mp3', mime: 'audio/mpeg', supported: false, engine: 'FFmpeg WASM (Planned)', note: 'Planned' },
        { id: 'wav', label: 'WAV', ext: 'wav', mime: 'audio/wav', supported: false, engine: 'FFmpeg WASM (Planned)', note: 'Planned' },
      ];
    }
  }
}
