import { describe, expect, it } from 'vitest';
import {
  buildFilename,
  computePdfPageDimensions,
  computeScaledCropRect,
  getMimeType,
} from '../src/utils/image-converter';

describe('getMimeType', () => {
  it('maps image formats to correct MIME types', () => {
    expect(getMimeType('png')).toBe('image/png');
    expect(getMimeType('jpg')).toBe('image/jpeg');
    expect(getMimeType('webp')).toBe('image/webp');
  });
});

describe('buildFilename', () => {
  it('builds a sanitized timestamped filename', () => {
    const fixedDate = new Date(2026, 11, 11, 17, 35, 9);
    expect(buildFilename('Full Page!', 'pdf', fixedDate)).toBe(
      'screenly-full-page-2026-12-11_17-35-09.pdf'
    );
  });

  it('falls back to capture when prefix has no valid characters', () => {
    const fixedDate = new Date(2026, 0, 2, 3, 4, 5);
    expect(buildFilename('***', 'png', fixedDate)).toBe(
      'screenly-capture-2026-01-02_03-04-05.png'
    );
  });
});

describe('computeScaledCropRect', () => {
  it('scales coordinates by devicePixelRatio and clamps within image bounds', () => {
    const res = computeScaledCropRect(
      { x: 10, y: 20, width: 100, height: 50, devicePixelRatio: 2 },
      1000,
      800
    );
    expect(res).toEqual({ sx: 20, sy: 40, sw: 200, sh: 100 });
  });

  it('clamps out-of-bounds crop regions safely', () => {
    const res = computeScaledCropRect(
      { x: 450, y: 380, width: 200, height: 200, devicePixelRatio: 2 },
      1000,
      800
    );
    expect(res).toEqual({ sx: 900, sy: 760, sw: 100, sh: 40 });
  });
});

describe('computePdfPageDimensions', () => {
  it('selects landscape for wide images and portrait for tall full-page captures', () => {
    const wide = computePdfPageDimensions(1920, 1080);
    expect(wide.orientation).toBe('landscape');
    expect(wide.widthPt).toBeCloseTo(1440);
    expect(wide.heightPt).toBeCloseTo(810);

    const tall = computePdfPageDimensions(1280, 6000);
    expect(tall.orientation).toBe('portrait');
    expect(tall.widthPt).toBeCloseTo(960);
    expect(tall.heightPt).toBeCloseTo(4500);
  });

  it('scales down huge full-page captures to stay within PDF max dimension', () => {
    const huge = computePdfPageDimensions(1440, 30000);
    expect(huge.heightPt).toBeLessThanOrEqual(14000);
    expect(huge.orientation).toBe('portrait');
  });
});
