'use client';

import React, { useState, useRef } from 'react';
import { UploadCloud, File, AlertCircle, FilePlus, Sparkles } from 'lucide-react';
import { formatFileSize } from '@/lib/utils';
import { createBlankPdf } from '@/lib/pdf/core';

interface DropZoneProps {
  onFilesSelected: (files: File[]) => void;
  accept?: string;
  multiple?: boolean;
  maxFiles?: number;
  title?: string;
  subtitle?: string;
  allowSample?: boolean;
}

export function DropZone({
  onFilesSelected,
  accept = 'application/pdf',
  multiple = false,
  maxFiles = 20,
  title = 'Choose a PDF file or drag and drop here',
  subtitle = '100% private. Files never leave your browser.',
  allowSample = true,
}: DropZoneProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    setError(null);

    const droppedFiles = Array.from(e.dataTransfer.files);
    validateAndEmit(droppedFiles);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      setError(null);
      validateAndEmit(Array.from(e.target.files));
    }
  };

  const validateAndEmit = (files: File[]) => {
    if (files.length === 0) return;

    if (!multiple && files.length > 1) {
      setError('Please select a single file.');
      return;
    }

    if (files.length > maxFiles) {
      setError(`Maximum ${maxFiles} files allowed.`);
      return;
    }

    onFilesSelected(files);
  };

  const handleLoadSample = async () => {
    try {
      const sampleBytes = await createBlankPdf({
        pageCount: 3,
        title: 'OpenPDF Studio Sample Document',
      });
      const sampleBlob = new Blob([sampleBytes as unknown as BlobPart], { type: 'application/pdf' });
      const FileConstructor = typeof window !== 'undefined' ? window.File : (globalThis as any).File;
      const sampleFile = new FileConstructor([sampleBlob], 'sample_document.pdf', {
        type: 'application/pdf',
      });
      onFilesSelected([sampleFile as File]);
    } catch (err) {
      setError('Could not generate sample document');
    }
  };

  return (
    <div className="w-full">
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        className={`relative group cursor-pointer rounded-2xl border-2 border-dashed p-8 sm:p-12 text-center transition-all duration-200 ${
          isDragging
            ? 'border-blue-500 bg-blue-500/10 scale-[1.01] shadow-xl shadow-blue-500/10'
            : 'border-border hover:border-blue-500/50 hover:bg-secondary/40 bg-card/60'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept={accept}
          multiple={multiple}
          onChange={handleFileChange}
          className="hidden"
        />

        <div className="flex flex-col items-center justify-center space-y-4">
          <div
            className={`w-16 h-16 rounded-2xl flex items-center justify-center transition-transform duration-200 group-hover:scale-110 ${
              isDragging
                ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/30'
                : 'bg-blue-500/10 text-blue-600 dark:text-blue-400'
            }`}
          >
            <UploadCloud className="w-8 h-8" />
          </div>

          <div className="space-y-1">
            <h3 className="text-base sm:text-lg font-semibold text-foreground">
              {title}
            </h3>
            <p className="text-xs sm:text-sm text-muted-foreground">{subtitle}</p>
          </div>

          <div className="pt-2 flex flex-wrap items-center justify-center gap-2">
            <span className="inline-flex items-center px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-medium shadow-sm transition-colors">
              <FilePlus className="w-4 h-4 mr-1.5" />
              Select {multiple ? 'Files' : 'File'}
            </span>

            {allowSample && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleLoadSample();
                }}
                className="inline-flex items-center px-3 py-2 rounded-xl bg-secondary hover:bg-secondary/80 text-foreground text-xs sm:text-sm font-medium border border-border transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5 mr-1.5 text-blue-500" />
                Try Sample Document
              </button>
            )}
          </div>
        </div>
      </div>

      {error && (
        <div className="mt-3 p-3 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
}
