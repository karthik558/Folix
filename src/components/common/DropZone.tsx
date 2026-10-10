'use client';

import React, { useState, useRef } from 'react';
import { UploadCloud, File, AlertCircle, FilePlus, FileText } from 'lucide-react';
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
  compact?: boolean;
}

export function DropZone({
  onFilesSelected,
  accept = 'application/pdf',
  multiple = false,
  maxFiles = 20,
  title = 'Choose a PDF file or drag and drop here',
  subtitle = '100% private. Files never leave your browser.',
  allowSample = true,
  compact = false,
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
        title: 'Project Contract Agreement',
      });
      const sampleBlob = new Blob([sampleBytes as unknown as BlobPart], { type: 'application/pdf' });
      const FileConstructor = typeof window !== 'undefined' ? window.File : (globalThis as any).File;
      const sampleFile = new FileConstructor([sampleBlob], 'Project_Contract.pdf', {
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
        className={`relative group cursor-pointer rounded-xl border border-dashed transition-all ${
          compact ? 'p-5 sm:p-6' : 'p-6 sm:p-8'
        } text-center ${
          isDragging
            ? 'border-[#7C6CFF] bg-[#7C6CFF]/10 shadow-sm'
            : 'border-border hover:border-[#7C6CFF]/60 hover:bg-muted/40 bg-card'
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

        <div className="flex flex-col items-center justify-center space-y-3">
          <div
            className={`w-12 h-12 rounded-lg flex items-center justify-center transition-transform ${
              isDragging
                ? 'bg-[#7C6CFF] text-white'
                : 'bg-[#7C6CFF]/10 text-[#7C6CFF] dark:text-[#8D7EFF]'
            }`}
          >
            <UploadCloud className="w-6 h-6 stroke-[2]" />
          </div>

          <div className="space-y-0.5">
            <h3 className="text-sm sm:text-base font-semibold text-foreground">
              {title}
            </h3>
            <p className="text-xs text-muted-foreground">{subtitle}</p>
          </div>

          <div className="pt-1 flex flex-wrap items-center justify-center gap-2">
            <span className="inline-flex items-center px-3.5 py-1.5 rounded-lg bg-[#7C6CFF] hover:bg-[#6957F5] text-white text-xs font-semibold shadow-sm transition-colors">
              <FilePlus className="w-3.5 h-3.5 mr-1.5" />
              Open PDF
            </span>

            {allowSample && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleLoadSample();
                }}
                className="inline-flex items-center px-3 py-1.5 rounded-lg bg-secondary hover:bg-secondary/80 text-foreground text-xs font-medium border border-border transition-colors"
              >
                <FileText className="w-3.5 h-3.5 mr-1.5 text-muted-foreground" />
                Sample Contract
              </button>
            )}
          </div>
        </div>
      </div>

      {error && (
        <div className="mt-2.5 p-2.5 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
}
