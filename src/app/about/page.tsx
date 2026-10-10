import React from 'react';
import { FileText, Cpu, CheckCircle2, Shield, Code2, ExternalLink } from 'lucide-react';

export default function AboutPage() {
  const licenses = [
    { name: 'pdf-lib', version: '1.17.1', license: 'MIT', purpose: 'PDF document manipulation, merging, splitting, form fields, and annotations' },
    { name: 'pdfjs-dist', version: '6.4.x', license: 'Apache-2.0', purpose: 'Mozilla PDF.js multi-page rendering engine, text layer extraction, and font parsing' },
    { name: 'tesseract.js', version: '7.0.x', license: 'Apache-2.0', purpose: 'Pure WebAssembly & Web Worker Optical Character Recognition neural engine' },
    { name: 'node-forge', version: '1.4.x', license: 'BSD-3-Clause', purpose: 'X.509 PKI certificate generation, SHA-256 digest calculation, and RSA cryptographic signing' },
    { name: 'jszip', version: '3.10.x', license: 'MIT / GPLv3 dual', purpose: 'Client-side ZIP packaging for batch exports and multi-image conversion archives' },
    { name: 'zustand', version: '5.0.x', license: 'MIT', purpose: 'Lightweight reactive state management for editor layers, history snapshots, and undo/redo' },
    { name: 'lucide-react', version: '1.55.x', license: 'ISC', purpose: 'Accessible SVG iconography' },
    { name: 'tailwindcss', version: '4.x', license: 'MIT', purpose: 'Modern styling and design token engine' },
    { name: 'Next.js', version: '16.4.x', license: 'MIT', purpose: 'App Router framework with React 19 and Turbopack compiler' },
  ];

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10 text-foreground">
      {/* Header */}
      <div className="space-y-3">
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">
          About OpenPDF Studio
        </h1>
        <p className="text-base text-muted-foreground leading-relaxed">
          OpenPDF Studio is an open-source, desktop-class PDF productivity platform built to deliver Acrobat-level workflows without subscriptions, paid API dependencies, or privacy compromises.
        </p>
      </div>

      {/* Technical Architecture */}
      <div className="p-6 rounded-3xl border border-border bg-card space-y-4 shadow-sm">
        <h2 className="text-lg font-bold flex items-center gap-2">
          <Cpu className="w-5 h-5 text-blue-500" />
          <span>Technical Architecture</span>
        </h2>
        <p className="text-xs text-muted-foreground leading-relaxed">
          OpenPDF Studio separates document processing into strict isolation tiers:
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 text-xs">
          <div className="p-4 rounded-2xl bg-secondary/40 border border-border space-y-2">
            <span className="font-semibold text-foreground block">Client Tier (Browser Primary)</span>
            <p className="text-muted-foreground">
              Handles 95%+ of everyday PDF tasks directly in user memory: viewer, merge, split, reorder, rotate, delete, annotations, text overlays, form filling, signatures, true redaction, and local OCR.
            </p>
          </div>
          <div className="p-4 rounded-2xl bg-secondary/40 border border-border space-y-2">
            <span className="font-semibold text-foreground block">Isolated Container Tier (Optional)</span>
            <p className="text-muted-foreground">
              Provides containerized headless LibreOffice, Ghostscript, and qpdf workers for server deployments when batch office document conversion (DOCX/PPTX) is requested.
            </p>
          </div>
        </div>
      </div>

      {/* Dependency License Inventory */}
      <div className="space-y-4">
        <div>
          <h2 className="text-lg font-bold flex items-center gap-2">
            <Code2 className="w-5 h-5 text-indigo-500" />
            <span>Dependency License Inventory</span>
          </h2>
          <p className="text-xs text-muted-foreground mt-1">
            Every library in OpenPDF Studio is vetted to ensure permissive licensing without commercial or subscription restrictions.
          </p>
        </div>

        <div className="border border-border rounded-2xl overflow-hidden bg-card">
          <table className="w-full text-left text-xs">
            <thead className="bg-secondary/60 text-muted-foreground font-semibold border-b border-border">
              <tr>
                <th className="p-3">Package</th>
                <th className="p-3">License</th>
                <th className="p-3">Role & Purpose</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {licenses.map((item) => (
                <tr key={item.name} className="hover:bg-secondary/20">
                  <td className="p-3 font-semibold text-foreground font-mono">{item.name}</td>
                  <td className="p-3">
                    <span className="px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 font-mono text-[11px] font-semibold">
                      {item.license}
                    </span>
                  </td>
                  <td className="p-3 text-muted-foreground">{item.purpose}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Attribution Notice */}
      <div className="p-6 rounded-3xl border border-border bg-secondary/30 space-y-2 text-xs text-muted-foreground">
        <h3 className="font-semibold text-foreground">Third-Party Attribution</h3>
        <p>
          OpenPDF Studio acknowledges the outstanding contributions of the PDF.js team at Mozilla, Hopding (pdf-lib), Naptha (Tesseract.js), Digital Bazaar (node-forge), and Stuk (JSZip).
        </p>
      </div>
    </div>
  );
}
