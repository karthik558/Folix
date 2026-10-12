/**
 * Folix Image Studio Operations Engine
 * 100% Client-side image manipulation, compression, resizing, format conversion,
 * cropping, rotation/flipping, and watermarking.
 */

import JSZip from 'jszip';

export interface ImageProcessingOptions {
  quality?: number; // 0.01 - 1.0
  format?: 'image/jpeg' | 'image/png' | 'image/webp';
  maxDimension?: number;
}

export interface CompressResult {
  blob: Blob;
  dataUrl: string;
  width: number;
  height: number;
  originalSize: number;
  compressedSize: number;
  savingsPercent: number;
}

export interface ProcessedImageResult {
  blob: Blob;
  dataUrl: string;
  width: number;
  height: number;
}

export interface CropRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type WatermarkPosition =
  | 'center'
  | 'tile'
  | 'bottom-right'
  | 'top-left'
  | 'bottom-left'
  | 'top-right';

export interface WatermarkOptions {
  text?: string;
  logoDataUrl?: string;
  fontSize?: number;
  color?: string;
  opacity?: number;
  position?: WatermarkPosition;
  rotation?: number; // degrees
  format?: 'image/jpeg' | 'image/png' | 'image/webp';
  quality?: number;
}

export type ImageFilterType = 'none' | 'grayscale' | 'sepia' | 'contrast' | 'invert';

/**
 * Loads a File, Blob, or Data URL / URL into an HTMLImageElement
 */
export function loadImage(source: File | Blob | string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined') {
      return reject(new Error('loadImage is only supported in browser environments.'));
    }

    const img = new Image();
    img.crossOrigin = 'anonymous';

    let objectUrl: string | null = null;

    img.onload = () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      resolve(img);
    };

    img.onerror = (err) => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      reject(new Error(`Failed to load image source: ${err}`));
    };

    if (typeof source === 'string') {
      img.src = source;
    } else {
      objectUrl = URL.createObjectURL(source);
      img.src = objectUrl;
    }
  });
}

/**
 * Converts a Canvas element into a Blob safely
 */
export function canvasToBlob(
  canvas: HTMLCanvasElement,
  format: string = 'image/jpeg',
  quality: number = 0.85
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Canvas toBlob failed to produce a valid blob.'));
      },
      format,
      quality
    );
  });
}

/**
 * Converts a Blob to a Base64 Data URL
 */
export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

/**
 * 1. Compress Image
 * Reduces file size using quality compression and optional max dimension bounding.
 */
export async function compressImage(
  source: File | Blob | string,
  options: ImageProcessingOptions = {}
): Promise<CompressResult> {
  const quality = options.quality ?? 0.8;
  const targetFormat = options.format ?? 'image/jpeg';
  const img = await loadImage(source);

  let originalSize = 0;
  if (source instanceof Blob) {
    originalSize = source.size;
  } else if (typeof source === 'string' && source.startsWith('data:')) {
    // Approximate byte length of base64
    originalSize = Math.round((source.length * 3) / 4);
  } else {
    originalSize = img.width * img.height * 4;
  }

  let targetWidth = img.naturalWidth || img.width;
  let targetHeight = img.naturalHeight || img.height;

  if (options.maxDimension && (targetWidth > options.maxDimension || targetHeight > options.maxDimension)) {
    if (targetWidth >= targetHeight) {
      targetHeight = Math.round((targetHeight / targetWidth) * options.maxDimension);
      targetWidth = options.maxDimension;
    } else {
      targetWidth = Math.round((targetWidth / targetHeight) * options.maxDimension);
      targetHeight = options.maxDimension;
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Failed to get 2D canvas context');

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  // White background for JPEG if transparent
  if (targetFormat === 'image/jpeg') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetWidth, targetHeight);
  }

  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

  const blob = await canvasToBlob(canvas, targetFormat, quality);
  const dataUrl = await blobToDataUrl(blob);
  const compressedSize = blob.size;
  const savingsPercent = originalSize > 0
    ? Math.max(0, Math.round(((originalSize - compressedSize) / originalSize) * 100))
    : 0;

  return {
    blob,
    dataUrl,
    width: targetWidth,
    height: targetHeight,
    originalSize,
    compressedSize,
    savingsPercent,
  };
}

/**
 * 2. Resize Image
 * Resizes an image to exact target dimensions with high-quality resampling.
 */
export async function resizeImage(
  source: File | Blob | string,
  options: {
    width: number;
    height: number;
    format?: 'image/jpeg' | 'image/png' | 'image/webp';
    quality?: number;
  }
): Promise<ProcessedImageResult> {
  const { width, height, format = 'image/png', quality = 0.92 } = options;
  const img = await loadImage(source);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Failed to get 2D canvas context');

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  if (format === 'image/jpeg') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
  }

  ctx.drawImage(img, 0, 0, width, height);

  const blob = await canvasToBlob(canvas, format, quality);
  const dataUrl = await blobToDataUrl(blob);

  return {
    blob,
    dataUrl,
    width,
    height,
  };
}

/**
 * 3. Crop Image
 * Extracts a rectangular region of an image.
 */
export async function cropImage(
  source: File | Blob | string,
  crop: CropRect,
  options: {
    format?: 'image/jpeg' | 'image/png' | 'image/webp';
    quality?: number;
  } = {}
): Promise<ProcessedImageResult> {
  const { format = 'image/png', quality = 0.92 } = options;
  const img = await loadImage(source);

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(crop.width));
  canvas.height = Math.max(1, Math.round(crop.height));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Failed to get 2D canvas context');

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  if (format === 'image/jpeg') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  ctx.drawImage(
    img,
    crop.x,
    crop.y,
    crop.width,
    crop.height,
    0,
    0,
    canvas.width,
    canvas.height
  );

  const blob = await canvasToBlob(canvas, format, quality);
  const dataUrl = await blobToDataUrl(blob);

  return {
    blob,
    dataUrl,
    width: canvas.width,
    height: canvas.height,
  };
}

/**
 * 4. Convert Image Format
 * Converts images between PNG, JPEG, and WebP formats.
 */
export async function convertImage(
  source: File | Blob | string,
  targetFormat: 'image/jpeg' | 'image/png' | 'image/webp',
  quality: number = 0.92
): Promise<ProcessedImageResult> {
  const img = await loadImage(source);
  const width = img.naturalWidth || img.width;
  const height = img.naturalHeight || img.height;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Failed to get 2D canvas context');

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  if (targetFormat === 'image/jpeg') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
  }

  ctx.drawImage(img, 0, 0, width, height);

  const blob = await canvasToBlob(canvas, targetFormat, quality);
  const dataUrl = await blobToDataUrl(blob);

  return {
    blob,
    dataUrl,
    width,
    height,
  };
}

/**
 * 5. Rotate & Flip Image
 * Handles arbitrary or 90/180/270 degree rotation and horizontal/vertical flipping.
 */
export async function rotateAndFlipImage(
  source: File | Blob | string,
  options: {
    angle: number; // degrees
    flipH?: boolean;
    flipV?: boolean;
    format?: 'image/jpeg' | 'image/png' | 'image/webp';
    quality?: number;
  }
): Promise<ProcessedImageResult> {
  const { angle = 0, flipH = false, flipV = false, format = 'image/png', quality = 0.92 } = options;
  const img = await loadImage(source);

  const srcWidth = img.naturalWidth || img.width;
  const srcHeight = img.naturalHeight || img.height;

  const rad = (angle * Math.PI) / 180;
  const absCos = Math.abs(Math.cos(rad));
  const absSin = Math.abs(Math.sin(rad));

  const newWidth = Math.round(srcWidth * absCos + srcHeight * absSin);
  const newHeight = Math.round(srcWidth * absSin + srcHeight * absCos);

  const canvas = document.createElement('canvas');
  canvas.width = newWidth;
  canvas.height = newHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Failed to get 2D canvas context');

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  if (format === 'image/jpeg') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, newWidth, newHeight);
  }

  ctx.translate(newWidth / 2, newHeight / 2);
  ctx.rotate(rad);
  ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
  ctx.drawImage(img, -srcWidth / 2, -srcHeight / 2, srcWidth, srcHeight);

  const blob = await canvasToBlob(canvas, format, quality);
  const dataUrl = await blobToDataUrl(blob);

  return {
    blob,
    dataUrl,
    width: newWidth,
    height: newHeight,
  };
}

/**
 * 6. Watermark Image
 * Applies customized text or stamp logo watermarks to an image.
 */
export async function watermarkImage(
  source: File | Blob | string,
  options: WatermarkOptions = {}
): Promise<ProcessedImageResult> {
  const {
    text,
    logoDataUrl,
    fontSize = 32,
    color = '#ffffff',
    opacity = 0.5,
    position = 'bottom-right',
    rotation = -30,
    format = 'image/png',
    quality = 0.92,
  } = options;

  const img = await loadImage(source);
  const width = img.naturalWidth || img.width;
  const height = img.naturalHeight || img.height;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Failed to get 2D canvas context');

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  if (format === 'image/jpeg') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
  }

  ctx.drawImage(img, 0, 0, width, height);

  ctx.save();
  ctx.globalAlpha = Math.max(0.05, Math.min(1, opacity));

  if (text) {
    ctx.font = `600 ${fontSize}px Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
    ctx.fillStyle = color;
    ctx.shadowColor = 'rgba(0,0,0,0.4)';
    ctx.shadowBlur = 4;
    ctx.shadowOffsetX = 1;
    ctx.shadowOffsetY = 1;

    if (position === 'tile') {
      const stepX = fontSize * 10;
      const stepY = fontSize * 4;
      ctx.rotate((rotation * Math.PI) / 180);
      for (let x = -width; x < width * 2; x += stepX) {
        for (let y = -height; y < height * 2; y += stepY) {
          ctx.fillText(text, x, y);
        }
      }
    } else if (position === 'center') {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.translate(width / 2, height / 2);
      ctx.rotate((rotation * Math.PI) / 180);
      ctx.fillText(text, 0, 0);
    } else if (position === 'bottom-right') {
      ctx.textAlign = 'right';
      ctx.textBaseline = 'bottom';
      ctx.fillText(text, width - 24, height - 24);
    } else if (position === 'bottom-left') {
      ctx.textAlign = 'left';
      ctx.textBaseline = 'bottom';
      ctx.fillText(text, 24, height - 24);
    } else if (position === 'top-left') {
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(text, 24, 24);
    } else if (position === 'top-right') {
      ctx.textAlign = 'right';
      ctx.textBaseline = 'top';
      ctx.fillText(text, width - 24, 24);
    }
  } else if (logoDataUrl) {
    const logoImg = await loadImage(logoDataUrl);
    const logoScale = Math.min((width * 0.25) / logoImg.width, (height * 0.25) / logoImg.height, 1);
    const logoW = logoImg.width * logoScale;
    const logoH = logoImg.height * logoScale;

    let posX = width - logoW - 24;
    let posY = height - logoH - 24;

    if (position === 'center') {
      posX = (width - logoW) / 2;
      posY = (height - logoH) / 2;
    } else if (position === 'top-left') {
      posX = 24;
      posY = 24;
    } else if (position === 'top-right') {
      posX = width - logoW - 24;
      posY = 24;
    } else if (position === 'bottom-left') {
      posX = 24;
      posY = height - logoH - 24;
    }

    ctx.drawImage(logoImg, posX, posY, logoW, logoH);
  }

  ctx.restore();

  const blob = await canvasToBlob(canvas, format, quality);
  const dataUrl = await blobToDataUrl(blob);

  return {
    blob,
    dataUrl,
    width,
    height,
  };
}

/**
 * 7. Apply Image Filter
 * Applies grayscale, sepia, contrast, or invert effects.
 */
export async function applyImageFilter(
  source: File | Blob | string,
  filter: ImageFilterType,
  options: {
    format?: 'image/jpeg' | 'image/png' | 'image/webp';
    quality?: number;
  } = {}
): Promise<ProcessedImageResult> {
  const { format = 'image/png', quality = 0.92 } = options;
  const img = await loadImage(source);
  const width = img.naturalWidth || img.width;
  const height = img.naturalHeight || img.height;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Failed to get 2D canvas context');

  if (filter === 'grayscale') {
    ctx.filter = 'grayscale(100%)';
  } else if (filter === 'sepia') {
    ctx.filter = 'sepia(100%)';
  } else if (filter === 'contrast') {
    ctx.filter = 'contrast(160%)';
  } else if (filter === 'invert') {
    ctx.filter = 'invert(100%)';
  } else {
    ctx.filter = 'none';
  }

  if (format === 'image/jpeg') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
  }

  ctx.drawImage(img, 0, 0, width, height);

  const blob = await canvasToBlob(canvas, format, quality);
  const dataUrl = await blobToDataUrl(blob);

  return {
    blob,
    dataUrl,
    width,
    height,
  };
}

/**
 * 8. Bundle Processed Images into a ZIP archive
 */
export async function bundleImagesToZip(
  items: { name: string; blob: Blob }[]
): Promise<Blob> {
  const zip = new JSZip();

  for (const item of items) {
    zip.file(item.name, item.blob);
  }

  return await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
}
