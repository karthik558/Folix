'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  FileText,
  Download,
  Layers,
  Save,
  RotateCcw,
  Plus,
  FileSpreadsheet,
  Upload,
  X,
  FileCode,
  Crosshair,
  MousePointer,
  ChevronLeft,
  ChevronRight,
  Trash2,
  Edit3,
  Sliders,
  ZoomIn,
  ZoomOut,
  Type,
  ListFilter,
  Check,
} from 'lucide-react';
import { DropZone } from '@/components/common/DropZone';
import {
  getFormFields,
  fillFormFields,
  flattenForm,
  addNewFormFields,
  updateFormFieldsInPdf,
  exportFormDataJson,
  exportFormDataCsv,
  createInteractiveFormDocument,
} from '@/lib/pdf/forms';
import { renderPdfPageToCanvas } from '@/lib/pdf/pdfjs-loader';
import { fileToUint8Array, downloadUint8Array, downloadBlob } from '@/lib/utils';
import { FormFieldItem, FormFieldType } from '@/types/pdf';
import { PDFDocument } from 'pdf-lib';
import { useOfficeStore } from '@/store/officeStore';

export default function FormsPage() {
  const { pdfBytes, fileName, fields, currentPageIndex } = useOfficeStore((s) => s.forms);
  const setPdfBytes = useOfficeStore((s) => s.setFormsPdfBytes);
  const setFileName = useOfficeStore((s) => s.setFormsFileName);
  const setFields = useOfficeStore((s) => s.setFormsFields);
  const setCurrentPageIndex = useOfficeStore((s) => s.setFormsCurrentPageIndex);

  const [formValues, setFormValues] = useState<Record<string, string | boolean>>({});
  const [isProcessing, setIsProcessing] = useState(false);

  // Pagination & Canvas Zoom State
  const [numPages, setNumPages] = useState(1);
  const [scale, setScale] = useState(1.0);
  const [pageDims, setPageDims] = useState<{ width: number; height: number }>({ width: 595, height: 842 });

  // Placement Mode State (User chooses field type and clicks anywhere on PDF to place)
  const [placementType, setPlacementType] = useState<FormFieldType | null>(null);
  const [hoverPos, setHoverPos] = useState<{ x: number; y: number } | null>(null);

  // Selected Field & Dragging/Resizing State
  const [selectedFieldId, setSelectedFieldId] = useState<string | null>(null);
  const [dragState, setDragState] = useState<{
    fieldId: string;
    action: 'move' | 'resize';
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
  } | null>(null);

  // Tab View in Inspector Panel: 'designer' | 'fill'
  const [inspectorTab, setInspectorTab] = useState<'designer' | 'fill'>('designer');

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const canvasContainerRef = useRef<HTMLDivElement>(null);
  const importFileInputRef = useRef<HTMLInputElement>(null);

  // Load document and count pages
  const handleFileSelect = async (files: File[]) => {
    if (files.length === 0) return;
    const file = files[0];
    const bytes = await fileToUint8Array(file);
    setPdfBytes(bytes);
    setFileName(file.name);
    setCurrentPageIndex(0);
    await inspectAndLoadForm(bytes);
  };

  const handleLoadSampleForm = async () => {
    setIsProcessing(true);
    try {
      const sampleFields: FormFieldItem[] = [
        {
          id: 'f_full_name',
          name: 'full_name',
          type: 'text',
          pageIndex: 0,
          x: 60,
          y: 130,
          width: 260,
          height: 28,
          value: 'Alex Rivera',
        },
        {
          id: 'f_email',
          name: 'email_address',
          type: 'text',
          pageIndex: 0,
          x: 60,
          y: 190,
          width: 260,
          height: 28,
          value: 'alex.rivera@folix.io',
        },
        {
          id: 'f_department',
          name: 'department',
          type: 'dropdown',
          pageIndex: 0,
          x: 60,
          y: 250,
          width: 210,
          height: 28,
          value: 'Engineering',
          options: ['Engineering', 'Design & Product', 'Legal & Compliance', 'Operations'],
        },
        {
          id: 'f_confirm_terms',
          name: 'certify_accuracy',
          type: 'checkbox',
          pageIndex: 0,
          x: 60,
          y: 310,
          width: 20,
          height: 20,
          value: true,
        },
      ];

      const samplePdf = await createInteractiveFormDocument('OFFICIAL APPLICATION & DECLARATION', sampleFields);
      setPdfBytes(samplePdf);
      setFileName('Folix_Official_Form.pdf');
      setCurrentPageIndex(0);
      await inspectAndLoadForm(samplePdf);
    } catch (err) {
      console.error(err);
      alert('Could not generate sample form');
    } finally {
      setIsProcessing(false);
    }
  };

  const inspectAndLoadForm = async (bytes: Uint8Array) => {
    try {
      const pdfDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });
      const pCount = pdfDoc.getPageCount();
      setNumPages(pCount);

      const firstPage = pdfDoc.getPages()[0];
      if (firstPage) {
        setPageDims({ width: Math.round(firstPage.getWidth()), height: Math.round(firstPage.getHeight()) });
      }

      const detectedFields = await getFormFields(bytes);
      setFields(detectedFields);
      const initialValues: Record<string, string | boolean> = {};
      detectedFields.forEach((f) => {
        initialValues[f.name] = f.value;
      });
      setFormValues(initialValues);
    } catch (err) {
      console.error(err);
      setFields([]);
    }
  };

  // Re-render PDF canvas whenever bytes, page index, or zoom scale change
  useEffect(() => {
    if (!pdfBytes || !canvasRef.current) return;
    let isMounted = true;

    renderPdfPageToCanvas(pdfBytes, currentPageIndex, canvasRef.current, { scale })
      .then((dims) => {
        if (isMounted && dims) {
          setPageDims(dims);
        }
      })
      .catch((err) => {
        console.error('Error rendering PDF page canvas:', err);
      });

    return () => {
      isMounted = false;
    };
  }, [pdfBytes, currentPageIndex, scale]);

  // Handle click on PDF canvas in Placement Mode (Place field where user clicks)
  const handleCanvasClick = async (e: React.MouseEvent<HTMLDivElement>) => {
    if (!placementType || !pdfBytes || !canvasContainerRef.current) return;

    const rect = canvasContainerRef.current.getBoundingClientRect();
    const clickX = Math.max(10, Math.round((e.clientX - rect.left) / scale));
    const clickY = Math.max(10, Math.round((e.clientY - rect.top) / scale));

    const defaultWidth = placementType === 'checkbox' ? 20 : 220;
    const defaultHeight = placementType === 'checkbox' ? 20 : 28;
    const fieldIndex = fields.length + 1;
    const defaultName = `${placementType}_field_${fieldIndex}`;

    const newField: FormFieldItem = {
      id: `field_${Date.now()}`,
      name: defaultName,
      type: placementType,
      pageIndex: currentPageIndex,
      x: clickX,
      y: clickY,
      width: defaultWidth,
      height: defaultHeight,
      value: placementType === 'checkbox' ? false : '',
      options: placementType === 'dropdown' ? ['Option 1', 'Option 2', 'Option 3'] : undefined,
    };

    const nextFields = [...fields, newField];
    setFields(nextFields);
    setSelectedFieldId(newField.id);
    setFormValues((prev) => ({ ...prev, [newField.name]: newField.value }));

    // Reset placement mode
    setPlacementType(null);
    setHoverPos(null);

    // Synchronize to PDF
    try {
      const updatedPdf = await addNewFormFields(pdfBytes, [newField]);
      setPdfBytes(updatedPdf);
    } catch (err) {
      console.warn('Could not immediately sync field to PDF buffer:', err);
    }
  };

  const handleCanvasMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!placementType || !canvasContainerRef.current) return;
    const rect = canvasContainerRef.current.getBoundingClientRect();
    const posX = Math.round((e.clientX - rect.left) / scale);
    const posY = Math.round((e.clientY - rect.top) / scale);
    setHoverPos({ x: posX, y: posY });
  };

  // Dragging & Resizing field overlay handlers
  const handleStartMoveField = (e: React.MouseEvent, field: FormFieldItem) => {
    e.stopPropagation();
    setSelectedFieldId(field.id);
    setDragState({
      fieldId: field.id,
      action: 'move',
      startX: e.clientX,
      startY: e.clientY,
      origX: field.x,
      origY: field.y,
      origW: field.width,
      origH: field.height,
    });
  };

  const handleStartResizeField = (e: React.MouseEvent, field: FormFieldItem) => {
    e.stopPropagation();
    setSelectedFieldId(field.id);
    setDragState({
      fieldId: field.id,
      action: 'resize',
      startX: e.clientX,
      startY: e.clientY,
      origX: field.x,
      origY: field.y,
      origW: field.width,
      origH: field.height,
    });
  };

  const handleDocumentMouseMove = useCallback(
    (e: MouseEvent) => {
      if (!dragState) return;
      const dx = (e.clientX - dragState.startX) / scale;
      const dy = (e.clientY - dragState.startY) / scale;

      setFields((prev) =>
        prev.map((f) => {
          if (f.id !== dragState.fieldId) return f;

          if (dragState.action === 'move') {
            const newX = Math.max(0, Math.round(dragState.origX + dx));
            const newY = Math.max(0, Math.round(dragState.origY + dy));
            return { ...f, x: newX, y: newY };
          } else {
            const newW = Math.max(20, Math.round(dragState.origW + dx));
            const newH = Math.max(16, Math.round(dragState.origH + dy));
            return { ...f, width: newW, height: newH };
          }
        })
      );
    },
    [dragState, scale]
  );

  const handleDocumentMouseUp = useCallback(async () => {
    if (!dragState) return;
    setDragState(null);

    // Commit updated positions to PDF
    if (pdfBytes) {
      try {
        const updated = await updateFormFieldsInPdf(pdfBytes, fields);
        setPdfBytes(updated);
      } catch (err) {
        console.warn('Error syncing moved field to PDF:', err);
      }
    }
  }, [dragState, pdfBytes, fields]);

  useEffect(() => {
    if (dragState) {
      window.addEventListener('mousemove', handleDocumentMouseMove);
      window.addEventListener('mouseup', handleDocumentMouseUp);
      return () => {
        window.removeEventListener('mousemove', handleDocumentMouseMove);
        window.removeEventListener('mouseup', handleDocumentMouseUp);
      };
    }
  }, [dragState, handleDocumentMouseMove, handleDocumentMouseUp]);

  // Update specific field properties (name, x, y, width, height, options)
  const handleUpdateField = async (fieldId: string, patch: Partial<FormFieldItem>) => {
    const updated = fields.map((f) => (f.id === fieldId ? { ...f, ...patch } : f));
    setFields(updated);

    if (pdfBytes) {
      try {
        const updatedPdf = await updateFormFieldsInPdf(pdfBytes, updated);
        setPdfBytes(updatedPdf);
      } catch (e) {
        console.warn('Sync failed:', e);
      }
    }
  };

  const handleDeleteField = async (fieldId: string) => {
    const filtered = fields.filter((f) => f.id !== fieldId);
    setFields(filtered);
    if (selectedFieldId === fieldId) setSelectedFieldId(null);

    if (pdfBytes) {
      try {
        const updated = await updateFormFieldsInPdf(pdfBytes, filtered);
        setPdfBytes(updated);
      } catch (err) {
        console.warn('Error removing field from PDF:', err);
      }
    }
  };

  const handleValueChange = (name: string, val: string | boolean) => {
    setFormValues((prev) => ({ ...prev, [name]: val }));
  };

  const handleSaveFilled = async () => {
    if (!pdfBytes) return;
    setIsProcessing(true);
    try {
      // First ensure fields are updated, then apply values
      const currentDoc = await updateFormFieldsInPdf(pdfBytes, fields);
      const filledBytes = await fillFormFields(currentDoc, formValues);
      downloadUint8Array(filledBytes, `filled_${fileName}`);
    } catch (err) {
      console.error(err);
      alert('Could not save form');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleFlattenForm = async () => {
    if (!pdfBytes) return;
    setIsProcessing(true);
    try {
      const currentDoc = await updateFormFieldsInPdf(pdfBytes, fields);
      const filledBytes = await fillFormFields(currentDoc, formValues);
      const flattened = await flattenForm(filledBytes);
      downloadUint8Array(flattened, `flattened_${fileName}`);
    } catch (err) {
      console.error(err);
      alert('Could not flatten form');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleExportJson = () => {
    const jsonStr = JSON.stringify(formValues, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    downloadBlob(blob, `form_data_${fileName.replace(/\.pdf$/i, '')}.json`);
  };

  const handleExportCsv = async () => {
    if (!pdfBytes) return;
    const currentDoc = await updateFormFieldsInPdf(pdfBytes, fields);
    const csvContent = await exportFormDataCsv(currentDoc);
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8' });
    downloadBlob(blob, `form_data_${fileName.replace(/\.pdf$/i, '')}.csv`);
  };

  const handleImportDataFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const text = await file.text();
      if (file.name.endsWith('.json')) {
        const parsed = JSON.parse(text);
        setFormValues((prev) => ({ ...prev, ...parsed }));
      } else if (file.name.endsWith('.csv')) {
        const lines = text.split('\n').filter((l) => l.trim().length > 0);
        const nextVals: Record<string, string | boolean> = {};
        for (let i = 1; i < lines.length; i++) {
          const parts = lines[i].split(',').map((p) => p.replace(/^"|"$/g, '').trim());
          if (parts[0] && parts[2] !== undefined) {
            nextVals[parts[0]] = parts[1] === 'checkbox' ? parts[2] === 'true' : parts[2];
          }
        }
        setFormValues((prev) => ({ ...prev, ...nextVals }));
      }
    } catch (err) {
      alert('Could not parse data file: ' + err);
    }
    e.target.value = '';
  };

  const selectedField = fields.find((f) => f.id === selectedFieldId);
  const currentPageFields = fields.filter((f) => f.pageIndex === currentPageIndex);

  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6 text-foreground flex flex-col min-h-screen">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-foreground">
            AcroForms & Fillable PDF Form Builder
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Click anywhere on the document canvas to place custom fields with exact coordinates, drag to reposition, and save interactive PDFs.
          </p>
        </div>

        {!pdfBytes && (
          <button
            onClick={handleLoadSampleForm}
            disabled={isProcessing}
            className="self-start sm:self-auto flex items-center gap-2 px-3.5 py-1.5 rounded-lg border border-primary/30 bg-primary/10 hover:bg-primary/20 text-primary text-xs font-medium cursor-pointer transition-colors shadow-xs"
          >
            <FileText className="w-3.5 h-3.5" />
            Load Sample Form
          </button>
        )}
      </div>

      {!pdfBytes ? (
        <DropZone
          onFilesSelected={handleFileSelect}
          title="Select a PDF form to place fields and build"
          subtitle="AcroForms are processed 100% locally with zero server upload"
        />
      ) : (
        <div className="flex-1 flex flex-col gap-4">
          {/* Top Document Status & Placement Palette Bar */}
          <div className="p-3 bg-card border border-border rounded-xl shadow-xs flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-3">
              <span className="font-semibold text-foreground text-sm truncate max-w-64">
                {fileName}
              </span>
              <span className="px-2 py-0.5 rounded bg-secondary text-muted-foreground text-[11px] font-mono">
                {fields.length} {fields.length === 1 ? 'Field' : 'Fields'}
              </span>
            </div>

            {/* Field Placement Palette (Choose tool and click to place) */}
            <div className="flex items-center gap-1.5 bg-secondary/50 p-1 rounded-lg border border-border">
              <span className="text-[11px] font-medium text-muted-foreground px-1.5">
                Place Field:
              </span>
              <button
                onClick={() => setPlacementType(placementType === 'text' ? null : 'text')}
                className={`px-2.5 py-1 rounded text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-all ${
                  placementType === 'text'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'bg-card hover:bg-secondary text-foreground border border-border'
                }`}
                title="Click to activate Text Field placement on canvas"
              >
                <Type className="w-3.5 h-3.5" />
                <span>Text Field</span>
              </button>
              <button
                onClick={() => setPlacementType(placementType === 'checkbox' ? null : 'checkbox')}
                className={`px-2.5 py-1 rounded text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-all ${
                  placementType === 'checkbox'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'bg-card hover:bg-secondary text-foreground border border-border'
                }`}
                title="Click to activate Checkbox placement on canvas"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Checkbox</span>
              </button>
              <button
                onClick={() => setPlacementType(placementType === 'dropdown' ? null : 'dropdown')}
                className={`px-2.5 py-1 rounded text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-all ${
                  placementType === 'dropdown'
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'bg-card hover:bg-secondary text-foreground border border-border'
                }`}
                title="Click to activate Dropdown placement on canvas"
              >
                <ListFilter className="w-3.5 h-3.5" />
                <span>Dropdown</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  setPdfBytes(null);
                  setFields([]);
                  setSelectedFieldId(null);
                }}
                className="px-2.5 py-1 rounded-lg border border-border text-xs text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors cursor-pointer"
              >
                Change Document
              </button>
            </div>
          </div>

          {/* Active Placement Mode Notice Banner */}
          {placementType && (
            <div className="p-2.5 bg-primary/10 border border-primary/30 rounded-xl text-xs text-primary flex items-center justify-between animate-in fade-in duration-150">
              <div className="flex items-center gap-2 font-medium">
                <Crosshair className="w-4 h-4 animate-pulse text-primary" />
                <span>
                  <strong>Placement Mode Active:</strong> Click anywhere on the PDF page below to drop your new{' '}
                  <span className="uppercase font-bold">{placementType}</span> field exactly there!
                </span>
              </div>
              <button
                onClick={() => {
                  setPlacementType(null);
                  setHoverPos(null);
                }}
                className="px-2 py-0.5 rounded bg-primary text-white text-[11px] font-medium hover:bg-primary-hover transition-colors cursor-pointer"
              >
                Cancel (Esc)
              </button>
            </div>
          )}

          {/* Studio Workspace: Visual Canvas Viewport (Left) & Inspector (Right) */}
          <div className="flex-1 flex flex-col lg:flex-row gap-5 items-start">
            {/* LEFT / CENTER: Visual PDF Page Canvas */}
            <div className="flex-1 w-full bg-secondary/20 border border-border rounded-xl p-4 sm:p-6 flex flex-col items-center shadow-xs overflow-hidden">
              {/* Canvas Controls Toolbar */}
              <div className="w-full max-w-2xl flex items-center justify-between pb-3 mb-2 border-b border-border/80 text-xs text-muted-foreground select-none">
                {/* Page Navigation */}
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setCurrentPageIndex((p) => Math.max(0, p - 1))}
                    disabled={currentPageIndex === 0}
                    className="p-1 rounded hover:bg-secondary disabled:opacity-30 cursor-pointer"
                    title="Previous Page"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="font-medium text-foreground text-[11px]">
                    Page {currentPageIndex + 1} of {numPages}
                  </span>
                  <button
                    onClick={() => setCurrentPageIndex((p) => Math.min(numPages - 1, p + 1))}
                    disabled={currentPageIndex >= numPages - 1}
                    className="p-1 rounded hover:bg-secondary disabled:opacity-30 cursor-pointer"
                    title="Next Page"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                {/* Canvas Zoom Controls */}
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => setScale((s) => Math.max(0.6, Number((s - 0.15).toFixed(2))))}
                    className="p-1 rounded hover:bg-secondary cursor-pointer"
                    title="Zoom Out"
                  >
                    <ZoomOut className="w-3.5 h-3.5" />
                  </button>
                  <span className="font-mono text-[11px] min-w-10 text-center">
                    {Math.round(scale * 100)}%
                  </span>
                  <button
                    onClick={() => setScale((s) => Math.min(2.0, Number((s + 0.15).toFixed(2))))}
                    className="p-1 rounded hover:bg-secondary cursor-pointer"
                    title="Zoom In"
                  >
                    <ZoomIn className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* PDF Page Canvas Wrapper & Interactive Overlay */}
              <div className="w-full flex justify-center overflow-auto p-2">
                <div
                  ref={canvasContainerRef}
                  onClick={handleCanvasClick}
                  onMouseMove={handleCanvasMouseMove}
                  style={{
                    width: pageDims.width * scale,
                    height: pageDims.height * scale,
                    cursor: placementType ? 'crosshair' : 'default',
                  }}
                  className="relative bg-white shadow-xl rounded-md border border-border select-none shrink-0 transition-shadow"
                >
                  {/* High DPI PDF.js Page Canvas */}
                  <canvas ref={canvasRef} className="w-full h-full block rounded-md" />

                  {/* Ghost Preview Box following mouse cursor during Placement Mode */}
                  {placementType && hoverPos && (
                    <div
                      style={{
                        left: hoverPos.x * scale,
                        top: hoverPos.y * scale,
                        width: (placementType === 'checkbox' ? 20 : 220) * scale,
                        height: (placementType === 'checkbox' ? 20 : 28) * scale,
                      }}
                      className="absolute pointer-events-none border-2 border-dashed border-primary bg-primary/20 rounded shadow-lg flex items-center justify-center z-30"
                    >
                      <span className="text-[10px] font-bold text-primary bg-background/90 px-1 py-0.5 rounded shadow-xs">
                        Drop {placementType}
                      </span>
                    </div>
                  )}

                  {/* Interactive Overlaid Field Boxes on this page */}
                  {currentPageFields.map((field) => {
                    const isSelected = field.id === selectedFieldId;

                    return (
                      <div
                        key={field.id}
                        onMouseDown={(e) => handleStartMoveField(e, field)}
                        style={{
                          left: field.x * scale,
                          top: field.y * scale,
                          width: field.width * scale,
                          height: field.height * scale,
                        }}
                        className={`absolute rounded transition-colors group/field cursor-move select-none z-20 ${
                          isSelected
                            ? 'ring-2 ring-primary border border-primary bg-primary/15 shadow-md'
                            : 'border-2 border-primary/60 bg-primary/10 hover:border-primary hover:bg-primary/20'
                        }`}
                      >
                        {/* Field Badge Label */}
                        <div className="absolute -top-5 left-0 px-1.5 py-0.5 rounded bg-primary text-white text-[9px] font-mono font-semibold flex items-center gap-1 shadow-xs truncate max-w-48 pointer-events-none">
                          <span>{field.name}</span>
                          <span className="opacity-75 uppercase">({field.type})</span>
                        </div>

                        {/* Coordinate Tooltip while dragging / selected */}
                        {isSelected && (
                          <div className="absolute -bottom-5 left-0 px-1 py-0.2 rounded bg-neutral-900/90 text-white text-[8px] font-mono pointer-events-none">
                            X:{field.x} Y:{field.y} {field.width}×{field.height}
                          </div>
                        )}

                        {/* Interactive Input Dummy inside box */}
                        <div className="w-full h-full flex items-center px-1 text-[11px] truncate text-foreground pointer-events-none opacity-80">
                          {field.type === 'checkbox' ? (
                            <span className="mx-auto font-bold text-primary">✓</span>
                          ) : field.type === 'dropdown' ? (
                            <span className="italic truncate">{field.options?.[0] || 'Dropdown'}</span>
                          ) : (
                            <span className="italic truncate">{field.value ? String(field.value) : 'Text field'}</span>
                          )}
                        </div>

                        {/* Quick Delete Button */}
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteField(field.id);
                          }}
                          className="absolute -top-2 -right-2 p-0.5 rounded-full bg-red-600 text-white opacity-0 group-hover/field:opacity-100 hover:bg-red-700 transition-opacity cursor-pointer shadow-xs"
                          title="Delete field"
                        >
                          <X className="w-3 h-3" />
                        </button>

                        {/* Resize Corner Handle */}
                        <div
                          onMouseDown={(e) => handleStartResizeField(e, field)}
                          className="absolute bottom-0 right-0 w-3 h-3 bg-primary cursor-se-resize rounded-br opacity-80 hover:opacity-100"
                          title="Drag to resize field"
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* RIGHT SIDEBAR: Field Inspector, Exact Coordinates & Form Actions */}
            <div className="w-full lg:w-96 bg-card border border-border rounded-xl p-4 sm:p-5 shadow-xs space-y-4 shrink-0">
              {/* Tab Navigation */}
              <div className="flex items-center gap-1 p-1 bg-secondary/50 rounded-lg border border-border text-xs">
                <button
                  onClick={() => setInspectorTab('designer')}
                  className={`flex-1 py-1.5 rounded-md font-medium flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                    inspectorTab === 'designer'
                      ? 'bg-card text-foreground shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <Sliders className="w-3.5 h-3.5 text-primary" />
                  <span>Field Placement</span>
                </button>
                <button
                  onClick={() => setInspectorTab('fill')}
                  className={`flex-1 py-1.5 rounded-md font-medium flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                    inspectorTab === 'fill'
                      ? 'bg-card text-foreground shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <Edit3 className="w-3.5 h-3.5 text-emerald-500" />
                  <span>Fill & Save</span>
                </button>
              </div>

              {inspectorTab === 'designer' ? (
                <div className="space-y-4">
                  {/* Selected Field Exact Coordinates & Properties */}
                  {selectedField ? (
                    <div className="p-3.5 rounded-xl border border-primary/40 bg-primary/5 space-y-3">
                      <div className="flex items-center justify-between text-xs pb-2 border-b border-border/80">
                        <span className="font-semibold text-foreground flex items-center gap-1.5">
                          <Sliders className="w-3.5 h-3.5 text-primary" />
                          Field Properties
                        </span>
                        <button
                          onClick={() => handleDeleteField(selectedField.id)}
                          className="text-red-500 hover:text-red-600 text-xs flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Delete</span>
                        </button>
                      </div>

                      {/* Name input */}
                      <div>
                        <label className="text-[11px] font-medium text-muted-foreground block mb-1">
                          Field Name (Variable Identifier)
                        </label>
                        <input
                          type="text"
                          value={selectedField.name}
                          onChange={(e) =>
                            handleUpdateField(selectedField.id, {
                              name: e.target.value.replace(/\s+/g, '_').toLowerCase(),
                            })
                          }
                          className="w-full px-2.5 py-1 rounded-lg border border-border bg-background text-xs font-mono text-foreground outline-none focus:ring-1 focus:ring-primary"
                        />
                      </div>

                      {/* Exact Coordinate Numbers for Pixel-Perfect Alignment */}
                      <div>
                        <label className="text-[11px] font-medium text-muted-foreground block mb-1">
                          Exact Placement Coordinates (px)
                        </label>
                        <div className="grid grid-cols-2 gap-2 text-xs font-mono">
                          <div>
                            <span className="text-[10px] text-muted-foreground">X (Left):</span>
                            <input
                              type="number"
                              value={selectedField.x}
                              onChange={(e) =>
                                handleUpdateField(selectedField.id, { x: Number(e.target.value) })
                              }
                              className="w-full px-2 py-1 rounded border border-border bg-background text-foreground"
                            />
                          </div>
                          <div>
                            <span className="text-[10px] text-muted-foreground">Y (Top):</span>
                            <input
                              type="number"
                              value={selectedField.y}
                              onChange={(e) =>
                                handleUpdateField(selectedField.id, { y: Number(e.target.value) })
                              }
                              className="w-full px-2 py-1 rounded border border-border bg-background text-foreground"
                            />
                          </div>
                          <div>
                            <span className="text-[10px] text-muted-foreground">Width:</span>
                            <input
                              type="number"
                              value={selectedField.width}
                              onChange={(e) =>
                                handleUpdateField(selectedField.id, { width: Number(e.target.value) })
                              }
                              className="w-full px-2 py-1 rounded border border-border bg-background text-foreground"
                            />
                          </div>
                          <div>
                            <span className="text-[10px] text-muted-foreground">Height:</span>
                            <input
                              type="number"
                              value={selectedField.height}
                              onChange={(e) =>
                                handleUpdateField(selectedField.id, { height: Number(e.target.value) })
                              }
                              className="w-full px-2 py-1 rounded border border-border bg-background text-foreground"
                            />
                          </div>
                        </div>
                      </div>

                      {/* Dropdown options if applicable */}
                      {selectedField.type === 'dropdown' && (
                        <div>
                          <label className="text-[11px] font-medium text-muted-foreground block mb-1">
                            Dropdown Options (comma separated)
                          </label>
                          <input
                            type="text"
                            value={selectedField.options?.join(', ') || ''}
                            onChange={(e) =>
                              handleUpdateField(selectedField.id, {
                                options: e.target.value.split(',').map((o) => o.trim()).filter(Boolean),
                              })
                            }
                            className="w-full px-2.5 py-1 rounded border border-border bg-background text-xs"
                          />
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="p-4 rounded-xl border border-dashed border-border text-center text-xs text-muted-foreground space-y-1">
                      <MousePointer className="w-5 h-5 mx-auto text-primary opacity-60" />
                      <p className="font-medium text-foreground">No field selected</p>
                      <p className="text-[11px]">
                        Click on any field overlay on the canvas or choose a tool above to place a new field.
                      </p>
                    </div>
                  )}

                  {/* List of Fields on Document */}
                  <div className="space-y-1.5">
                    <span className="text-xs font-semibold text-muted-foreground block">
                      All Document Fields ({fields.length})
                    </span>
                    <div className="max-h-60 overflow-y-auto space-y-1 pr-1">
                      {fields.map((f) => (
                        <div
                          key={f.id}
                          onClick={() => {
                            setSelectedFieldId(f.id);
                            if (f.pageIndex !== currentPageIndex) {
                              setCurrentPageIndex(f.pageIndex);
                            }
                          }}
                          className={`p-2 rounded-lg border text-xs flex items-center justify-between cursor-pointer transition-colors ${
                            f.id === selectedFieldId
                              ? 'border-primary bg-primary/10 text-primary font-medium'
                              : 'border-border bg-card hover:bg-secondary text-foreground'
                          }`}
                        >
                          <div className="flex items-center gap-1.5 truncate">
                            <span className="font-mono">{f.name}</span>
                            <span className="text-[10px] opacity-75 font-mono uppercase">
                              [{f.type}]
                            </span>
                          </div>
                          <span className="text-[10px] text-muted-foreground font-mono">
                            P{f.pageIndex + 1} ({f.x},{f.y})
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                /* TAB 2: Form Filler & Exporter */
                <div className="space-y-4 text-xs">
                  <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                    {fields.map((field) => {
                      const currentValue = formValues[field.name];
                      return (
                        <div key={field.id} className="p-2.5 rounded-lg border border-border bg-secondary/20 space-y-1">
                          <label className="font-mono text-foreground text-[11px] block font-medium">
                            {field.name}
                          </label>
                          {field.type === 'text' && (
                            <input
                              type="text"
                              value={String(currentValue || '')}
                              onChange={(e) => handleValueChange(field.name, e.target.value)}
                              className="w-full px-2.5 py-1 rounded border border-border bg-background text-xs text-foreground"
                            />
                          )}
                          {field.type === 'checkbox' && (
                            <label className="flex items-center gap-2 cursor-pointer pt-0.5">
                              <input
                                type="checkbox"
                                checked={Boolean(currentValue)}
                                onChange={(e) => handleValueChange(field.name, e.target.checked)}
                                className="w-4 h-4 rounded accent-primary cursor-pointer"
                              />
                              <span>Checked</span>
                            </label>
                          )}
                          {field.type === 'dropdown' && (
                            <select
                              value={String(currentValue || '')}
                              onChange={(e) => handleValueChange(field.name, e.target.value)}
                              className="w-full px-2 py-1 rounded border border-border bg-background text-xs text-foreground"
                            >
                              {field.options?.map((opt) => (
                                <option key={opt} value={opt}>
                                  {opt}
                                </option>
                              ))}
                            </select>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Import Data */}
                  <div className="pt-2 border-t border-border flex items-center justify-between">
                    <input
                      ref={importFileInputRef}
                      type="file"
                      accept=".json,.csv"
                      onChange={handleImportDataFile}
                      className="hidden"
                    />
                    <button
                      onClick={() => importFileInputRef.current?.click()}
                      className="px-2.5 py-1.5 rounded-lg border border-border bg-secondary hover:bg-secondary/80 text-foreground text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5 text-muted-foreground" />
                      <span>Import JSON / CSV</span>
                    </button>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={handleExportJson}
                        className="px-2 py-1 rounded border border-border bg-card hover:bg-secondary text-[11px] flex items-center gap-1 cursor-pointer"
                        title="Export values as JSON"
                      >
                        <FileCode className="w-3 h-3 text-blue-500" />
                        <span>JSON</span>
                      </button>
                      <button
                        onClick={handleExportCsv}
                        className="px-2 py-1 rounded border border-border bg-card hover:bg-secondary text-[11px] flex items-center gap-1 cursor-pointer"
                        title="Export values as CSV"
                      >
                        <FileSpreadsheet className="w-3 h-3 text-emerald-500" />
                        <span>CSV</span>
                      </button>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="space-y-2 pt-2 border-t border-border">
                    <button
                      onClick={handleFlattenForm}
                      disabled={isProcessing}
                      className="w-full py-1.5 rounded-lg border border-border bg-secondary hover:bg-secondary/80 text-foreground text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                      title="Make all form fields non-editable static PDF content"
                    >
                      <Layers className="w-3.5 h-3.5 text-muted-foreground" />
                      <span>Flatten Form</span>
                    </button>

                    <button
                      onClick={handleSaveFilled}
                      disabled={isProcessing}
                      className="w-full py-2 rounded-xl bg-primary hover:bg-primary-hover text-white text-xs font-semibold shadow-xs flex items-center justify-center gap-2 cursor-pointer transition-colors disabled:opacity-50"
                    >
                      <Save className="w-4 h-4" />
                      <span>Save Interactive Form (.pdf)</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
