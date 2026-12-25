import { describe, expect, it } from 'vitest';
import {
  CONVERT_CATEGORIES,
  classifyCategory,
  detectSignature,
  formatFileSize,
  getCompatibleOutputs,
  getExtension,
  parsePageRange,
} from '../src/converter/registry';

describe('converter registry categories', () => {
  it('defines the 6 universal converter categories', () => {
    expect(CONVERT_CATEGORIES.map((c) => c.id)).toEqual([
      'images',
      'documents',
      'pdf',
      'presentations',
      'spreadsheets',
      'media',
    ]);
  });

  it('classifies extensions and MIME types accurately', () => {
    expect(classifyCategory('png', 'image/png')).toBe('images');
    expect(classifyCategory('pdf', 'application/pdf')).toBe('pdf');
    expect(classifyCategory('xlsx', '')).toBe('spreadsheets');
    expect(classifyCategory('csv', 'text/csv')).toBe('spreadsheets');
    expect(classifyCategory('pptx', '')).toBe('presentations');
    expect(classifyCategory('md', 'text/markdown')).toBe('documents');
    expect(classifyCategory('mp4', 'video/mp4')).toBe('media');
  });

  it('returns truthful supported vs planned outputs', () => {
    const pngOuts = getCompatibleOutputs('images', 'png');
    expect(pngOuts.find((o) => o.id === 'webp')?.supported).toBe(true);
    expect(pngOuts.find((o) => o.id === 'pdf')?.supported).toBe(true);
    expect(pngOuts.find((o) => o.id === 'pptx')?.supported).toBe(true);

    const pptxOuts = getCompatibleOutputs('presentations', 'pptx');
    expect(pptxOuts.every((o) => o.supported === false)).toBe(true);

    const mediaOuts = getCompatibleOutputs('media', 'mp4');
    expect(mediaOuts.every((o) => o.supported === false)).toBe(true);

    const docxOuts = getCompatibleOutputs('documents', 'docx');
    expect(docxOuts.find((o) => o.id === 'pdf')?.supported).toBe(false);

    const mdOuts = getCompatibleOutputs('documents', 'md');
    expect(mdOuts.find((o) => o.id === 'pdf')?.supported).toBe(true);
    expect(mdOuts.find((o) => o.id === 'html')?.supported).toBe(true);
  });
});

describe('magic-byte signature detection', () => {
  it('detects PNG, JPEG, and PDF signatures', () => {
    expect(detectSignature(new Uint8Array([0x89, 0x50, 0x4e, 0x47]))?.ext).toBe('png');
    expect(detectSignature(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))?.ext).toBe('jpg');
    expect(detectSignature(new Uint8Array([0x25, 0x50, 0x44, 0x46]))?.ext).toBe('pdf');
    expect(detectSignature(new Uint8Array([0x01, 0x02, 0x03, 0x04]))).toBeNull();
  });
});

describe('converter helpers', () => {
  it('parses PDF page ranges safely', () => {
    expect(parsePageRange('1, 3-5', 6)).toEqual([0, 2, 3, 4]);
    expect(parsePageRange('', 3)).toEqual([0, 1, 2]);
    expect(parsePageRange('10-20', 4)).toEqual([]);
  });

  it('extracts extensions and formats file sizes', () => {
    expect(getExtension('photo.PNG?raw=1')).toBe('png');
    expect(getExtension('noext')).toBe('');
    expect(formatFileSize(512)).toBe('512 B');
    expect(formatFileSize(2048)).toBe('2.0 KB');
    expect(formatFileSize(5 * 1024 * 1024)).toBe('5.0 MB');
  });
});
