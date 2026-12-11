export const APP_NAME = 'Screenly';

export type ExportFormat = 'png' | 'jpg' | 'webp' | 'pdf';

export type CaptureMode = 'visible' | 'fullpage' | 'selected';

export interface SelectionRect {
  x: number;
  y: number;
  width: number;
  height: number;
  devicePixelRatio: number;
}

export interface FullPageFrame {
  dataUrl: string;
  x: number;
  y: number;
}

export interface FullPageMetrics {
  scrollWidth: number;
  scrollHeight: number;
  viewportWidth: number;
  viewportHeight: number;
  devicePixelRatio: number;
}

export interface UserPreferences {
  defaultFormat: ExportFormat;
  quickDownload: boolean;
  jpegQuality: number;
}

export const DEFAULT_PREFERENCES: UserPreferences = {
  defaultFormat: 'png',
  quickDownload: false,
  jpegQuality: 0.92,
};

export interface PreviewPayload {
  id: string;
  dataUrl: string;
  width: number;
  height: number;
  sourceTitle: string;
  mode: CaptureMode | 'image';
  preferredFormat: ExportFormat;
  createdAt: number;
}
