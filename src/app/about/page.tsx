'use client';

import React from 'react';
import Link from 'next/link';
import {
  ShieldCheck,
  Cpu,
  Code2,
  FileText,
  HelpCircle,
  Lock,
  Layers,
  Sparkles,
  Zap,
  ArrowLeft,
} from 'lucide-react';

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

  const helpTopics = [
    {
      title: 'How does client-side privacy work?',
      icon: Lock,
      content:
        'When you drop or select a document in Open PDF, your browser reads the binary bytes directly into device RAM. Zero bytes are uploaded to remote cloud servers or third-party databases.',
    },
    {
      title: 'How do electronic signatures work?',
      icon: FileText,
      content:
        'You can draw, type, or upload an image signature in the Editor or Sign Hub. For legal compliance, Open PDF also supports generating X.509 cryptographic digital certificates with RSA-2048 keys and SHA-256 hashing.',
    },
    {
      title: 'What is True Irreversible Redaction?',
      icon: ShieldCheck,
      content:
        'Unlike basic black highlight overlays that can be undone, True Redaction completely replaces the target pixel and vector bounding box with solid black rectangles, sanitizing sensitive metadata prior to file export.',
    },
  ];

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
          Help & Documentation
        </h1>
        <p className="text-xs text-muted-foreground mt-0.5">
          User guides, privacy specifications, technical architecture, and open-source licenses for Open PDF.
        </p>
      </div>

      {/* Frequently Asked Questions / Guides */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <HelpCircle className="w-4 h-4 text-primary" />
          <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Quick Guides & FAQ
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {helpTopics.map((topic) => {
            const Icon = topic.icon;
            return (
              <div
                key={topic.title}
                className="p-4 rounded-lg bg-card border border-border shadow-2xs space-y-2 flex flex-col justify-between"
              >
                <div className="space-y-2">
                  <div className="w-7 h-7 rounded-md bg-secondary flex items-center justify-center text-primary">
                    <Icon className="w-3.5 h-3.5" />
                  </div>
                  <h3 className="font-medium text-xs text-foreground leading-snug">
                    {topic.title}
                  </h3>
                  <p className="text-[11px] text-muted-foreground leading-relaxed">
                    {topic.content}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Technical Architecture */}
      <div className="bg-card border border-border rounded-lg p-6 shadow-2xs space-y-4">
        <div className="flex items-center gap-2">
          <Cpu className="w-4 h-4 text-primary" />
          <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Technical Architecture
          </h2>
        </div>
        <p className="text-xs text-muted-foreground leading-relaxed">
          Open PDF is engineered with strict client-first isolation tiers to eliminate cloud dependency:
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="p-4 rounded-md bg-secondary/40 border border-border space-y-1.5">
            <span className="font-medium text-xs text-foreground block">Client Tier (In-Browser Execution)</span>
            <p className="text-[11px] text-muted-foreground leading-relaxed">
              Handles viewing, page reordering, merging, splitting, annotations, forms, cryptographic signing, and local WebAssembly OCR inside your browser without network transfer.
            </p>
          </div>
          <div className="p-4 rounded-md bg-secondary/40 border border-border space-y-1.5">
            <span className="font-medium text-xs text-foreground block">Local Cache & Storage Tier</span>
            <p className="text-[11px] text-muted-foreground leading-relaxed">
              Maintains temporary in-memory document state with zero persistent local tracking. Sessions can be purged anytime in Settings.
            </p>
          </div>
        </div>
      </div>

      {/* Dependency License Inventory */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <Code2 className="w-4 h-4 text-primary" />
          <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Dependency License Inventory
          </h2>
        </div>

        <div className="border border-border rounded-lg overflow-hidden bg-card shadow-2xs">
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
                <tr key={item.name} className="hover:bg-secondary/20 transition-colors">
                  <td className="p-3 font-medium text-foreground font-mono text-[11px]">{item.name}</td>
                  <td className="p-3">
                    <span className="px-2 py-0.5 rounded bg-accent text-primary font-mono text-[10px] font-medium border border-border">
                      {item.license}
                    </span>
                  </td>
                  <td className="p-3 text-[11px] text-muted-foreground">{item.purpose}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Attribution Notice */}
      <div className="p-4 rounded-lg border border-border bg-card shadow-2xs space-y-1 text-xs text-muted-foreground">
        <h3 className="font-medium text-foreground text-xs">Third-Party Attribution</h3>
        <p className="text-[11px] text-muted-foreground leading-relaxed">
          Open PDF acknowledges the outstanding contributions of the PDF.js team at Mozilla, Hopding (pdf-lib), Naptha (Tesseract.js), Digital Bazaar (node-forge), and Stuk (JSZip).
        </p>
      </div>
    </div>
  );
}
