'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowLeft, ShieldCheck, Lock, Cpu, EyeOff, ServerOff } from 'lucide-react';

export default function PrivacyPage() {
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
          Privacy Policy
        </h1>
        <p className="text-xs text-muted-foreground mt-0.5">
          Open PDF is built on one inviolable principle: your documents are processed strictly in your browser and never leave your device.
        </p>
      </div>

      {/* Core Privacy Pillars */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="p-5 rounded-lg border border-border bg-card space-y-2 shadow-2xs">
          <div className="w-8 h-8 rounded-md bg-secondary flex items-center justify-center text-primary">
            <ServerOff className="w-4 h-4" />
          </div>
          <h2 className="font-medium text-xs text-foreground">Client-Side Architecture</h2>
          <p className="text-[11px] text-muted-foreground leading-relaxed">
            All PDF rendering, merging, splitting, compression, annotations, forms, and redactions execute exclusively inside your web browser via WebAssembly and Web Workers.
          </p>
        </div>

        <div className="p-5 rounded-lg border border-border bg-card space-y-2 shadow-2xs">
          <div className="w-8 h-8 rounded-md bg-secondary flex items-center justify-center text-primary">
            <Cpu className="w-4 h-4" />
          </div>
          <h2 className="font-medium text-xs text-foreground">Local OCR & Processing</h2>
          <p className="text-[11px] text-muted-foreground leading-relaxed">
            Optical Character Recognition uses client-side neural network models via Tesseract.js. No third-party AI APIs or cloud services receive your scanned documents.
          </p>
        </div>

        <div className="p-5 rounded-lg border border-border bg-card space-y-2 shadow-2xs">
          <div className="w-8 h-8 rounded-md bg-secondary flex items-center justify-center text-primary">
            <Lock className="w-4 h-4" />
          </div>
          <h2 className="font-medium text-xs text-foreground">Local Cryptographic Keys</h2>
          <p className="text-[11px] text-muted-foreground leading-relaxed">
            Digital signing uses in-memory Web Crypto and node-forge. RSA 2048-bit keypairs are generated and destroyed strictly in browser RAM. Zero private keys are ever transmitted.
          </p>
        </div>

        <div className="p-5 rounded-lg border border-border bg-card space-y-2 shadow-2xs">
          <div className="w-8 h-8 rounded-md bg-secondary flex items-center justify-center text-primary">
            <EyeOff className="w-4 h-4" />
          </div>
          <h2 className="font-medium text-xs text-foreground">True Irreversible Redaction</h2>
          <p className="text-[11px] text-muted-foreground leading-relaxed">
            Our True Redaction engine purges underlying vector text streams and font glyphs permanently. Content cannot be recovered by text extraction, inspection, or decompilation.
          </p>
        </div>
      </div>

      {/* Threat Model & Limits */}
      <div className="p-5 rounded-lg border border-border bg-card shadow-2xs space-y-3 text-xs leading-relaxed">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Threat Model & Operational Boundaries
        </h3>
        <p className="text-[11px] text-muted-foreground">
          Because Open PDF runs entirely in your local user agent, security boundaries follow browser sandboxing:
        </p>
        <ul className="space-y-1.5 text-[11px] text-muted-foreground list-disc pl-5">
          <li>
            <strong className="text-foreground">Ephemeral Memory:</strong> Closing your browser tab immediately frees memory and destroys any in-memory document buffers, temporary rasterizations, and unsaved changes.
          </li>
          <li>
            <strong className="text-foreground">Browser Sandboxing:</strong> The application does not read or touch any file on your computer without an explicit file picker action initiated by you.
          </li>
          <li>
            <strong className="text-foreground">Zero Telemetry:</strong> No analytics pixels, telemetry trackers, or marketing beacons are bundled or executed.
          </li>
        </ul>
      </div>
    </div>
  );
}
