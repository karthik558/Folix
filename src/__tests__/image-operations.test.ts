import { describe, it, expect, vi, beforeEach } from 'vitest';
import JSZip from 'jszip';
import { bundleImagesToZip } from '../lib/image/operations';
import { applyAnnotationsToPdf } from '../lib/pdf/annotations';
import { createBlankPdf, getPdfMetadata } from '../lib/pdf/core';
import { Annotation } from '../types/pdf';

describe('Folix Image Studio & PDF Image Tools', () => {
  it('1. Bundles multiple processed images into a ZIP archive', async () => {
    const dummyBlob1 = new Blob(['image-content-1'], { type: 'image/png' });
    const dummyBlob2 = new Blob(['image-content-2'], { type: 'image/jpeg' });

    const zipBlob = await bundleImagesToZip([
      { name: 'photo1_compressed.png', blob: dummyBlob1 },
      { name: 'photo2_compressed.jpg', blob: dummyBlob2 },
    ]);

    expect(zipBlob).toBeInstanceOf(Blob);
    expect(zipBlob.size).toBeGreaterThan(0);

    const zipArrayBuffer = await zipBlob.arrayBuffer();
    const zip = await JSZip.loadAsync(zipArrayBuffer);

    expect(zip.file('photo1_compressed.png')).toBeDefined();
    expect(zip.file('photo2_compressed.jpg')).toBeDefined();

    const text1 = await zip.file('photo1_compressed.png')?.async('text');
    expect(text1).toBe('image-content-1');
  });

  it('2. Embeds image annotation with opacity and rotation into PDF without errors', async () => {
    // 1x1 transparent PNG data URL
    const transparentPng =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

    const pdfBytes = await createBlankPdf({ pageCount: 1, title: 'Image Test' });

    const annotations: Annotation[] = [
      {
        id: 'ann_img_1',
        pageIndex: 0,
        type: 'image',
        x: 50,
        y: 50,
        width: 100,
        height: 100,
        opacity: 0.75,
        rotation: 45,
        imageDataUrl: transparentPng,
      },
    ];

    const resultPdfBytes = await applyAnnotationsToPdf(pdfBytes, annotations);
    expect(resultPdfBytes).toBeInstanceOf(Uint8Array);
    expect(resultPdfBytes.byteLength).toBeGreaterThan(pdfBytes.byteLength);

    const meta = await getPdfMetadata(resultPdfBytes);
    expect(meta.pageCount).toBe(1);
  });

  it('3. Embeds image annotation with flip and filters without breaking PDF export', async () => {
    const transparentPng =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

    const pdfBytes = await createBlankPdf({ pageCount: 1, title: 'Image Filters Test' });

    const annotations: Annotation[] = [
      {
        id: 'ann_img_2',
        pageIndex: 0,
        type: 'image',
        x: 80,
        y: 120,
        width: 150,
        height: 90,
        opacity: 0.9,
        rotation: 90,
        flipX: true,
        flipY: false,
        filter: 'grayscale',
        imageDataUrl: transparentPng,
      },
    ];

    const resultPdfBytes = await applyAnnotationsToPdf(pdfBytes, annotations);
    expect(resultPdfBytes).toBeInstanceOf(Uint8Array);
    expect(resultPdfBytes.byteLength).toBeGreaterThan(500);
  });
});
