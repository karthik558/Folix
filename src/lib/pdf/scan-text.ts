import type { DetectedTextItem } from '@/types/pdf';
import type { OcrWord } from './ocr';
import { textSections } from './text-sections';

type Box = Pick<DetectedTextItem, 'x' | 'y' | 'width' | 'height'>;

export function intersectsText(a: Box, b: Box) {
  const dx = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const dy = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  return dx > .25 * Math.min(a.width, b.width) && dy > .4 * Math.min(a.height, b.height);
}

// Keep recognized regions only for the open document. Native faces are
// reacquired from PDF.js on mount, never copied from another document.
export const scanCache = new WeakMap<Uint8Array, Map<number, Record<number, DetectedTextItem[]>>>();

export function hasRemainingInk(ctx: CanvasRenderingContext2D) {
  // Check bounded strips so large pages don't need a second full RGBA buffer.
  const { width, height } = ctx.canvas;
  for (let y = 0; y < height; y += 128) {
    const pixels = ctx.getImageData(0, y, width, Math.min(128, height - y)).data;
    for (let i = 0; i < pixels.length; i += 4) {
      if (pixels[i] < 245 || pixels[i + 1] < 245 || pixels[i + 2] < 245) return true;
    }
  }
  return false;
}

function sampleCanvas(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas.getContext('2d', { willReadFrequently: true })!;
}

// Compare a representative word against local faces at the same ink bounds.
// A bitmap contains no font metadata, so this is an estimate, not a font ID.
function matchWord(canvas: HTMLCanvasElement, word: OcrWord, ctx: CanvasRenderingContext2D) {
  const { x0, x1, y0, y1 } = word.bbox;
  const w = x1 - x0, h = y1 - y0;
  const width = Math.min(192, Math.max(12, Math.round(w / h * 28)));
  ctx.drawImage(canvas, x0, y0, w, h, 0, 0, width, 28);
  const pixels = ctx.getImageData(0, 0, width, 28).data;
  const gray = new Float32Array(width * 28);
  let lo = 255, hi = 0;
  for (let i = 0; i < gray.length; i++) {
    gray[i] = (pixels[i * 4] + pixels[i * 4 + 1] + pixels[i * 4 + 2]) / 3;
    lo = Math.min(lo, gray[i]);
    hi = Math.max(hi, gray[i]);
  }
  const background = backgroundIntensity(canvas, x0, y0);
  for (let i = 0; i < gray.length; i++) {
    const value = (gray[i] - lo) / Math.max(1, hi - lo);
    gray[i] = background > (lo + hi) / 2 ? 1 - value : value;
  }

  let best = { score: Infinity, fontFamily: 'Arial', fontWeight: 'normal', fontStyle: 'normal' };
  for (const fontFamily of ['Arial', 'Times New Roman', 'Courier New', 'Georgia', 'Verdana']) {
    for (const fontWeight of ['normal', 'bold']) {
      for (const fontStyle of ['normal', 'italic']) {
        ctx.font = `${fontStyle} ${fontWeight} 100px "${fontFamily}"`;
        const metrics = ctx.measureText(word.text);
        const inkW = metrics.actualBoundingBoxLeft + metrics.actualBoundingBoxRight;
        const inkH = metrics.actualBoundingBoxAscent + metrics.actualBoundingBoxDescent;
        if (!inkW || !inkH) continue;
        ctx.clearRect(0, 0, width, 28);
        ctx.save();
        ctx.scale(width / inkW, 28 / inkH);
        ctx.fillText(word.text, metrics.actualBoundingBoxLeft, metrics.actualBoundingBoxAscent);
        ctx.restore();
        const candidate = ctx.getImageData(0, 0, width, 28).data;
        let error = 0;
        for (let i = 0; i < gray.length; i++) error += (gray[i] - candidate[i * 4 + 3] / 255) ** 2;
        const score = error / gray.length + .18 * Math.abs(Math.log(inkW * h / (inkH * w)));
        if (score < best.score) best = { score, fontFamily, fontWeight, fontStyle };
      }
    }
  }
  return best;
}

function backgroundIntensity(canvas: HTMLCanvasElement, x: number, y: number) {
  const pixel = canvas.getContext('2d')!.getImageData(Math.max(0, x - 2), Math.max(0, y - 2), 1, 1).data;
  return (pixel[0] + pixel[1] + pixel[2]) / 3;
}

export function scanSections(canvas: HTMLCanvasElement, page: number, size: { width: number; height: number },
  lines: OcrWord[][], native: DetectedTextItem[]) {
  const sx = size.width / canvas.width, sy = size.height / canvas.height;
  const existing = native.flatMap(section => section.lines ?? [section]);
  const ctx = sampleCanvas(192, 28);
  const rows: DetectedTextItem[] = [];
  for (const line of lines) {
    const groups: OcrWord[][] = [];
    let group: OcrWord[] = [];
    for (const word of line) {
      const { x0, x1, y0, y1 } = word.bbox;
      if (!word.text.trim() || x1 <= x0 || y1 <= y0) continue;
      const bounds = { x: x0 * sx, y: y0 * sy, width: (x1 - x0) * sx, height: (y1 - y0) * sy };
      if (existing.some(box => intersectsText(bounds, box))) {
        group = [];
        continue;
      }
      const prev = group.at(-1)?.bbox;
      if (!prev || x0 - prev.x1 > 1.6 * Math.max(y1 - y0, prev.y1 - prev.y0)) {
        group = [];
        groups.push(group);
      }
      group.push(word);
    }
    for (const words of groups) {
      const sample = words.reduce((a, b) => a.text.length >= b.text.length ? a : b);
      const { fontFamily, fontWeight, fontStyle } = matchWord(canvas, sample, ctx);
      const text = words.map(w => w.text.trim()).join(' ');
      const left = words[0].bbox.x0 * sx, right = words.at(-1)!.bbox.x1 * sx;
      const top = Math.min(...words.map(w => w.bbox.y0)) * sy;
      const bottom = Math.max(...words.map(w => w.bbox.y1)) * sy;
      ctx.font = `${fontStyle} ${fontWeight} 100px "${fontFamily}"`;
      const m = ctx.measureText(text);
      const inkHeight = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
      const inkWidth = m.actualBoundingBoxLeft + m.actualBoundingBoxRight;
      if (inkHeight <= 0 || inkWidth <= 0 || right <= left) continue;
      const scale = Math.min((bottom - top) / inkHeight, (right - left) / inkWidth);
      const x = left + Math.min(0, m.actualBoundingBoxLeft * scale);
      rows.push({
        id: `ocr_${page}_${Math.round(left * 10)}_${Math.round(top * 10)}`, text,
        x, y: top, width: right - x, height: bottom - top,
        fontSize: scale * 100, baseline: m.actualBoundingBoxAscent * scale,
        fontFamily, fontStyle, fontWeight,
      });
    }
  }
  return textSections(rows);
}
