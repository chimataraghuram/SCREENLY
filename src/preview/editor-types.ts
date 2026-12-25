import type { ExportFormat, PdfPaperSize } from '../shared/types';

export type EditorTool =
  | 'select'
  | 'crop'
  | 'pen'
  | 'highlighter'
  | 'text'
  | 'arrow'
  | 'shape'
  | 'blur'
  | 'pixelate'
  | 'redact'
  | 'adjust'
  | 'resize';

export type ShapeKind = 'rect' | 'roundRect' | 'ellipse' | 'line' | 'marker';

export interface Point {
  x: number;
  y: number;
}

export interface AnnotationObject {
  id: string;
  kind:
    | 'pen'
    | 'highlighter'
    | 'arrow'
    | 'line'
    | 'rect'
    | 'roundRect'
    | 'ellipse'
    | 'text'
    | 'marker'
    | 'blur'
    | 'pixelate'
    | 'redact';
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  points?: Point[];
  color: string;
  bgColor?: string;
  fill?: boolean;
  strokeWidth: number;
  opacity: number; // 0.1 - 1
  blurIntensity?: number; // blur px or pixelate block size
  text?: string;
  fontFamily?: string;
  fontSize?: number;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  markerNumber?: number;
}

export interface ImageAdjustments {
  brightness: number; // 50 - 150 (%)
  contrast: number;   // 50 - 150 (%)
  saturation: number; // 0 - 200 (%)
  grayscale: number;  // 0 - 100 (%)
}

export interface FrameStyle {
  padding: number;
  bgColor: string;
  borderWidth: number;
  borderColor: string;
  radius: number;
}

export interface HistorySnapshot {
  baseDataUrl: string;
  width: number;
  height: number;
  annotations: AnnotationObject[];
  adjustments: ImageAdjustments;
  frame: FrameStyle;
}

export interface DocumentTabState {
  id: string;
  filename: string;
  mode: string;
  originalDataUrl: string;
  originalWidth: number;
  originalHeight: number;
  baseDataUrl: string;
  width: number;
  height: number;
  annotations: AnnotationObject[];
  adjustments: ImageAdjustments;
  frame: FrameStyle;
  undoStack: HistorySnapshot[];
  redoStack: HistorySnapshot[];
  selectedAnnotationId: string | null;
  dirty: boolean;
  preferredFormat: ExportFormat;
  pdfPaperSize: PdfPaperSize;
  pdfOrientation: 'portrait' | 'landscape';
  exportQuality: number;
}

export const DEFAULT_ADJUSTMENTS: ImageAdjustments = {
  brightness: 100,
  contrast: 100,
  saturation: 100,
  grayscale: 0,
};

export const DEFAULT_FRAME: FrameStyle = {
  padding: 0,
  bgColor: '#0f172a',
  borderWidth: 0,
  borderColor: '#38bdf8',
  radius: 0,
};

export function cloneSnapshot(doc: DocumentTabState): HistorySnapshot {
  return {
    baseDataUrl: doc.baseDataUrl,
    width: doc.width,
    height: doc.height,
    annotations: JSON.parse(JSON.stringify(doc.annotations)) as AnnotationObject[],
    adjustments: { ...doc.adjustments },
    frame: { ...doc.frame },
  };
}
