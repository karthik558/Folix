'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowLeft, FileCheck, Scale, ShieldAlert, Cpu } from 'lucide-react';

export default function TermsPage() {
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
          Terms of Service
        </h1>
        <p className="text-xs text-muted-foreground mt-0.5">
          General terms, permissive licensing, and client-side operating guidelines for Open PDF.
        </p>
      </div>

      {/* Terms Cards */}
      <div className="space-y-4">
        <div className="p-5 rounded-lg border border-border bg-card shadow-2xs space-y-2">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-md bg-secondary flex items-center justify-center text-primary">
              <FileCheck className="w-4 h-4" />
            </div>
            <h2 className="font-medium text-xs text-foreground">1. Permissive Open-Source Licensing</h2>
          </div>
          <p className="text-[11px] text-muted-foreground leading-relaxed">
            Open PDF is provided under permissive open-source licenses. You are free to view, edit, modify, merge, split, annotate, and export PDF documents for personal, educational, or commercial purposes.
          </p>
        </div>

        <div className="p-5 rounded-lg border border-border bg-card shadow-2xs space-y-2">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-md bg-secondary flex items-center justify-center text-primary">
              <Cpu className="w-4 h-4" />
            </div>
            <h2 className="font-medium text-xs text-foreground">2. Client-Side Execution</h2>
          </div>
          <p className="text-[11px] text-muted-foreground leading-relaxed">
            All document operations execute directly on your hardware inside your browser engine. Open PDF does not host, store, replicate, or index any documents processed through the application.
          </p>
        </div>

        <div className="p-5 rounded-lg border border-border bg-card shadow-2xs space-y-2">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-md bg-secondary flex items-center justify-center text-primary">
              <Scale className="w-4 h-4" />
            </div>
            <h2 className="font-medium text-xs text-foreground">3. User Responsibility & Compliance</h2>
          </div>
          <p className="text-[11px] text-muted-foreground leading-relaxed">
            You retain 100% ownership and copyright of all documents you process. You are solely responsible for ensuring you possess legal rights to inspect, annotate, sign, or redact documents you load into Open PDF.
          </p>
        </div>

        <div className="p-5 rounded-lg border border-border bg-card shadow-2xs space-y-2">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-md bg-secondary flex items-center justify-center text-primary">
              <ShieldAlert className="w-4 h-4" />
            </div>
            <h2 className="font-medium text-xs text-foreground">4. Disclaimer of Warranties</h2>
          </div>
          <p className="text-[11px] text-muted-foreground leading-relaxed">
            The software is provided &ldquo;as is&rdquo;, without warranty of any kind, express or implied. In no event shall the authors or contributors be liable for any claim, damages, or other liability arising from the use of the software.
          </p>
        </div>
      </div>
    </div>
  );
}
