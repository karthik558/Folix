export interface PdfMetadata {
  title?: string;
  author?: string;
  subject?: string;
  keywords?: string[];
  creator?: string;
  producer?: string;
  creationDate?: Date;
  modificationDate?: Date;
  pageCount: number;
  isEncrypted?: boolean;
  fileSize: number;
  pageSize?: { width: number; height: number };
}

export interface PageDimension {
  pageNumber: number;
  width: number;
  height: number;
  rotation: number;
}

export type AnnotationType =
  | 'text'
  | 'draw'
  | 'highlight'
  | 'underline'
  | 'strikethrough'
  | 'rectangle'
  | 'circle'
  | 'arrow'
  | 'image'
  | 'stamp'
  | 'signature';

export interface Point {
  x: number;
  y: number;
}

export interface Annotation {
  sourceFont?: import('@/lib/pdf/editor-fonts').EditorFace;
  id: string;
  pageIndex: number;
  type: AnnotationType;
  x: number;
  y: number;
  width: number;
  height: number;
  text?: string;
  fontSize?: number;
  fontFamily?: string;
  color?: string;
  fillColor?: string;
  strokeWidth?: number;
  opacity?: number;
  points?: Point[];
  imageDataUrl?: string;
  rotation?: number;
  flipX?: boolean;
  flipY?: boolean;
  filter?: 'none' | 'grayscale' | 'sepia' | 'contrast' | 'invert';
  backgroundColor?: string;
  fontWeight?: string;
  fontStyle?: string;
  textDecoration?: string;
  textAlign?: 'left' | 'center' | 'right' | 'justify';
  href?: string;
  hidden?: boolean;
  originalBox?: OriginalTextBox;
  lineHeight?: number;
  baseline?: number;
}

export interface OriginalTextBox {
  sourceColor?: string;
  lines?: DetectedTextItem[];
  id?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  pageIndex: number;
  backgroundColor?: string;
}

export interface DetectedTextItem {
  native?: import('@/lib/pdf/native-text').NativeLine;
  breaks?: { index: number; x: number; gap: number }[];
  sourceFont?: import('@/lib/pdf/editor-fonts').EditorFace;
  lines?: DetectedTextItem[];
  lineHeight?: number;
  baseline?: number;
  id: string;
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
  fontSize: number;
  fontFamily?: string;
  fontWeight?: string;
  fontStyle?: string;
  textDecoration?: string;
}

export type FormFieldType = 'text' | 'checkbox' | 'radio' | 'dropdown';

export interface FormFieldItem {
  id: string;
  name: string;
  type: FormFieldType;
  pageIndex: number;
  x: number;
  y: number;
  width: number;
  height: number;
  value: string | boolean;
  options?: string[];
  required?: boolean;
  readOnly?: boolean;
}

export interface RedactionArea {
  id: string;
  pageIndex: number;
  x: number;
  y: number;
  width: number;
  height: number;
  reason?: string;
}

export interface DigitalCertificateInfo {
  commonName: string;
  organization?: string;
  country?: string;
  issuer: string;
  validFrom: string;
  validTo: string;
  sha256Fingerprint: string;
  isSelfSigned: boolean;
}

export interface ElectronicSignature {
  id: string;
  pageIndex: number;
  x: number;
  y: number;
  width: number;
  height: number;
  dataUrl: string;
  type: 'drawn' | 'typed' | 'image' | 'crypto';
  signerName: string;
  timestamp: string;
  reason?: string;
  location?: string;
  certificate?: DigitalCertificateInfo;
}

export type ToolCategory =
  | 'organize'
  | 'edit'
  | 'convert'
  | 'sign'
  | 'security'
  | 'forms'
  | 'ocr'
  | 'process'
  | 'image'
  | 'advanced';

export interface ToolDefinition {
  id: string;
  title: string;
  description: string;
  category: ToolCategory;
  icon: string;
  iconColor?: string;
  path: string;
  badge?: string;
  isPopular?: boolean;
  isClientSide: boolean;
}

export interface BatchItem {
  id: string;
  file: File;
  name: string;
  size: number;
  status: 'pending' | 'processing' | 'completed' | 'error';
  progress: number;
  outputBytes?: Uint8Array;
  outputName?: string;
  error?: string;
}
