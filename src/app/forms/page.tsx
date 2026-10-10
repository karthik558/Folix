'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  CheckSquare,
  FileText,
  Download,
  Layers,
  Save,
  RotateCcw,
  Plus,
  FileSpreadsheet,
  ArrowLeft,
} from 'lucide-react';
import { DropZone } from '@/components/common/DropZone';
import {
  getFormFields,
  fillFormFields,
  flattenForm,
  addNewFormFields,
  exportFormDataJson,
} from '@/lib/pdf/forms';
import { fileToUint8Array, downloadUint8Array, downloadBlob } from '@/lib/utils';
import { FormFieldItem } from '@/types/pdf';

export default function FormsPage() {
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null);
  const [fileName, setFileName] = useState('Interactive_Form.pdf');
  const [fields, setFields] = useState<FormFieldItem[]>([]);
  const [formValues, setFormValues] = useState<Record<string, string | boolean>>({});
  const [isProcessing, setIsProcessing] = useState(false);

  const handleFileSelect = async (files: File[]) => {
    if (files.length === 0) return;
    const file = files[0];
    const bytes = await fileToUint8Array(file);
    setPdfBytes(bytes);
    setFileName(file.name);
    await inspectAndLoadForm(bytes);
  };

  const inspectAndLoadForm = async (bytes: Uint8Array) => {
    try {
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

  const handleAddTemplateFormFields = async () => {
    if (!pdfBytes) return;
    setIsProcessing(true);
    try {
      const templateFields: FormFieldItem[] = [
        {
          id: 'tf_name',
          name: 'applicant_name',
          type: 'text',
          pageIndex: 0,
          x: 60,
          y: 120,
          width: 220,
          height: 28,
          value: 'John Doe',
        },
        {
          id: 'tf_email',
          name: 'email_address',
          type: 'text',
          pageIndex: 0,
          x: 60,
          y: 160,
          width: 220,
          height: 28,
          value: 'john.doe@example.com',
        },
        {
          id: 'tf_country',
          name: 'country',
          type: 'dropdown',
          pageIndex: 0,
          x: 60,
          y: 200,
          width: 180,
          height: 28,
          value: 'United States',
          options: ['United States', 'Canada', 'United Kingdom', 'Germany', 'Japan'],
        },
        {
          id: 'tf_agree',
          name: 'terms_agreement',
          type: 'checkbox',
          pageIndex: 0,
          x: 60,
          y: 240,
          width: 20,
          height: 20,
          value: true,
        },
      ];

      const withFields = await addNewFormFields(pdfBytes, templateFields);
      setPdfBytes(withFields);
      await inspectAndLoadForm(withFields);
    } catch (err) {
      console.error(err);
      alert('Could not attach form fields to document');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleValueChange = (name: string, val: string | boolean) => {
    setFormValues((prev) => ({ ...prev, [name]: val }));
  };

  const handleSaveFilled = async () => {
    if (!pdfBytes) return;
    setIsProcessing(true);
    try {
      const filledBytes = await fillFormFields(pdfBytes, formValues);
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
      const filledBytes = await fillFormFields(pdfBytes, formValues);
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

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 text-foreground">
      {/* Back button */}
      <Link
        href="/tools"
        className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>Back to all tools</span>
      </Link>

      {/* Header */}
      <div className="pb-4 border-b border-border">
        <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-foreground">
          Fill & Create Forms
        </h1>
        <p className="text-xs text-muted-foreground mt-0.5">
          Fill interactive AcroForms, export structured JSON data, flatten forms for secure distribution, or create new fields.
        </p>
      </div>

      {!pdfBytes ? (
        <DropZone
          onFilesSelected={handleFileSelect}
          title="Select a PDF form to fill or convert"
          subtitle="AcroForms are processed 100% locally with zero server upload"
        />
      ) : (
        <div className="bg-card border border-border rounded-lg p-6 shadow-2xs space-y-6">
          <div className="p-4 rounded-md bg-secondary/60 border border-border flex items-center justify-between text-xs">
            <div>
              <div className="font-semibold text-foreground">{fileName}</div>
              <div className="text-muted-foreground">
                {fields.length > 0
                  ? `${fields.length} Interactive Form Fields Detected`
                  : 'No standard AcroForms found in this document'}
              </div>
            </div>
            <button
              onClick={() => {
                setPdfBytes(null);
                setFields([]);
              }}
              className="text-xs text-muted-foreground hover:text-foreground"
            >
              Change Document
            </button>
          </div>

          {fields.length === 0 ? (
            <div className="p-8 text-center space-y-4 border border-dashed border-border rounded-md bg-secondary/20">
              <CheckSquare className="w-10 h-10 text-muted-foreground mx-auto opacity-50" />
              <div className="space-y-1">
                <h3 className="font-semibold text-base text-foreground">
                  Document has no interactive fields yet
                </h3>
                <p className="text-xs text-muted-foreground max-w-md mx-auto">
                  You can convert this document into an interactive AcroForm by automatically adding form template fields.
                </p>
              </div>
              <button
                onClick={handleAddTemplateFormFields}
                disabled={isProcessing}
                className="px-4 py-2 rounded-md bg-primary hover:bg-primary-hover text-white text-xs font-medium shadow-xs inline-flex items-center gap-2"
              >
                <Plus className="w-4 h-4" />
                <span>Add Interactive Form Fields</span>
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Form Fields Inputs */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {fields.map((field) => {
                  const currentValue = formValues[field.name];

                  return (
                    <div
                      key={field.id}
                      className="p-3.5 rounded-md border border-border bg-secondary/30 space-y-1.5"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <label className="font-medium text-foreground font-mono">
                          {field.name}
                        </label>
                        <span className="text-[10px] text-muted-foreground uppercase px-1.5 py-0.5 rounded bg-secondary">
                          {field.type}
                        </span>
                      </div>

                      {field.type === 'text' && (
                        <input
                          type="text"
                          value={String(currentValue || '')}
                          onChange={(e) => handleValueChange(field.name, e.target.value)}
                          className="w-full px-3 py-1.5 rounded-md border border-border bg-background text-xs text-foreground outline-none focus:ring-1 focus:ring-primary focus:border-primary"
                        />
                      )}

                      {field.type === 'checkbox' && (
                        <label className="flex items-center gap-2 text-xs text-foreground cursor-pointer pt-1">
                          <input
                            type="checkbox"
                            checked={Boolean(currentValue)}
                            onChange={(e) => handleValueChange(field.name, e.target.checked)}
                            className="w-4 h-4 rounded border-border accent-primary text-primary focus:ring-1 focus:ring-primary"
                          />
                          <span>Checked</span>
                        </label>
                      )}

                      {field.type === 'dropdown' && (
                        <select
                          value={String(currentValue || '')}
                          onChange={(e) => handleValueChange(field.name, e.target.value)}
                          className="w-full px-3 py-1.5 rounded-md border border-border bg-background text-xs text-foreground outline-none focus:ring-1 focus:ring-primary focus:border-primary"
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

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-border">
                <div className="flex items-center gap-2">
                  <button
                    onClick={handleExportJson}
                    className="px-3 py-1.5 rounded-md bg-secondary hover:bg-secondary/80 border border-border text-foreground text-xs font-medium flex items-center gap-1.5 transition-colors"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    <span>Export JSON</span>
                  </button>
                  <button
                    onClick={handleFlattenForm}
                    disabled={isProcessing}
                    className="px-3 py-1.5 rounded-md bg-secondary hover:bg-secondary/80 border border-border text-foreground text-xs font-medium flex items-center gap-1.5 transition-colors"
                    title="Convert interactive fields into non-editable standard PDF content"
                  >
                    <Layers className="w-3.5 h-3.5" />
                    <span>Flatten Form</span>
                  </button>
                </div>

                <button
                  onClick={handleSaveFilled}
                  disabled={isProcessing}
                  className="px-4 py-2 rounded-md bg-primary hover:bg-primary-hover text-white text-xs font-medium shadow-xs flex items-center gap-2 disabled:opacity-50"
                >
                  <Save className="w-4 h-4" />
                  <span>Save & Download Filled Form</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
