'use client';

import { confirmAction } from '@/components/common/AppDialog';
import { readPreferences } from '@/lib/preferences';
import { consumeFile } from '@/lib/route-file';
import React, { useEffect, useState, useRef } from 'react';
import { UploadCloud, File, AlertCircle, FilePlus, FileText } from 'lucide-react';
import { formatFileSize } from '@/lib/utils';
import { createBlankPdf } from '@/lib/pdf/core';
import { cn } from '@/lib/utils';

interface DropZoneProps {
  onFilesSelected: (files: File[]) => void;
  accept?: string;
  multiple?: boolean;
  maxFiles?: number;
  title?: string;
  subtitle?: string;
  allowSample?: boolean;
  compact?: boolean;
  buttonText?: string;
  className?: string;
}

export function DropZone({
  onFilesSelected,
  accept = 'application/pdf',
  multiple = false,
  maxFiles = 20,
  title = 'Choose a PDF file or drag and drop here',
  subtitle = '100% private. Files never leave your browser.',
  allowSample = false,
  compact = false,
  buttonText,
  className,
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
      const files = Array.from(e.target.files);
      e.target.value = '';
      void validateAndEmit(files);
    }
  };

  const validateAndEmit = async (files: File[]) => {
    if (files.length === 0) return;

    if (!multiple && files.length > 1) {
      setError('Please select a single file.');
      return;
    }

    if (files.length > maxFiles) {
      setError(`Maximum ${maxFiles} files allowed.`);
      return;
    }

    const { maxMemoryMb } = readPreferences();
    if (files.reduce((sum, file) => sum + file.size, 0) > maxMemoryMb * 1024 * 1024 &&
        !(await confirmAction('This upload exceeds your large file threshold. Continue?', 'Continue'))) return;
    const patterns = accept.toLowerCase().split(',').map(p => p.trim());
    for (const file of files) {
      const name = file.name.toLowerCase();
      const type = file.type.toLowerCase();
      if (!file.size || !patterns.some(pattern => pattern.startsWith('.') ? name.endsWith(pattern)
        : pattern.endsWith('/*') ? type.startsWith(pattern.slice(0, -1))
        : type === pattern || (pattern === 'application/pdf' && name.endsWith('.pdf')))) {
        setError(file.size ? 'Choose a supported file (' + accept + ').' : 'The selected file is empty.');
        return;
      }
    }
    try {
      await onFilesSelected(files);
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Could not open this file.');
    }
  };

  useEffect(() => {
    const file = consumeFile();
    if (file) void validateAndEmit([file]);
  });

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
        data-drop-zone
        role="button"
        tabIndex={0}
        aria-label={title}
        onKeyDown={e => {
          if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            fileInputRef.current?.click();
          }
        }}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        className={cn(
          'relative group cursor-pointer rounded-lg border border-dashed transition-all text-center',
          compact ? 'p-5 sm:p-6' : 'p-6 sm:p-8',
          isDragging
            ? 'border-primary bg-accent/40 shadow-xs'
            : 'border-border hover:border-primary/60 hover:bg-secondary/40 bg-card',
          className
        )}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept={accept}
          multiple={multiple}
          onChange={handleFileChange}
          className="hidden"
        />

        <div className="flex flex-col items-center justify-center space-y-2.5">
          <div
            className={`w-10 h-10 rounded-md flex items-center justify-center transition-transform ${
              isDragging
                ? 'bg-primary text-white'
                : 'bg-secondary text-primary'
            }`}
          >
            <UploadCloud className="w-5 h-5 stroke-[1.8]" />
          </div>

          <div className="space-y-0.5">
            <h3 className="text-xs sm:text-sm font-medium text-foreground">
              {title}
            </h3>
            <p className="text-[11px] text-muted-foreground">{subtitle}</p>
          </div>

          <div className="pt-1 flex flex-wrap items-center justify-center gap-2">
            <span className="inline-flex items-center px-3.5 py-1.5 rounded-md bg-primary hover:bg-primary-hover text-white text-xs font-medium shadow-xs transition-colors">
              <FilePlus className="w-3.5 h-3.5 mr-1.5" />
              {buttonText || (multiple ? 'Choose Files' : 'Choose PDF')}
            </span>

            {allowSample && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleLoadSample();
                }}
                className="inline-flex items-center px-3 py-1.5 rounded-md bg-secondary hover:bg-secondary/80 text-foreground text-xs font-medium border border-border transition-colors"
              >
                <FileText className="w-3.5 h-3.5 mr-1.5 text-muted-foreground" />
                Sample Contract
              </button>
            )}
          </div>
        </div>
      </div>

      {error && (
        <div role="alert" className="mt-2.5 p-2.5 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
}
