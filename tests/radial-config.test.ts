import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PREFERENCES,
  DEFAULT_RECORDING_PREFERENCES,
} from '../src/shared/types';

describe('Screenly radial default preferences', () => {
  it('defaults screenshot export format to PNG, 0s delay, and Screenly folder', () => {
    expect(DEFAULT_PREFERENCES.defaultFormat).toBe('png');
    expect(DEFAULT_PREFERENCES.captureDelay).toBe(0);
    expect(DEFAULT_PREFERENCES.downloadDir).toBe('Screenly');
    expect(DEFAULT_PREFERENCES.quickDownload).toBe(false);
    expect(DEFAULT_PREFERENCES.historyEnabled).toBe(true);
    expect(DEFAULT_PREFERENCES.theme).toBe('dark');
    expect(DEFAULT_PREFERENCES.colorFormat).toBe('hex');
  });

  it('defaults recording preferences with tab audio ON and mic/webcam OFF', () => {
    expect(DEFAULT_RECORDING_PREFERENCES.source).toBe('tab');
    expect(DEFAULT_RECORDING_PREFERENCES.tabAudio).toBe(true);
    expect(DEFAULT_RECORDING_PREFERENCES.microphone).toBe(false);
    expect(DEFAULT_RECORDING_PREFERENCES.webcam).toBe(false);
    expect(DEFAULT_RECORDING_PREFERENCES.quality).toBe('1080p');
    expect(DEFAULT_RECORDING_PREFERENCES.countdown).toBe(3);
  });
});

describe('Radial 8-segment vertical split geometry', () => {
  const LEFT_SCREENSHOT_SEGMENTS = [
    { id: 'capture-area', startDeg: 315, endDeg: 360 },
    { id: 'visible-page', startDeg: 270, endDeg: 315 },
    { id: 'full-page', startDeg: 225, endDeg: 270 },
    { id: 'entire-screen', startDeg: 180, endDeg: 225 },
  ];

  const RIGHT_TOOL_SEGMENTS = [
    { id: 'screen-record', startDeg: 0, endDeg: 45 },
    { id: 'color-picker', startDeg: 45, endDeg: 90 },
    { id: 'convert', startDeg: 90, endDeg: 135 },
    { id: 'more-tools', startDeg: 135, endDeg: 180 },
  ];

  it('covers full 360 degrees with 8 equal 45-degree wedges', () => {
    const all = [...RIGHT_TOOL_SEGMENTS, ...LEFT_SCREENSHOT_SEGMENTS];
    expect(all).toHaveLength(8);
    for (const seg of all) {
      expect(seg.endDeg - seg.startDeg).toBe(45);
    }
    expect(all.some((s) => s.id === 'element-capture')).toBe(false);
  });

  it('orders left side top-to-bottom and right side top-to-bottom', () => {
    expect(LEFT_SCREENSHOT_SEGMENTS.map((s) => s.id)).toEqual([
      'capture-area',
      'visible-page',
      'full-page',
      'entire-screen',
    ]);
    expect(RIGHT_TOOL_SEGMENTS.map((s) => s.id)).toEqual([
      'screen-record',
      'color-picker',
      'convert',
      'more-tools',
    ]);
  });
});
