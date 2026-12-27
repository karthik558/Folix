'use client';

import { Dropdown } from '@/components/common/Dropdown';
import React, { useState, useEffect, useRef, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import {
  Image as ImageIcon,
  Minimize2,
  Crop as CropIcon,
  RotateCw,
  RotateCcw,
  FlipHorizontal,
  FlipVertical,
  Stamp,
  Repeat,
  Download,
  Trash2,
  Plus,
  CheckCircle2,
  AlertCircle,
  FolderArchive,
  Maximize2,
  SlidersHorizontal,
  Info,
} from 'lucide-react';
import { DropZone } from '@/components/common/DropZone';
import {
  compressImage,
  resizeImage,
  cropImage,
  convertImage,
  rotateAndFlipImage,
  watermarkImage,
  bundleImagesToZip,
  CropRect,
  WatermarkPosition,
} from '@/lib/image/operations';
import { formatFileSize, downloadBlob } from '@/lib/utils';

type ImageToolType = 'compress' | 'resize' | 'crop' | 'convert' | 'rotate' | 'watermark';

interface UploadedImageItem {
  id: string;
  file: File;
  name: string;
  size: number;
  dataUrl: string;
  width: number;
  height: number;
  processedBlob?: Blob;
  processedDataUrl?: string;
  processedSize?: number;
  status?: 'idle' | 'processing' | 'done' | 'error';
  errorMessage?: string;
}

function ImageStudioContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const toolParam = searchParams.get('tool') as ImageToolType | null;
  const initialTool = (toolParam && ['compress', 'resize', 'crop', 'convert', 'rotate', 'watermark'].includes(toolParam)) ? toolParam : 'compress';

  const [activeTool, setActiveTool] = useState<ImageToolType>(initialTool);

  useEffect(() => {
    if (toolParam && ['compress', 'resize', 'crop', 'convert', 'rotate', 'watermark'].includes(toolParam)) {
      setActiveTool(toolParam);
    }
  }, [toolParam]);
  const [images, setImages] = useState<UploadedImageItem[]>([]);
  const [selectedImageIndex, setSelectedImageIndex] = useState<number>(0);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [isBatchProcessing, setIsBatchProcessing] = useState<boolean>(false);

  // Compress Options
  const [compressQuality, setCompressQuality] = useState<number>(75);
  const [compressFormat, setCompressFormat] = useState<'image/jpeg' | 'image/webp' | 'image/png'>('image/jpeg');

  // Resize Options
  const [resizeMode, setResizeMode] = useState<'dimensions' | 'percentage'>('dimensions');
  const [targetWidth, setTargetWidth] = useState<number>(800);
  const [targetHeight, setTargetHeight] = useState<number>(600);
  const [lockAspectRatio, setLockAspectRatio] = useState<boolean>(true);
  const [resizePercent, setResizePercent] = useState<number>(50);

  // Crop Options
  const [cropPreset, setCropPreset] = useState<'free' | '1:1' | '16:9' | '4:3' | '9:16' | '3:2'>('free');
  const [cropRect, setCropRect] = useState<CropRect>({ x: 0, y: 0, width: 400, height: 400 });

  // Convert Options
  const [convertTargetFormat, setConvertTargetFormat] = useState<'image/jpeg' | 'image/png' | 'image/webp'>('image/webp');
  const [convertQuality, setConvertQuality] = useState<number>(90);

  // Rotate & Flip Options
  const [rotationAngle, setRotationAngle] = useState<number>(0);
  const [flipH, setFlipH] = useState<boolean>(false);
  const [flipV, setFlipV] = useState<boolean>(false);

  // Watermark Options
  const [watermarkText, setWatermarkText] = useState<string>('FOLIX STUDIO');
  const [watermarkOpacity, setWatermarkOpacity] = useState<number>(45);
  const [watermarkPosition, setWatermarkPosition] = useState<WatermarkPosition>('bottom-right');
  const [watermarkColor, setWatermarkColor] = useState<string>('#ffffff');
  const [watermarkFontSize, setWatermarkFontSize] = useState<number>(36);
  const [watermarkAngle, setWatermarkAngle] = useState<number>(-30);

  // Sync tool from URL
  useEffect(() => {
    const paramTool = searchParams.get('tool') as ImageToolType;
    if (paramTool && ['compress', 'resize', 'crop', 'convert', 'rotate', 'watermark'].includes(paramTool)) {
      setActiveTool(paramTool);
    }
  }, [searchParams]);

  const activeImage = images[selectedImageIndex] || null;

  // Set initial dimensions when an image is loaded or selected
  useEffect(() => {
    if (activeImage) {
      setTargetWidth(activeImage.width);
      setTargetHeight(activeImage.height);
      setCropRect({
        x: Math.round(activeImage.width * 0.1),
        y: Math.round(activeImage.height * 0.1),
        width: Math.round(activeImage.width * 0.8),
        height: Math.round(activeImage.height * 0.8),
      });
    }
  }, [activeImage?.id, activeImage?.width, activeImage?.height]);

  // Handle file uploads
  const handleFilesSelected = async (files: File[]) => {
    if (!files.length) return;

    const newItems: UploadedImageItem[] = [];
    for (const file of files) {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('Could not read ' + file.name));
        reader.onload = () => resolve(reader.result as string);
        reader.readAsDataURL(file);
      });

      const dimensions = await new Promise<{ width: number; height: number }>((resolve, reject) => {
        const img = new Image();
        img.onerror = () => reject(new Error('Could not decode ' + file.name));
        img.onload = () => resolve({ width: img.naturalWidth || img.width, height: img.naturalHeight || img.height });
        img.src = dataUrl;
      });

      newItems.push({
        id: `img_${Date.now()}_${Math.random().toString(36).substring(7)}`,
        file,
        name: file.name,
        size: file.size,
        dataUrl,
        width: dimensions.width,
        height: dimensions.height,
        status: 'idle',
      });
    }

    setImages((prev) => [...prev, ...newItems]);
    if (images.length === 0 && newItems.length > 0) {
      setSelectedImageIndex(0);
    }
  };

  // Dimension aspect ratio synchronization
  const handleWidthChange = (val: number) => {
    setTargetWidth(val);
    if (lockAspectRatio && activeImage && activeImage.width > 0) {
      const ratio = activeImage.height / activeImage.width;
      setTargetHeight(Math.round(val * ratio));
    }
  };

  const handleHeightChange = (val: number) => {
    setTargetHeight(val);
    if (lockAspectRatio && activeImage && activeImage.height > 0) {
      const ratio = activeImage.width / activeImage.height;
      setTargetWidth(Math.round(val * ratio));
    }
  };

  // Handle Crop Preset changes
  const applyCropPreset = (preset: typeof cropPreset) => {
    setCropPreset(preset);
    if (!activeImage) return;

    const imgW = activeImage.width;
    const imgH = activeImage.height;

    let targetW = Math.round(imgW * 0.8);
    let targetH = Math.round(imgH * 0.8);

    if (preset === '1:1') {
      const size = Math.min(targetW, targetH);
      targetW = size;
      targetH = size;
    } else if (preset === '16:9') {
      targetH = Math.round((targetW * 9) / 16);
      if (targetH > imgH) {
        targetH = Math.round(imgH * 0.8);
        targetW = Math.round((targetH * 16) / 9);
      }
    } else if (preset === '4:3') {
      targetH = Math.round((targetW * 3) / 4);
      if (targetH > imgH) {
        targetH = Math.round(imgH * 0.8);
        targetW = Math.round((targetH * 4) / 3);
      }
    } else if (preset === '9:16') {
      targetW = Math.round((targetH * 9) / 16);
      if (targetW > imgW) {
        targetW = Math.round(imgW * 0.8);
        targetH = Math.round((targetW * 16) / 9);
      }
    } else if (preset === '3:2') {
      targetH = Math.round((targetW * 2) / 3);
      if (targetH > imgH) {
        targetH = Math.round(imgH * 0.8);
        targetW = Math.round((targetH * 3) / 2);
      }
    }

    const startX = Math.max(0, Math.round((imgW - targetW) / 2));
    const startY = Math.max(0, Math.round((imgH - targetH) / 2));

    setCropRect({
      x: startX,
      y: startY,
      width: Math.min(targetW, imgW),
      height: Math.min(targetH, imgH),
    });
  };

  // Process a single item
  const processSingleImage = async (item: UploadedImageItem): Promise<{ blob: Blob; dataUrl: string; size: number }> => {
    switch (activeTool) {
      case 'compress': {
        const res = await compressImage(item.dataUrl, {
          quality: compressQuality / 100,
          format: compressFormat,
        });
        return { blob: res.blob, dataUrl: res.dataUrl, size: res.compressedSize };
      }
      case 'resize': {
        let w = targetWidth;
        let h = targetHeight;
        if (resizeMode === 'percentage') {
          const factor = resizePercent / 100;
          w = Math.max(1, Math.round(item.width * factor));
          h = Math.max(1, Math.round(item.height * factor));
        }
        const res = await resizeImage(item.dataUrl, {
          width: w,
          height: h,
          format: 'image/png',
        });
        return { blob: res.blob, dataUrl: res.dataUrl, size: res.blob.size };
      }
      case 'crop': {
        const res = await cropImage(item.dataUrl, cropRect, {
          format: 'image/png',
        });
        return { blob: res.blob, dataUrl: res.dataUrl, size: res.blob.size };
      }
      case 'convert': {
        const res = await convertImage(item.dataUrl, convertTargetFormat, convertQuality / 100);
        return { blob: res.blob, dataUrl: res.dataUrl, size: res.blob.size };
      }
      case 'rotate': {
        const res = await rotateAndFlipImage(item.dataUrl, {
          angle: rotationAngle,
          flipH,
          flipV,
          format: 'image/png',
        });
        return { blob: res.blob, dataUrl: res.dataUrl, size: res.blob.size };
      }
      case 'watermark': {
        const res = await watermarkImage(item.dataUrl, {
          text: watermarkText,
          fontSize: watermarkFontSize,
          color: watermarkColor,
          opacity: watermarkOpacity / 100,
          position: watermarkPosition,
          rotation: watermarkAngle,
          format: 'image/png',
        });
        return { blob: res.blob, dataUrl: res.dataUrl, size: res.blob.size };
      }
      default:
        throw new Error('Unsupported tool operation');
    }
  };

  // Execute processing for currently active image
  const handleProcessActiveImage = async () => {
    if (!activeImage) return;
    setIsProcessing(true);

    try {
      const result = await processSingleImage(activeImage);
      setImages((prev) =>
        prev.map((item, idx) =>
          idx === selectedImageIndex
            ? {
                ...item,
                processedBlob: result.blob,
                processedDataUrl: result.dataUrl,
                processedSize: result.size,
                status: 'done',
              }
            : item
        )
      );
    } catch (cause) {
      const err = cause instanceof Error ? cause : new Error(String(cause));
      console.error('Image processing failed:', err);
      setImages((prev) =>
        prev.map((item, idx) =>
          idx === selectedImageIndex
            ? {
                ...item,
                status: 'error',
                errorMessage: err?.message || 'Processing failed',
              }
            : item
        )
      );
    } finally {
      setIsProcessing(false);
    }
  };

  // Process all images in batch
  const handleBatchProcessAll = async () => {
    if (!images.length) return;
    setIsBatchProcessing(true);

    const updated = images.map(item => ({ ...item }));
    for (let i = 0; i < updated.length; i++) {
      try {
        updated[i].status = 'processing';
        setImages([...updated]);
        const res = await processSingleImage(updated[i]);
        updated[i].processedBlob = res.blob;
        updated[i].processedDataUrl = res.dataUrl;
        updated[i].processedSize = res.size;
        updated[i].status = 'done';
      } catch (cause) {
        const err = cause instanceof Error ? cause : new Error(String(cause));
        updated[i].status = 'error';
        updated[i].errorMessage = err?.message || 'Processing failed';
      }
      setImages([...updated]);
    }
    setIsBatchProcessing(false);
  };

  // Download single processed image
  const handleDownloadSingle = (item: UploadedImageItem) => {
    if (!item.processedBlob) return;
    const ext = item.processedBlob.type.split('/')[1] || 'png';
    const baseName = item.name.replace(/\.[^/.]+$/, '');
    downloadBlob(item.processedBlob, `${baseName}_${activeTool}.${ext}`);
  };

  // Download all as ZIP
  const handleDownloadAllZip = async () => {
    const processedItems = images.filter((img) => img.processedBlob);
    if (!processedItems.length) return;

    const zipFiles = processedItems.map((img) => {
      const ext = img.processedBlob?.type.split('/')[1] || 'png';
      const baseName = img.name.replace(/\.[^/.]+$/, '');
      return {
        name: `${baseName}_${activeTool}.${ext}`,
        blob: img.processedBlob!,
      };
    });

    const zipBlob = await bundleImagesToZip(zipFiles);
    downloadBlob(zipBlob, `folix_processed_images_${activeTool}.zip`);
  };

  // Remove image
  const handleRemoveImage = (id: string) => {
    setImages((prev) => prev.filter((img) => img.id !== id));
    if (selectedImageIndex >= images.length - 1) {
      setSelectedImageIndex(Math.max(0, images.length - 2));
    }
  };

  const toolsList: { id: ImageToolType; title: string; desc: string; icon: React.ElementType }[] = [
    { id: 'compress', title: 'Compress', desc: 'Reduce file size with high visual quality', icon: Minimize2 },
    { id: 'resize', title: 'Resize', desc: 'Scale dimensions or percentage with aspect lock', icon: Maximize2 },
    { id: 'crop', title: 'Crop', desc: 'Cut out exact regions with social presets', icon: CropIcon },
    { id: 'convert', title: 'Convert', desc: 'Transform format to WebP, PNG, or JPEG', icon: Repeat },
    { id: 'rotate', title: 'Rotate & Flip', desc: 'Turn 90°, mirror, or fine angle skew', icon: RotateCw },
    { id: 'watermark', title: 'Watermark', desc: 'Stamp copyright text, logo, or tile matrix', icon: Stamp },
  ];

  const handleSelectTool = (toolId: ImageToolType) => {
    setActiveTool(toolId);
    setImages((prev) => prev.map((img) => ({ ...img, processedBlob: undefined, processedDataUrl: undefined })));
    router.replace(`/image?tool=${toolId}`, { scroll: false });
  };

  const currentToolTitle = {
    compress: 'Compress Image',
    resize: 'Resize Image',
    crop: 'Crop Image',
    convert: 'Convert Image Format',
    rotate: 'Rotate & Flip Image',
    watermark: 'Watermark Image',
  }[activeTool] || 'Image Studio';

  const currentToolDesc = {
    compress: 'Reduce image file size with adjustable lossy/lossless compression while preserving visual fidelity.',
    resize: 'Scale width and height by exact pixel dimensions or scale percentage with aspect ratio lock.',
    crop: 'Crop pictures with 1:1, 16:9, 4:3, and custom aspect ratio presets.',
    convert: 'Convert images to WebP, PNG, or JPEG format in bulk with instant client-side encoding.',
    rotate: 'Rotate images 90°, mirror horizontally/vertically, or adjust rotation angles.',
    watermark: 'Apply custom copyright text, stamps, and watermarks across your pictures.',
  }[activeTool] || 'Compress, resize, crop, convert, rotate, and watermark images with 100% private in-browser canvas execution.';

  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6 text-foreground">
      {/* Tool Header */}
      <div className="pb-4 border-b border-border space-y-1">
        <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-foreground">
          {currentToolTitle}
        </h1>
        <p className="text-xs text-muted-foreground mt-0.5">
          {currentToolDesc}
        </p>
      </div>

      {/* Mode Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-border pb-3">
        {toolsList.map((t) => {
          const Icon = t.icon;
          const isActive = activeTool === t.id;
          return (
            <button
              key={t.id}
              onClick={() => handleSelectTool(t.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 transition-all cursor-pointer ${
                isActive
                  ? 'bg-primary text-primary-foreground shadow-xs font-semibold'
                  : 'bg-secondary/70 hover:bg-secondary text-muted-foreground hover:text-foreground border border-border'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.title}</span>
            </button>
          );
        })}
      </div>

      {/* 3. Upload Zone (If no images uploaded yet) */}
      {images.length === 0 && (
        <div className="space-y-4">
          <DropZone
            onFilesSelected={handleFilesSelected}
            accept="image/png,image/jpeg,image/webp,image/svg+xml,image/bmp,image/gif"
            multiple={true}
            maxFiles={30}
            title={`Drop pictures here to ${toolsList.find((t) => t.id === activeTool)?.title.toLowerCase()}`}
            subtitle="JPG, PNG, WebP, SVG, GIF supported • Zero server upload • 100% offline private"
          />
        </div>
      )}

      {/* 4. Active Studio Workspace (When images are present) */}
      {images.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left / Center: Interactive Preview & Queue Strip (8 cols) */}
          <div className="lg:col-span-8 space-y-4">
            {/* Gallery Thumbnail Strip for Multi-file */}
            <div className="flex items-center gap-2 overflow-x-auto pb-2 border-b border-border">
              {images.map((img, idx) => (
                <div
                  key={img.id}
                  onClick={() => setSelectedImageIndex(idx)}
                  className={`relative shrink-0 w-16 h-16 rounded-md border overflow-hidden cursor-pointer transition-all ${
                    idx === selectedImageIndex
                      ? 'border-primary ring-2 ring-primary/40 shadow-xs'
                      : 'border-border opacity-70 hover:opacity-100 bg-secondary/30'
                  }`}
                >
                  <img src={img.dataUrl} alt={img.name} className="w-full h-full object-cover" />
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleRemoveImage(img.id);
                    }}
                    className="absolute top-0.5 right-0.5 p-0.5 rounded-full bg-background/80 hover:bg-destructive hover:text-white text-muted-foreground shadow-2xs"
                    title="Remove"
                  >
                    <Trash2 className="w-2.5 h-2.5" />
                  </button>
                  {img.status === 'done' && (
                    <div className="absolute bottom-0.5 left-0.5 p-0.5 rounded-full bg-emerald-500 text-white shadow-2xs">
                      <CheckCircle2 className="w-2.5 h-2.5" />
                    </div>
                  )}
                </div>
              ))}

              <label className="shrink-0 w-16 h-16 rounded-md border border-dashed border-border hover:border-primary/50 bg-secondary/20 flex flex-col items-center justify-center gap-1 cursor-pointer text-muted-foreground hover:text-foreground transition-colors">
                <Plus className="w-4 h-4" />
                <span className="text-[10px] font-semibold">Add</span>
                <input
                  type="file"
                  multiple
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files) handleFilesSelected(Array.from(e.target.files));
                  }}
                />
              </label>
            </div>

            {/* Main Interactive Stage */}
            {activeImage && (
              <div className="rounded-xl border border-border bg-card p-4 sm:p-5 shadow-2xs space-y-4">
                <div className="flex items-center justify-between border-b border-border/70 pb-3">
                  <div>
                    <h2 className="font-bold text-sm text-foreground flex items-center gap-2">
                      <span className="truncate max-w-xs">{activeImage.name}</span>
                      <span className="text-xs text-muted-foreground font-normal">
                        ({activeImage.width} × {activeImage.height} px • {formatFileSize(activeImage.size)})
                      </span>
                    </h2>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={handleProcessActiveImage}
                      disabled={isProcessing}
                      className="px-3 py-1.5 rounded-md bg-primary hover:bg-primary-hover text-primary-foreground text-xs font-semibold transition-colors shadow-2xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                      <span>{isProcessing ? 'Processing...' : 'Apply & Preview'}</span>
                    </button>
                  </div>
                </div>

                {/* Live Preview Display: Side by Side if processed, else large canvas preview */}
                <div className="min-h-75 max-h-120 flex items-center justify-center p-3 rounded-lg bg-secondary/30 border border-border relative overflow-hidden">
                  {activeImage.processedDataUrl ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 w-full h-full">
                      {/* Original */}
                      <div className="flex flex-col items-center gap-2 border border-border/60 rounded-md p-2 bg-card">
                        <span className="text-xs font-semibold text-muted-foreground">Original ({formatFileSize(activeImage.size)})</span>
                        <div className="flex-1 w-full flex items-center justify-center overflow-hidden">
                          <img src={activeImage.dataUrl} alt="Original" className="max-h-64 object-contain rounded" />
                        </div>
                      </div>

                      {/* Processed Result */}
                      <div className="flex flex-col items-center gap-2 border border-primary/40 rounded-md p-2 bg-card">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-primary">Result ({formatFileSize(activeImage.processedSize || 0)})</span>
                          {activeTool === 'compress' && activeImage.processedSize && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] bg-emerald-500/10 text-emerald-600 font-bold border border-emerald-500/20">
                              -{Math.max(0, Math.round(((activeImage.size - activeImage.processedSize) / activeImage.size) * 100))}% Saved
                            </span>
                          )}
                        </div>
                        <div className="flex-1 w-full flex items-center justify-center overflow-hidden">
                          <img src={activeImage.processedDataUrl} alt="Processed" className="max-h-64 object-contain rounded" />
                        </div>
                        <button
                          onClick={() => handleDownloadSingle(activeImage)}
                          className="w-full mt-1 px-3 py-1.5 rounded bg-primary text-primary-foreground text-xs font-semibold flex items-center justify-center gap-1.5 shadow-2xs hover:bg-primary-hover cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Download Result</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center max-h-96 w-full">
                      <img
                        src={activeImage.dataUrl}
                        alt="Preview"
                        className="max-h-80 max-w-full object-contain rounded shadow-xs"
                        style={{
                          transform:
                            activeTool === 'rotate'
                              ? `rotate(${rotationAngle}deg) scaleX(${flipH ? -1 : 1}) scaleY(${flipV ? -1 : 1})`
                              : 'none',
                        }}
                      />
                      <p className="text-[11px] text-muted-foreground mt-2">
                        Previewing source. Adjust controls on right panel and click &ldquo;Apply & Preview&rdquo;.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Right: Contextual Controls Inspector (4 cols) */}
          <div className="lg:col-span-4 rounded-xl border border-border bg-card p-5 shadow-2xs space-y-5">
            <div className="flex items-center justify-between border-b border-border/70 pb-3">
              <h3 className="font-bold text-sm text-foreground capitalize">
                {activeTool} Settings
              </h3>
              <span className="text-[10px] text-muted-foreground font-semibold px-2 py-0.5 rounded bg-secondary">
                Client Canvas
              </span>
            </div>

            {/* 1. COMPRESS CONTROLS */}
            {activeTool === 'compress' && (
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="text-muted-foreground">Compression Quality</span>
                    <span className="text-foreground font-mono">{compressQuality}%</span>
                  </div>
                  <input
                    type="range"
                    min={10}
                    max={95}
                    value={compressQuality}
                    onChange={(e) => setCompressQuality(Number(e.target.value))}
                    className="w-full accent-primary cursor-pointer"
                  />
                  <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                    <span>Extreme Compression</span>
                    <span>High Fidelity</span>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { label: 'Smallest', val: 40 },
                    { label: 'Balanced', val: 75 },
                    { label: 'High Res', val: 90 },
                  ].map((p) => (
                    <button
                      key={p.label}
                      onClick={() => setCompressQuality(p.val)}
                      className={`px-2 py-1.5 rounded-md text-xs font-semibold border transition-colors shadow-2xs cursor-pointer ${
                        compressQuality === p.val
                          ? 'border-primary bg-primary/10 text-primary'
                          : 'border-border bg-card hover:bg-secondary text-foreground'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-muted-foreground block">
                    Output Format
                  </label>
                  <Dropdown
                    label="Output format"
                    value={compressFormat}
                    onValueChange={(value) => setCompressFormat(value as typeof compressFormat)}
                    className="w-full px-3 py-1.5 rounded-md border border-border bg-secondary/30 text-xs font-semibold text-foreground outline-none focus:border-primary cursor-pointer"
                    options={[
                      { value: "image/jpeg", label: "JPEG (Universal Smallest)" },
                      { value: "image/webp", label: "WebP (Modern Maximum Efficiency)" },
                      { value: "image/png", label: "PNG (Preserve Transparency)" },
                    ]}
                  />
                </div>
              </div>
            )}

            {/* 2. RESIZE CONTROLS */}
            {activeTool === 'resize' && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    onClick={() => setResizeMode('dimensions')}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold border transition-colors shadow-2xs cursor-pointer ${
                      resizeMode === 'dimensions'
                        ? 'border-primary bg-primary/10 text-primary'
                        : 'border-border bg-card hover:bg-secondary text-foreground'
                    }`}
                  >
                    By Dimensions (px)
                  </button>
                  <button
                    onClick={() => setResizeMode('percentage')}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold border transition-colors shadow-2xs cursor-pointer ${
                      resizeMode === 'percentage'
                        ? 'border-primary bg-primary/10 text-primary'
                        : 'border-border bg-card hover:bg-secondary text-foreground'
                    }`}
                  >
                    By Percentage (%)
                  </button>
                </div>

                {resizeMode === 'dimensions' ? (
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-[11px] font-semibold text-muted-foreground block">Width (px)</label>
                        <input
                          type="number"
                          value={targetWidth}
                          onChange={(e) => handleWidthChange(Number(e.target.value))}
                          className="w-full px-2.5 py-1.5 rounded-md border border-border bg-secondary/30 text-xs font-mono text-foreground outline-none"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-semibold text-muted-foreground block">Height (px)</label>
                        <input
                          type="number"
                          value={targetHeight}
                          onChange={(e) => handleHeightChange(Number(e.target.value))}
                          className="w-full px-2.5 py-1.5 rounded-md border border-border bg-secondary/30 text-xs font-mono text-foreground outline-none"
                        />
                      </div>
                    </div>

                    <label className="flex items-center gap-2 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={lockAspectRatio}
                        onChange={(e) => setLockAspectRatio(e.target.checked)}
                        className="rounded border-border accent-primary"
                      />
                      <span className="text-xs font-medium text-muted-foreground">Lock Aspect Ratio</span>
                    </label>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span className="text-muted-foreground">Scale Factor</span>
                      <span className="text-foreground font-mono">{resizePercent}%</span>
                    </div>
                    <input
                      type="range"
                      min={10}
                      max={200}
                      value={resizePercent}
                      onChange={(e) => setResizePercent(Number(e.target.value))}
                      className="w-full accent-primary cursor-pointer"
                    />
                    <div className="grid grid-cols-4 gap-1.5 pt-1">
                      {[25, 50, 75, 150].map((p) => (
                        <button
                          key={p}
                          onClick={() => setResizePercent(p)}
                          className="px-2 py-1 rounded border border-border bg-card hover:bg-secondary text-[11px] font-semibold transition-colors"
                        >
                          {p}%
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* 3. CROP CONTROLS */}
            {activeTool === 'crop' && (
              <div className="space-y-4">
                <label className="text-xs font-semibold text-muted-foreground block">
                  Aspect Ratio Presets
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { id: 'free', label: 'Freeform' },
                    { id: '1:1', label: '1:1 Square' },
                    { id: '16:9', label: '16:9 Banner' },
                    { id: '4:3', label: '4:3 Standard' },
                    { id: '9:16', label: '9:16 Reel' },
                    { id: '3:2', label: '3:2 Photo' },
                  ].map((p) => (
                    <button
                      key={p.id}
                      onClick={() => applyCropPreset(p.id as any)}
                      className={`px-2 py-1.5 rounded-md text-xs font-semibold border transition-colors shadow-2xs cursor-pointer ${
                        cropPreset === p.id
                          ? 'border-primary bg-primary/10 text-primary'
                          : 'border-border bg-card hover:bg-secondary text-foreground'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>

                <div className="p-3 rounded-lg border border-border bg-secondary/30 space-y-2">
                  <span className="text-[11px] font-semibold text-muted-foreground block">Crop Bounds:</span>
                  <div className="grid grid-cols-2 gap-2 text-[11px] font-mono text-foreground">
                    <div>W: {cropRect.width} px</div>
                    <div>H: {cropRect.height} px</div>
                    <div>X: {cropRect.x} px</div>
                    <div>Y: {cropRect.y} px</div>
                  </div>
                </div>
              </div>
            )}

            {/* 4. CONVERT CONTROLS */}
            {activeTool === 'convert' && (
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-muted-foreground block">
                    Target Format
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {[
                      { id: 'image/webp', label: 'WebP', ext: 'Fastest' },
                      { id: 'image/png', label: 'PNG', ext: 'Lossless' },
                      { id: 'image/jpeg', label: 'JPEG', ext: 'Standard' },
                    ].map((f) => (
                      <button
                        key={f.id}
                        onClick={() => setConvertTargetFormat(f.id as any)}
                        className={`p-2 rounded-md border text-center transition-colors shadow-2xs cursor-pointer flex flex-col items-center gap-0.5 ${
                          convertTargetFormat === f.id
                            ? 'border-primary bg-primary/10 text-primary font-bold'
                            : 'border-border bg-card hover:bg-secondary text-foreground'
                        }`}
                      >
                        <span className="text-xs">{f.label}</span>
                        <span className="text-[9px] text-muted-foreground">{f.ext}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="text-muted-foreground">Output Quality</span>
                    <span className="text-foreground font-mono">{convertQuality}%</span>
                  </div>
                  <input
                    type="range"
                    min={20}
                    max={100}
                    value={convertQuality}
                    onChange={(e) => setConvertQuality(Number(e.target.value))}
                    className="w-full accent-primary cursor-pointer"
                  />
                </div>
              </div>
            )}

            {/* 5. ROTATE & FLIP CONTROLS */}
            {activeTool === 'rotate' && (
              <div className="space-y-4">
                <label className="text-xs font-semibold text-muted-foreground block">
                  Rotation & Mirror
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => setRotationAngle((prev) => (prev + 90) % 360)}
                    className="p-2.5 rounded-lg border border-border bg-card hover:bg-secondary text-foreground text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors shadow-2xs cursor-pointer"
                  >
                    <RotateCw className="w-4 h-4 text-primary" />
                    <span>Rotate +90°</span>
                  </button>
                  <button
                    onClick={() => setRotationAngle((prev) => (prev - 90 + 360) % 360)}
                    className="p-2.5 rounded-lg border border-border bg-card hover:bg-secondary text-foreground text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors shadow-2xs cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4 text-primary" />
                    <span>Rotate -90°</span>
                  </button>
                  <button
                    onClick={() => setFlipH(!flipH)}
                    className={`p-2.5 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors shadow-2xs cursor-pointer ${
                      flipH ? 'border-primary bg-primary/10 text-primary' : 'border-border bg-card hover:bg-secondary text-foreground'
                    }`}
                  >
                    <FlipHorizontal className="w-4 h-4" />
                    <span>Flip Horizontal</span>
                  </button>
                  <button
                    onClick={() => setFlipV(!flipV)}
                    className={`p-2.5 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors shadow-2xs cursor-pointer ${
                      flipV ? 'border-primary bg-primary/10 text-primary' : 'border-border bg-card hover:bg-secondary text-foreground'
                    }`}
                  >
                    <FlipVertical className="w-4 h-4" />
                    <span>Flip Vertical</span>
                  </button>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="text-muted-foreground">Fine Angle Rotation</span>
                    <span className="text-foreground font-mono">{rotationAngle}°</span>
                  </div>
                  <input
                    type="range"
                    min={-180}
                    max={180}
                    value={rotationAngle > 180 ? rotationAngle - 360 : rotationAngle}
                    onChange={(e) => setRotationAngle((Number(e.target.value) + 360) % 360)}
                    className="w-full accent-primary cursor-pointer"
                  />
                </div>
              </div>
            )}

            {/* 6. WATERMARK CONTROLS */}
            {activeTool === 'watermark' && (
              <div className="space-y-4">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-muted-foreground block">Watermark Text</label>
                  <input
                    type="text"
                    value={watermarkText}
                    onChange={(e) => setWatermarkText(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-md border border-border bg-secondary/30 text-xs font-semibold text-foreground outline-none focus:border-primary"
                    placeholder="CONFIDENTIAL, COPYRIGHT..."
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="text-muted-foreground">Opacity</span>
                    <span className="text-foreground font-mono">{watermarkOpacity}%</span>
                  </div>
                  <input
                    type="range"
                    min={10}
                    max={100}
                    value={watermarkOpacity}
                    onChange={(e) => setWatermarkOpacity(Number(e.target.value))}
                    className="w-full accent-primary cursor-pointer"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-muted-foreground block">Position</label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {[
                      { id: 'center', label: 'Center' },
                      { id: 'tile', label: 'Tile Repeat' },
                      { id: 'bottom-right', label: 'Bottom Right' },
                      { id: 'bottom-left', label: 'Bottom Left' },
                      { id: 'top-right', label: 'Top Right' },
                      { id: 'top-left', label: 'Top Left' },
                    ].map((pos) => (
                      <button
                        key={pos.id}
                        onClick={() => setWatermarkPosition(pos.id as any)}
                        className={`px-2 py-1.5 rounded-md text-[11px] font-semibold border transition-colors shadow-2xs cursor-pointer ${
                          watermarkPosition === pos.id
                            ? 'border-primary bg-primary/10 text-primary'
                            : 'border-border bg-card hover:bg-secondary text-foreground'
                        }`}
                      >
                        {pos.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Global Action Trigger */}
            <div className="pt-3 border-t border-border/70 space-y-2">
              <button
                onClick={handleProcessActiveImage}
                disabled={isProcessing}
                className="w-full py-2.5 rounded-lg bg-primary hover:bg-primary-hover text-primary-foreground text-xs font-bold transition-colors shadow-2xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <SlidersHorizontal className="w-4 h-4" />
                <span>{isProcessing ? 'Processing Image...' : 'Apply Operation'}</span>
              </button>

              {images.length > 1 && (
                <div className="space-y-2 pt-2">
                  <button
                    onClick={handleBatchProcessAll}
                    disabled={isBatchProcessing}
                    className="w-full py-2 rounded-lg border border-border bg-secondary/50 hover:bg-secondary text-foreground text-xs font-semibold transition-colors shadow-2xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <FolderArchive className="w-3.5 h-3.5 text-primary" />
                    <span>
                      {isBatchProcessing
                        ? 'Batch Processing All...'
                        : `Process All ${images.length} Images`}
                    </span>
                  </button>

                  {images.some((img) => img.processedBlob) && (
                    <button
                      onClick={handleDownloadAllZip}
                      className="w-full py-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs font-bold transition-colors shadow-2xs flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download All as ZIP Archive</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ImageStudioPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm text-muted-foreground">Loading Folix Image Studio...</div>}>
      <ImageStudioContent />
    </Suspense>
  );
}
