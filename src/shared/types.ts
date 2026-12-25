export const APP_NAME = 'Screenly';

export type ExportFormat = 'png' | 'jpg' | 'webp' | 'pdf';

export type CaptureMode = 'visible' | 'fullpage' | 'selected' | 'entire-screen';

export type RecordSource = 'tab' | 'screen' | 'window' | 'area';

export type RecordQuality = '720p' | '1080p' | '1440p';

export interface RecordingPreferences {
  source: RecordSource;
  tabAudio: boolean;
  microphone: boolean;
  webcam: boolean;
  quality: RecordQuality;
  countdown: 0 | 3 | 5;
}

export const DEFAULT_RECORDING_PREFERENCES: RecordingPreferences = {
  source: 'tab',
  tabAudio: true,
  microphone: false,
  webcam: false,
  quality: '1080p',
  countdown: 3,
};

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

export type PdfPaperSize = 'auto' | 'a4-portrait' | 'a4-landscape' | 'letter-portrait' | 'letter-landscape';

export interface UserPreferences {
  defaultFormat: ExportFormat;
  quickDownload: boolean;
  jpegQuality: number;
  downloadDir: string;
  saveAsDialog: boolean;
  pdfPaperSize: PdfPaperSize;
  pdfAddTimestamp: boolean;
}

export const DEFAULT_PREFERENCES: UserPreferences = {
  defaultFormat: 'png',
  quickDownload: false,
  jpegQuality: 0.92,
  downloadDir: '',
  saveAsDialog: false,
  pdfPaperSize: 'auto',
  pdfAddTimestamp: false,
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
