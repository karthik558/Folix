import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  // Keep object URL alive for 60 seconds to ensure browsers finish file saving
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

export function downloadUint8Array(data: Uint8Array, filename: string, mimeType?: string): void {
  let detectedMime = mimeType;
  if (!detectedMime) {
    const lower = filename.toLowerCase();
    if (lower.endsWith('.pdf')) detectedMime = 'application/pdf';
    else if (lower.endsWith('.docx')) detectedMime = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    else if (lower.endsWith('.pptx')) detectedMime = 'application/vnd.openxmlformats-officedocument.presentationml.presentation';
    else if (lower.endsWith('.xlsx')) detectedMime = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    else if (lower.endsWith('.png')) detectedMime = 'image/png';
    else if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) detectedMime = 'image/jpeg';
    else if (lower.endsWith('.txt')) detectedMime = 'text/plain';
    else if (lower.endsWith('.zip')) detectedMime = 'application/zip';
    else detectedMime = 'application/pdf';
  }

  // Ensure byte buffer is cleanly isolated without extra bytes
  const bufferSlice =
    data.byteOffset === 0 && data.byteLength === data.buffer.byteLength
      ? data.buffer
      : data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength);

  const blob = new Blob([bufferSlice as unknown as BlobPart], { type: detectedMime });
  downloadBlob(blob, filename);
}

export async function fileToUint8Array(file: File): Promise<Uint8Array> {
  const buffer = await file.arrayBuffer();
  return new Uint8Array(buffer);
}

export function uint8ArrayToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 8192;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode.apply(null, Array.from(chunk));
  }
  return btoa(binary);
}

export function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}
