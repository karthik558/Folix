import React from 'react';
import { ShieldCheck, Lock, Cpu, EyeOff, ServerOff, DatabaseZap, CheckCircle2 } from 'lucide-react';

export default function PrivacyPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10 text-foreground">
      {/* Hero */}
      <div className="space-y-3">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border border-emerald-500/20">
          <ShieldCheck className="w-4 h-4" />
          <span>Zero Server Upload Guarantee</span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">
          OpenPDF Studio Privacy Manifesto
        </h1>
        <p className="text-base text-muted-foreground leading-relaxed">
          OpenPDF Studio was engineered from the ground up on a fundamental principle:
          <strong> Your documents are your private property. They never leave your device.</strong>
        </p>
      </div>

      {/* Core Privacy Pillars */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="p-6 rounded-3xl border border-border bg-card space-y-3 shadow-sm">
          <div className="w-10 h-10 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
            <ServerOff className="w-5 h-5" />
          </div>
          <h3 className="font-semibold text-base">Client-Side Architecture</h3>
          <p className="text-xs text-muted-foreground leading-relaxed">
            All PDF rendering, merging, splitting, compression, annotations, forms, and redactions execute exclusively inside your web browser via WebAssembly and Web Workers.
          </p>
        </div>

        <div className="p-6 rounded-3xl border border-border bg-card space-y-3 shadow-sm">
          <div className="w-10 h-10 rounded-2xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center">
            <Cpu className="w-5 h-5" />
          </div>
          <h3 className="font-semibold text-base">Local AI & OCR</h3>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Optical Character Recognition uses client-side neural network models via Tesseract.js. No third-party AI APIs or cloud models receive your scanned documents.
          </p>
        </div>

        <div className="p-6 rounded-3xl border border-border bg-card space-y-3 shadow-sm">
          <div className="w-10 h-10 rounded-2xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
            <Lock className="w-5 h-5" />
          </div>
          <h3 className="font-semibold text-base">Local Cryptographic Keys</h3>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Digital signing uses in-memory Web Crypto and node-forge. RSA 2048-bit keypairs are generated and destroyed strictly in browser RAM. Zero private keys are ever transmitted.
          </p>
        </div>

        <div className="p-6 rounded-3xl border border-border bg-card space-y-3 shadow-sm">
          <div className="w-10 h-10 rounded-2xl bg-red-500/10 text-red-600 dark:text-red-400 flex items-center justify-center">
            <EyeOff className="w-5 h-5" />
          </div>
          <h3 className="font-semibold text-base">True Irreversible Redaction</h3>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Our True Redaction engine purges underlying vector text streams and font glyphs permanently. Content cannot be recovered by text extraction, inspection, or decompilation.
          </p>
        </div>
      </div>

      {/* Threat Model & Limits */}
      <div className="p-6 rounded-3xl border border-border bg-secondary/30 space-y-4 text-xs leading-relaxed">
        <h3 className="text-sm font-semibold uppercase tracking-wider text-foreground">
          Threat Model & Operational Boundaries
        </h3>
        <p className="text-muted-foreground">
          Because OpenPDF Studio runs in the user agent, security boundaries follow browser sandboxing:
        </p>
        <ul className="space-y-2 text-muted-foreground list-disc pl-5">
          <li>
            <strong>Ephemeral Memory:</strong> Closing your browser tab immediately frees memory and destroys any in-memory document buffers, temporary rasterizations, and unsaved changes.
          </li>
          <li>
            <strong>Browser Sandboxing:</strong> The application does not read or touch any file on your computer without an explicit file picker action initiated by you.
          </li>
          <li>
            <strong>Zero Telemetry:</strong> No analytics pixels, telemetry trackers, or marketing beacons are bundled or executed.
          </li>
        </ul>
      </div>
    </div>
  );
}
