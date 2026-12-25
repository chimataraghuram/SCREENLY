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

export type ColorFormat = 'hex' | 'rgb' | 'hsl';
export type WheelSize = 'small' | 'medium' | 'large';
export type ThemeMode = 'dark' | 'light';

export interface UserPreferences {
  // Screenshot
  defaultCaptureMode: CaptureMode;
  defaultFormat: ExportFormat;
  jpegQuality: number;
  captureDelay: 0 | 3 | 5;
  rememberFormat: boolean;
  quickPreview: boolean;
  autoCopyScreenshot: boolean;
  quickDownload: boolean;
  // Convert
  convertImageFormat: 'png' | 'jpg' | 'webp' | 'bmp' | 'ico' | 'pdf' | 'pptx';
  convertQuality: number;
  pdfPaperSize: PdfPaperSize;
  pdfOrientation: 'portrait' | 'landscape';
  pdfAddTimestamp: boolean;
  batchConvert: boolean;
  // Color Picker & Editor
  colorFormat: ColorFormat;
  autoCopyColor: boolean;
  saveColorHistory: boolean;
  annotationColor: string;
  penThickness: number;
  blurIntensity: number;
  quickEdit: boolean;
  // Downloads & Save
  downloadDir: string;
  filenamePattern: string;
  saveAsDialog: boolean;
  rememberExportPrefs: boolean;
  // Wheel & Preferences
  wheelSize: WheelSize;
  enableAnimations: boolean;
  reducedMotion: boolean;
  rememberPreferences: boolean;
  theme: ThemeMode;
  // History
  historyEnabled: boolean;
  historyRetention: number;
}

export const DEFAULT_PREFERENCES: UserPreferences = {
  defaultCaptureMode: 'visible',
  defaultFormat: 'png',
  jpegQuality: 0.92,
  captureDelay: 0,
  rememberFormat: true,
  quickPreview: true,
  autoCopyScreenshot: false,
  quickDownload: false,
  convertImageFormat: 'png',
  convertQuality: 0.92,
  pdfPaperSize: 'auto',
  pdfOrientation: 'portrait',
  pdfAddTimestamp: false,
  batchConvert: true,
  colorFormat: 'hex',
  autoCopyColor: true,
  saveColorHistory: true,
  annotationColor: '#38bdf8',
  penThickness: 3,
  blurIntensity: 14,
  quickEdit: true,
  downloadDir: 'Screenly',
  filenamePattern: 'screenly-{mode}-{date}_{time}',
  saveAsDialog: false,
  rememberExportPrefs: true,
  wheelSize: 'medium',
  enableAnimations: true,
  reducedMotion: false,
  rememberPreferences: true,
  theme: 'dark',
  historyEnabled: true,
  historyRetention: 25,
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
