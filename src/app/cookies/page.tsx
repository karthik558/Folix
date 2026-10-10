'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowLeft, Cookie, ShieldCheck, Database, Check } from 'lucide-react';

export default function CookiesPage() {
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
          Cookies Policy
        </h1>
        <p className="text-xs text-muted-foreground mt-0.5">
          How Open PDF respects your privacy with zero tracking cookies and zero behavioral telemetry.
        </p>
      </div>

      {/* Policy Cards */}
      <div className="space-y-4">
        <div className="p-5 rounded-lg border border-border bg-card shadow-2xs space-y-2">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-md bg-secondary flex items-center justify-center text-primary">
              <Cookie className="w-4 h-4" />
            </div>
            <h2 className="font-medium text-xs text-foreground">Zero Tracking or Third-Party Cookies</h2>
          </div>
          <p className="text-[11px] text-muted-foreground leading-relaxed">
            Open PDF does not set any marketing, advertising, cross-site tracking, or analytics cookies. We believe document utilities should never monetize or profile user behavior.
          </p>
        </div>

        <div className="p-5 rounded-lg border border-border bg-card shadow-2xs space-y-2">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-md bg-secondary flex items-center justify-center text-primary">
              <Database className="w-4 h-4" />
            </div>
            <h2 className="font-medium text-xs text-foreground">Local Browser Storage</h2>
          </div>
          <p className="text-[11px] text-muted-foreground leading-relaxed">
            We use your browser&apos;s standard <code className="px-1 py-0.5 rounded bg-secondary font-mono text-[10px]">localStorage</code> and ephemeral memory strictly for user-initiated preferences:
          </p>
          <ul className="space-y-1.5 text-[11px] text-muted-foreground list-disc pl-5 pt-1">
            <li>Light / Dark theme preference.</li>
            <li>Recent document names and metadata (stored solely on your device).</li>
            <li>Rendering fidelity preferences (such as high-DPI retina rendering).</li>
          </ul>
        </div>

        <div className="p-5 rounded-lg border border-border bg-card shadow-2xs space-y-2">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-md bg-secondary flex items-center justify-center text-primary">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <h2 className="font-medium text-xs text-foreground">Managing Your Local Storage</h2>
          </div>
          <p className="text-[11px] text-muted-foreground leading-relaxed">
            You can clear all stored workspace data and preferences at any time by navigating to <Link href="/settings" className="text-primary hover:underline">Settings</Link> and clicking &ldquo;Clear Session&rdquo;, or via your browser&apos;s standard &ldquo;Clear Site Data&rdquo; button.
          </p>
        </div>
      </div>
    </div>
  );
}
