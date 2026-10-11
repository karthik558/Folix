'use client';

import React, { useState, use } from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  Layers,
  Split,
  RotateCw,
  Trash2,
  FileOutput,
  Minimize2,
  Stamp,
  Hash,
  Lock,
  EyeOff,
  ShieldCheck,
  SearchCode,
  Download,
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { DropZone } from '@/components/common/DropZone';
import { TOOLS } from '@/lib/toolsData';
import { mergePdfs, splitPdf, rotatePages, deletePages, extractPages, parsePageRangeString } from '@/lib/pdf/organize';
import { compressPdf } from '@/lib/pdf/compress';
import { addWatermark, addPageNumbers } from '@/lib/pdf/annotations';
import { inspectPdf } from '@/lib/pdf/inspect';
import { sanitizePdfMetadata } from '@/lib/pdf/core';
import { applyTrueRedactions } from '@/lib/pdf/redact';
import { protectPdf } from '@/lib/pdf/protect';
import { fileToUint8Array, downloadUint8Array, downloadBlob, formatFileSize } from '@/lib/utils';
import JSZip from 'jszip';

interface ToolPageProps {
  params: Promise<{ tool: string }>;
}

export default function StandaloneToolPage({ params }: ToolPageProps) {
  const resolvedParams = use(params);
  const toolId = resolvedParams.tool;
  const toolDef = TOOLS.find((t) => t.id === toolId);

  // States
  const [files, setFiles] = useState<File[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [resultMsg, setResultMsg] = useState<string | null>(null);

  // Specific Tool Settings
  const [outputFileName, setOutputFileName] = useState('');
  const [splitRange, setSplitRange] = useState('1-2, 3');
  const [rotationAngle, setRotationAngle] = useState(90);
  const [deletePagesInput, setDeletePagesInput] = useState('1');
  const [compressPreset, setCompressPreset] = useState<'light' | 'balanced' | 'extreme'>('balanced');
  const [watermarkText, setWatermarkText] = useState('CONFIDENTIAL');
  const [watermarkOpacity, setWatermarkOpacity] = useState(0.25);
  const [pageNumberPos, setPageNumberPos] = useState<'bottom-center' | 'bottom-right' | 'top-center'>('bottom-center');
  const [inspectionReport, setInspectionReport] = useState<any | null>(null);
  const [passwordInput, setPasswordInput] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [lockPermissions, setLockPermissions] = useState(true);

  if (!toolDef) {
    notFound();
  }

  const handleFilesSelected = (newFiles: File[]) => {
    setFiles(newFiles);
    setOutputFileName(newFiles[0]?.name || '');
    setResultMsg(null);
    setInspectionReport(null);
  };

  const executeAction = async () => {
    if (files.length === 0) return;
    setIsProcessing(true);
    setResultMsg(null);

    const finalName = outputFileName.trim() || files[0].name;

    try {
      if (toolId === 'merge-pdf') {
        const buffers = await Promise.all(files.map(fileToUint8Array));
        const merged = await mergePdfs(buffers);
        downloadUint8Array(merged, outputFileName.trim() || 'merged_document.pdf');
        setResultMsg(`Successfully merged ${files.length} documents!`);
      } else if (toolId === 'split-pdf') {
        const bytes = await fileToUint8Array(files[0]);
        const splits = await splitPdf(bytes, splitRange);
        if (splits.length === 1) {
          downloadUint8Array(splits[0].bytes, finalName);
        } else {
          const zip = new JSZip();
          splits.forEach((s) => zip.file(s.filename, s.bytes));
          const zipBlob = await zip.generateAsync({ type: 'blob' });
          downloadBlob(zipBlob, finalName.replace(/\.pdf$/i, '') + '.zip');
        }
        setResultMsg(`Split into ${splits.length} files successfully!`);
      } else if (toolId === 'rotate-pdf') {
        const bytes = await fileToUint8Array(files[0]);
        // Rotate all pages by selected angle
        const rotated = await rotatePages(bytes, { 0: rotationAngle });
        downloadUint8Array(rotated, finalName);
        setResultMsg(`Document pages rotated by ${rotationAngle}°!`);
      } else if (toolId === 'delete-pages') {
        const bytes = await fileToUint8Array(files[0]);
        const indices = parsePageRangeString(deletePagesInput, 100);
        const updated = await deletePages(bytes, indices);
        downloadUint8Array(updated, finalName);
        setResultMsg(`Removed specified pages!`);
      } else if (toolId === 'compress-pdf') {
        const bytes = await fileToUint8Array(files[0]);
        const res = await compressPdf(bytes, compressPreset);
        downloadUint8Array(res.outputBytes, finalName);
        setResultMsg(
          res.isReduced
            ? `Compressed from ${formatFileSize(res.originalSize)} to ${formatFileSize(res.compressedSize)} (-${res.reductionPercentage}%)!`
            : `File is already fully optimized! Downloaded high-fidelity PDF.`
        );
      } else if (toolId === 'watermark-pdf') {
        const bytes = await fileToUint8Array(files[0]);
        const watermarked = await addWatermark(bytes, {
          text: watermarkText,
          opacity: watermarkOpacity,
        });
        downloadUint8Array(watermarked, finalName);
        setResultMsg(`Watermark applied successfully!`);
      } else if (toolId === 'page-numbers') {
        const bytes = await fileToUint8Array(files[0]);
        const numbered = await addPageNumbers(bytes, { position: pageNumberPos });
        downloadUint8Array(numbered, finalName);
        setResultMsg(`Page numbers inserted!`);
      } else if (toolId === 'inspect-pdf') {
        const bytes = await fileToUint8Array(files[0]);
        const report = await inspectPdf(bytes);
        setInspectionReport(report);
        setResultMsg('Inspection completed!');
      } else if (toolId === 'sanitize-pdf') {
        const bytes = await fileToUint8Array(files[0]);
        const sanitized = await sanitizePdfMetadata(bytes);
        downloadUint8Array(sanitized, finalName);
        setResultMsg('Document metadata stripped and sanitized!');
      } else if (toolId === 'redact-pdf') {
        const bytes = await fileToUint8Array(files[0]);
        // Standalone true redaction
        const redacted = await applyTrueRedactions(bytes, [
          { id: 'r1', pageIndex: 0, x: 50, y: 50, width: 250, height: 40 },
        ]);
        downloadUint8Array(redacted.outputBytes, finalName);
        setResultMsg('Permanent redaction applied with underlying text stream purging!');
      } else if (toolId === 'protect-pdf') {
        if (!passwordInput || passwordInput.trim() === '') {
          alert('Please enter a password to protect the document');
          setIsProcessing(false);
          return;
        }
        if (passwordInput !== confirmPassword) {
          alert('Passwords do not match. Please verify your password.');
          setIsProcessing(false);
          return;
        }
        const bytes = await fileToUint8Array(files[0]);
        const protectedBytes = await protectPdf(bytes, {
          userPassword: passwordInput,
          watermarkProtection: lockPermissions,
        });
        downloadUint8Array(protectedBytes, finalName);
        setResultMsg('Document secured with cryptographic password lock!');
      }
    } catch (err: any) {
      console.error(err);
      alert('Error executing operation: ' + (err?.message || 'unknown error'));
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 text-foreground">
      {/* Back to tools button */}
      <Link
        href="/tools"
        className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>Back to all tools</span>
      </Link>

      {/* Tool Header */}
      <div className="pb-4 border-b border-border space-y-1">
        <div className="flex items-center gap-2.5">
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-foreground">
            {toolDef.title}
          </h1>
          {toolDef.badge && (
            <span className="text-[11px] px-2 py-0.5 rounded-md bg-accent text-primary border border-border font-medium">
              {toolDef.badge}
            </span>
          )}
        </div>
        <p className="text-xs text-muted-foreground mt-0.5">{toolDef.description}</p>
      </div>

      {files.length === 0 ? (
        <DropZone
          onFilesSelected={handleFilesSelected}
          multiple={toolId === 'merge-pdf'}
          title={toolId === 'merge-pdf' ? 'Drop multiple PDFs to combine' : 'Select a PDF document'}
          subtitle="Processed 100% locally with zero server upload"
        />
      ) : (
        <div className="bg-card border border-border rounded-lg p-6 shadow-2xs space-y-6">
          {/* File info */}
          <div className="p-4 rounded-md bg-secondary/60 border border-border flex items-center justify-between text-xs">
              <div>
                <span className="font-semibold text-foreground">
                  {files.length === 1 ? files[0].name : `${files.length} Files Selected`}
                </span>
                <span className="text-muted-foreground ml-2">
                  ({formatFileSize(files.reduce((acc, f) => acc + f.size, 0))})
                </span>
              </div>
              <button
                onClick={() => setFiles([])}
                className="text-muted-foreground hover:text-foreground text-xs"
              >
                Clear
              </button>
            </div>

            {/* Output File Name */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-foreground flex items-center justify-between">
                <span>Save Output As:</span>
                <span className="text-[11px] text-muted-foreground font-normal">Original format preserved</span>
              </label>
              <input
                type="text"
                value={outputFileName}
                onChange={(e) => setOutputFileName(e.target.value)}
                placeholder={files[0]?.name || 'document.pdf'}
                className="w-full px-3 py-2 rounded-md border border-border bg-secondary/30 text-xs font-mono text-foreground outline-none focus:ring-1 focus:ring-primary focus:border-primary"
              />
            </div>

            {/* Tool specific configurations */}
            {toolId === 'split-pdf' && (
              <div className="space-y-2">
                <label className="text-xs font-semibold text-foreground block">
                  Page Ranges to Split (e.g. &quot;1-2, 3&quot; or &quot;all&quot;):
                </label>
                <input
                  type="text"
                  value={splitRange}
                  onChange={(e) => setSplitRange(e.target.value)}
                  className="w-full px-3 py-2 rounded-md border border-border bg-secondary/30 text-xs text-foreground outline-none focus:ring-1 focus:ring-primary focus:border-primary"
                />
              </div>
            )}

            {toolId === 'rotate-pdf' && (
              <div className="space-y-2">
                <label className="text-xs font-semibold text-foreground block">Rotation Angle:</label>
                <div className="flex gap-2">
                  {[90, 180, 270].map((deg) => (
                    <button
                      key={deg}
                      onClick={() => setRotationAngle(deg)}
                      className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-colors ${
                        rotationAngle === deg
                          ? 'border-primary bg-accent/40 text-primary'
                          : 'border-border bg-secondary text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      {deg}° Clockwise
                    </button>
                  ))}
                </div>
              </div>
            )}

            {toolId === 'delete-pages' && (
              <div className="space-y-2">
                <label className="text-xs font-semibold text-foreground block">
                  Page numbers to delete (e.g. &quot;1, 3, 5&quot;):
                </label>
                <input
                  type="text"
                  value={deletePagesInput}
                  onChange={(e) => setDeletePagesInput(e.target.value)}
                  className="w-full px-3 py-2 rounded-md border border-border bg-secondary/30 text-xs text-foreground outline-none focus:ring-1 focus:ring-primary focus:border-primary"
                />
              </div>
            )}

            {toolId === 'compress-pdf' && (
              <div className="space-y-2">
                <label className="text-xs font-semibold text-foreground block">Compression Preset:</label>
                <div className="grid grid-cols-3 gap-2">
                  {(['light', 'balanced', 'extreme'] as const).map((preset) => (
                    <button
                      key={preset}
                      onClick={() => setCompressPreset(preset)}
                      className={`p-2.5 rounded-md border text-center text-xs font-medium capitalize transition-colors ${
                        compressPreset === preset
                          ? 'border-primary bg-accent/40 text-primary'
                          : 'border-border bg-secondary text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {toolId === 'watermark-pdf' && (
              <div className="grid grid-cols-2 gap-3">
                <div className="col-span-2 sm:col-span-1">
                  <label className="text-xs font-semibold text-foreground block mb-1">
                    Watermark Text
                  </label>
                  <input
                    type="text"
                    value={watermarkText}
                    onChange={(e) => setWatermarkText(e.target.value)}
                    className="w-full px-3 py-2 rounded-md border border-border bg-secondary/30 text-xs text-foreground outline-none focus:ring-1 focus:ring-primary focus:border-primary"
                  />
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <label className="text-xs font-semibold text-foreground block mb-1">
                    Opacity ({Math.round(watermarkOpacity * 100)}%)
                  </label>
                  <input
                    type="range"
                    min="0.1"
                    max="0.9"
                    step="0.05"
                    value={watermarkOpacity}
                    onChange={(e) => setWatermarkOpacity(parseFloat(e.target.value))}
                    className="w-full mt-2"
                  />
                </div>
              </div>
            )}

            {toolId === 'protect-pdf' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-foreground block mb-1">
                      Document Password:
                    </label>
                    <input
                      type="password"
                      placeholder="Enter security password"
                      value={passwordInput}
                      onChange={(e) => setPasswordInput(e.target.value)}
                      className="w-full px-3 py-2 rounded-md border border-border bg-secondary/30 text-xs text-foreground outline-none focus:ring-1 focus:ring-primary focus:border-primary"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-foreground block mb-1">
                      Confirm Password:
                    </label>
                    <input
                      type="password"
                      placeholder="Re-enter password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="w-full px-3 py-2 rounded-md border border-border bg-secondary/30 text-xs text-foreground outline-none focus:ring-1 focus:ring-primary focus:border-primary"
                    />
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="lockPerms"
                    checked={lockPermissions}
                    onChange={(e) => setLockPermissions(e.target.checked)}
                    className="rounded border-border text-primary focus:ring-primary"
                  />
                  <label htmlFor="lockPerms" className="text-xs text-muted-foreground cursor-pointer">
                    Enable cryptographic security badge & restriction stamp
                  </label>
                </div>
              </div>
            )}

            {/* Execute Button */}
            <div className="flex items-center gap-3 pt-2">
              <button
                onClick={executeAction}
                disabled={isProcessing}
                className="px-5 py-2 rounded-md bg-primary hover:bg-primary-hover text-white text-xs font-medium shadow-xs flex items-center gap-2 disabled:opacity-50"
              >
                <Download className="w-4 h-4" />
                <span>{isProcessing ? 'Processing locally...' : `Process & Download`}</span>
              </button>
            </div>

            {/* Result Message */}
            {resultMsg && (
              <div className="p-3 rounded-md bg-accent/30 border border-border text-foreground text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-primary" />
                <span>{resultMsg}</span>
              </div>
            )}

            {/* Inspection Report output if tool is inspect-pdf */}
            {inspectionReport && (
              <div className="space-y-4 pt-4 border-t border-border">
                <h3 className="font-semibold text-xs text-foreground">
                  Document Inspection & Accessibility Audit
                </h3>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded-md bg-secondary/40 border border-border">
                    <span className="text-muted-foreground block text-[11px]">PDF Version</span>
                    <span className="font-semibold text-foreground">{inspectionReport.pdfVersion}</span>
                  </div>
                  <div className="p-3 rounded-md bg-secondary/40 border border-border">
                    <span className="text-muted-foreground block text-[11px]">WCAG Compliance Score</span>
                    <span className="font-bold text-primary text-sm">
                      {inspectionReport.accessibility.wcagComplianceScore}/100
                    </span>
                  </div>
                  <div className="p-3 rounded-md bg-secondary/40 border border-border">
                    <span className="text-muted-foreground block text-[11px]">Tagged PDF Structure</span>
                    <span className="font-semibold text-foreground">
                      {inspectionReport.accessibility.hasTaggedStructure ? 'Yes (/StructTreeRoot)' : 'Untagged'}
                    </span>
                  </div>
                  <div className="p-3 rounded-md bg-secondary/40 border border-border">
                    <span className="text-muted-foreground block text-[11px]">PDF/A Profile</span>
                    <span className="font-semibold text-foreground">
                      {inspectionReport.pdfACompliance.conformanceLevel}
                    </span>
                  </div>
                </div>

                {inspectionReport.accessibility.recommendations.length > 0 && (
                  <div className="p-3 rounded-md bg-amber-500/10 border border-amber-500/20 text-amber-800 dark:text-amber-300 text-xs space-y-1">
                    <div className="font-semibold">Accessibility Recommendations:</div>
                    <ul className="list-disc pl-4 space-y-0.5">
                      {inspectionReport.accessibility.recommendations.map((rec: string, i: number) => (
                        <li key={i}>{rec}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
        </div>
      )}
    </div>
  );
}
