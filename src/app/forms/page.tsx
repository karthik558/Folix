'use client';

import React, { useState, useRef } from 'react';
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
  Upload,
  X,
  Sparkles,
  FileCode,
} from 'lucide-react';
import { DropZone } from '@/components/common/DropZone';
import {
  getFormFields,
  fillFormFields,
  flattenForm,
  addNewFormFields,
  exportFormDataJson,
  exportFormDataCsv,
  createInteractiveFormDocument,
} from '@/lib/pdf/forms';
import { fileToUint8Array, downloadUint8Array, downloadBlob } from '@/lib/utils';
import { FormFieldItem, FormFieldType } from '@/types/pdf';

export default function FormsPage() {
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null);
  const [fileName, setFileName] = useState('Interactive_Form.pdf');
  const [fields, setFields] = useState<FormFieldItem[]>([]);
  const [formValues, setFormValues] = useState<Record<string, string | boolean>>({});
  const [isProcessing, setIsProcessing] = useState(false);

  // Custom Field Creator Modal State
  const [isAddFieldModalOpen, setIsAddFieldModalOpen] = useState(false);
  const [newFieldName, setNewFieldName] = useState('');
  const [newFieldType, setNewFieldType] = useState<FormFieldType>('text');
  const [newFieldOptions, setNewFieldOptions] = useState('Option 1, Option 2, Option 3');

  const importFileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = async (files: File[]) => {
    if (files.length === 0) return;
    const file = files[0];
    const bytes = await fileToUint8Array(file);
    setPdfBytes(bytes);
    setFileName(file.name);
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
          x: 50,
          y: 120,
          width: 250,
          height: 28,
          value: 'Alex Rivera',
        },
        {
          id: 'f_email',
          name: 'email_address',
          type: 'text',
          pageIndex: 0,
          x: 50,
          y: 180,
          width: 250,
          height: 28,
          value: 'alex.rivera@folix.io',
        },
        {
          id: 'f_department',
          name: 'department',
          type: 'dropdown',
          pageIndex: 0,
          x: 50,
          y: 240,
          width: 200,
          height: 28,
          value: 'Engineering',
          options: ['Engineering', 'Design & Product', 'Legal & Compliance', 'Operations'],
        },
        {
          id: 'f_confirm_terms',
          name: 'certify_accuracy',
          type: 'checkbox',
          pageIndex: 0,
          x: 50,
          y: 300,
          width: 20,
          height: 20,
          value: true,
        },
      ];

      const samplePdf = await createInteractiveFormDocument('OFFICIAL APPLICATION & DECLARATION', sampleFields);
      setPdfBytes(samplePdf);
      setFileName('Folix_Official_Form.pdf');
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

  const handleAddCustomField = async () => {
    if (!pdfBytes || !newFieldName.trim()) return;
    setIsProcessing(true);
    try {
      const sanitizedName = newFieldName.trim().replace(/\s+/g, '_').toLowerCase();
      const options =
        newFieldType === 'dropdown'
          ? newFieldOptions.split(',').map((o) => o.trim()).filter(Boolean)
          : undefined;

      const newField: FormFieldItem = {
        id: `field_${Date.now()}`,
        name: sanitizedName,
        type: newFieldType,
        pageIndex: 0,
        x: 50,
        y: 100 + fields.length * 60,
        width: newFieldType === 'checkbox' ? 20 : 240,
        height: newFieldType === 'checkbox' ? 20 : 28,
        value: newFieldType === 'checkbox' ? false : '',
        options,
      };

      const updatedPdf = await addNewFormFields(pdfBytes, [newField]);
      setPdfBytes(updatedPdf);
      await inspectAndLoadForm(updatedPdf);

      setIsAddFieldModalOpen(false);
      setNewFieldName('');
    } catch (err) {
      console.error(err);
      alert('Could not add custom field');
    } finally {
      setIsProcessing(false);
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

  const handleExportCsv = async () => {
    if (!pdfBytes) return;
    const csvContent = await exportFormDataCsv(pdfBytes);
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

  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6 text-foreground">

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-foreground flex items-center gap-2">
            <CheckSquare className="w-6 h-6 text-primary" />
            AcroForms & Fillable PDF Form Builder
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Fill interactive PDF forms, export/import JSON and CSV data, add custom fillable fields, and flatten for safe distribution.
          </p>
        </div>

        {!pdfBytes && (
          <button
            onClick={handleLoadSampleForm}
            disabled={isProcessing}
            className="self-start sm:self-auto flex items-center gap-2 px-3.5 py-1.5 rounded-lg border border-primary/30 bg-primary/10 hover:bg-primary/20 text-primary text-xs font-medium cursor-pointer transition-colors shadow-xs"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Load Sample Form
          </button>
        )}
      </div>

      {!pdfBytes ? (
        <DropZone
          onFilesSelected={handleFileSelect}
          title="Select a PDF form to fill or build"
          subtitle="AcroForms are processed 100% locally with zero server upload"
        />
      ) : (
        <div className="bg-card border border-border rounded-xl p-6 shadow-xs space-y-6">
          <div className="p-4 rounded-xl bg-secondary/40 border border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div>
              <div className="font-semibold text-foreground text-sm">{fileName}</div>
              <div className="text-muted-foreground mt-0.5">
                {fields.length > 0
                  ? `${fields.length} Interactive Form Fields Detected`
                  : 'No standard AcroForms found in this document'}
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <input
                ref={importFileInputRef}
                type="file"
                accept=".json,.csv"
                onChange={handleImportDataFile}
                className="hidden"
              />
              <button
                onClick={() => importFileInputRef.current?.click()}
                className="px-2.5 py-1.5 rounded-lg border border-border bg-card hover:bg-secondary text-foreground text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
                title="Import JSON or CSV to populate form fields"
              >
                <Upload className="w-3.5 h-3.5 text-muted-foreground" />
                <span>Import Data</span>
              </button>

              <button
                onClick={() => setIsAddFieldModalOpen(true)}
                className="px-2.5 py-1.5 rounded-lg border border-primary/30 bg-primary/10 hover:bg-primary/20 text-primary text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Custom Field</span>
              </button>

              <button
                onClick={() => {
                  setPdfBytes(null);
                  setFields([]);
                }}
                className="px-2.5 py-1.5 rounded-lg border border-border text-xs text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors cursor-pointer"
              >
                Change Document
              </button>
            </div>
          </div>

          {fields.length === 0 ? (
            <div className="p-8 text-center space-y-4 border border-dashed border-border rounded-xl bg-secondary/20">
              <CheckSquare className="w-10 h-10 text-muted-foreground mx-auto opacity-50" />
              <div className="space-y-1">
                <h3 className="font-semibold text-base text-foreground">
                  Document has no interactive fields yet
                </h3>
                <p className="text-xs text-muted-foreground max-w-md mx-auto">
                  You can convert this document into an interactive AcroForm by adding template form fields or custom fields.
                </p>
              </div>
              <div className="flex items-center justify-center gap-2">
                <button
                  onClick={handleAddTemplateFormFields}
                  disabled={isProcessing}
                  className="px-4 py-2 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-medium shadow-xs inline-flex items-center gap-2 cursor-pointer transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Template Fields</span>
                </button>
                <button
                  onClick={() => setIsAddFieldModalOpen(true)}
                  className="px-4 py-2 rounded-xl border border-border bg-card hover:bg-secondary text-foreground text-xs font-medium shadow-xs inline-flex items-center gap-2 cursor-pointer transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  <span>Create Custom Field</span>
                </button>
              </div>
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
                      className="p-3.5 rounded-xl border border-border bg-card shadow-xs space-y-1.5"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <label className="font-medium text-foreground font-mono">
                          {field.name}
                        </label>
                        <span className="text-[10px] text-muted-foreground uppercase px-1.5 py-0.5 rounded bg-secondary font-mono">
                          {field.type}
                        </span>
                      </div>

                      {field.type === 'text' && (
                        <input
                          type="text"
                          value={String(currentValue || '')}
                          onChange={(e) => handleValueChange(field.name, e.target.value)}
                          className="w-full px-3 py-1.5 rounded-lg border border-border bg-background text-xs text-foreground outline-none focus:ring-1 focus:ring-primary focus:border-primary"
                        />
                      )}

                      {field.type === 'checkbox' && (
                        <label className="flex items-center gap-2 text-xs text-foreground cursor-pointer pt-1">
                          <input
                            type="checkbox"
                            checked={Boolean(currentValue)}
                            onChange={(e) => handleValueChange(field.name, e.target.checked)}
                            className="w-4 h-4 rounded border-border accent-primary text-primary focus:ring-1 focus:ring-primary cursor-pointer"
                          />
                          <span>Checked</span>
                        </label>
                      )}

                      {field.type === 'dropdown' && (
                        <select
                          value={String(currentValue || '')}
                          onChange={(e) => handleValueChange(field.name, e.target.value)}
                          className="w-full px-3 py-1.5 rounded-lg border border-border bg-background text-xs text-foreground outline-none focus:ring-1 focus:ring-primary focus:border-primary cursor-pointer"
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
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    onClick={handleExportJson}
                    className="px-3 py-1.5 rounded-lg bg-secondary hover:bg-secondary/80 border border-border text-foreground text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <FileCode className="w-3.5 h-3.5 text-blue-500" />
                    <span>Export JSON</span>
                  </button>
                  <button
                    onClick={handleExportCsv}
                    className="px-3 py-1.5 rounded-lg bg-secondary hover:bg-secondary/80 border border-border text-foreground text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-500" />
                    <span>Export CSV</span>
                  </button>
                  <button
                    onClick={handleFlattenForm}
                    disabled={isProcessing}
                    className="px-3 py-1.5 rounded-lg bg-secondary hover:bg-secondary/80 border border-border text-foreground text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
                    title="Convert interactive fields into non-editable standard PDF content"
                  >
                    <Layers className="w-3.5 h-3.5 text-muted-foreground" />
                    <span>Flatten Form</span>
                  </button>
                </div>

                <button
                  onClick={handleSaveFilled}
                  disabled={isProcessing}
                  className="px-4 py-2 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-medium shadow-xs flex items-center gap-2 cursor-pointer transition-colors disabled:opacity-50"
                >
                  <Save className="w-4 h-4" />
                  <span>Save Interactive Form (.pdf)</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Add Custom Field Modal */}
      {isAddFieldModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-card border border-border rounded-2xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="px-5 py-3.5 border-b border-border flex items-center justify-between">
              <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                <Plus className="w-4 h-4 text-primary" />
                Add Interactive Field
              </h3>
              <button
                onClick={() => setIsAddFieldModalOpen(false)}
                className="p-1 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <div>
                <label className="text-[11px] font-medium text-muted-foreground block mb-1">
                  Field Variable Name
                </label>
                <input
                  type="text"
                  value={newFieldName}
                  onChange={(e) => setNewFieldName(e.target.value)}
                  placeholder="e.g. employee_signature_date"
                  className="w-full px-3 py-1.5 rounded-lg border border-border bg-background text-foreground font-mono text-xs"
                />
              </div>

              <div>
                <label className="text-[11px] font-medium text-muted-foreground block mb-1">
                  Field Type
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(['text', 'checkbox', 'dropdown'] as FormFieldType[]).map((type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setNewFieldType(type)}
                      className={`p-2 rounded-lg border text-xs capitalize cursor-pointer font-medium transition-colors ${
                        newFieldType === type
                          ? 'border-primary bg-primary/10 text-primary'
                          : 'border-border bg-background text-muted-foreground hover:bg-secondary'
                      }`}
                    >
                      {type}
                    </button>
                  ))}
                </div>
              </div>

              {newFieldType === 'dropdown' && (
                <div>
                  <label className="text-[11px] font-medium text-muted-foreground block mb-1">
                    Options (comma separated)
                  </label>
                  <input
                    type="text"
                    value={newFieldOptions}
                    onChange={(e) => setNewFieldOptions(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-lg border border-border bg-background text-foreground text-xs"
                  />
                </div>
              )}
            </div>

            <div className="px-5 py-3 border-t border-border bg-secondary/20 flex justify-end gap-2">
              <button
                onClick={() => setIsAddFieldModalOpen(false)}
                className="px-3 py-1.5 rounded-lg border border-border bg-card hover:bg-secondary text-xs text-foreground cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleAddCustomField}
                disabled={!newFieldName.trim() || isProcessing}
                className="px-4 py-1.5 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-medium cursor-pointer shadow-xs disabled:opacity-50"
              >
                Insert Field
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
