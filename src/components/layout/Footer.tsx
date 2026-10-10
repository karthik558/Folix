'use client';

import React from 'react';
import Link from 'next/link';
import { FileText, ShieldCheck, Heart, Code2, Cpu, Lock } from 'lucide-react';

export function Footer() {
  return (
    <footer className="border-t border-border bg-card/50 text-muted-foreground transition-colors no-print">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          {/* Brand Info */}
          <div className="space-y-3 md:col-span-1">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-md bg-[#C56848] flex items-center justify-center text-white">
                <FileText className="w-4 h-4" />
              </div>
              <span className="font-semibold text-sm text-foreground">Open PDF</span>
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Professional-grade, desktop-class PDF productivity application. Free, open-source, and 100% privacy-first with local in-browser processing.
            </p>
            <div className="flex items-center gap-2 text-xs text-emerald-500 font-medium">
              <ShieldCheck className="w-4 h-4" />
              <span>Zero server upload by default</span>
            </div>
          </div>

          {/* Quick Tools */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground mb-3">
              Core Tools
            </h3>
            <ul className="space-y-2 text-xs">
              <li>
                <Link href="/tools/merge-pdf" className="hover:text-foreground transition-colors">
                  Merge PDF
                </Link>
              </li>
              <li>
                <Link href="/tools/split-pdf" className="hover:text-foreground transition-colors">
                  Split & Extract
                </Link>
              </li>
              <li>
                <Link href="/organize" className="hover:text-foreground transition-colors">
                  Page Organizer
                </Link>
              </li>
              <li>
                <Link href="/editor" className="hover:text-foreground transition-colors">
                  Studio Editor
                </Link>
              </li>
              <li>
                <Link href="/tools/compress-pdf" className="hover:text-foreground transition-colors">
                  Compress & Optimize
                </Link>
              </li>
            </ul>
          </div>

          {/* Security & Advanced */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground mb-3">
              Security & Pro
            </h3>
            <ul className="space-y-2 text-xs">
              <li>
                <Link href="/sign" className="hover:text-foreground transition-colors">
                  Sign & Digital Certificates
                </Link>
              </li>
              <li>
                <Link href="/tools/redact-pdf" className="hover:text-foreground transition-colors">
                  True Irreversible Redaction
                </Link>
              </li>
              <li>
                <Link href="/ocr" className="hover:text-foreground transition-colors">
                  Client-Side OCR
                </Link>
              </li>
              <li>
                <Link href="/forms" className="hover:text-foreground transition-colors">
                  AcroForms Hub
                </Link>
              </li>
              <li>
                <Link href="/batch" className="hover:text-foreground transition-colors">
                  Batch Processing
                </Link>
              </li>
            </ul>
          </div>

          {/* Transparency & Legal */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground mb-3">
              Studio & Compliance
            </h3>
            <ul className="space-y-2 text-xs">
              <li>
                <Link href="/privacy" className="hover:text-foreground transition-colors">
                  Privacy Manifesto
                </Link>
              </li>
              <li>
                <Link href="/about" className="hover:text-foreground transition-colors">
                  Architecture & Licenses
                </Link>
              </li>
              <li>
                <Link href="/settings" className="hover:text-foreground transition-colors">
                  Settings & Storage
                </Link>
              </li>
              <li>
                <Link href="/tools/inspect-pdf" className="hover:text-foreground transition-colors">
                  Accessibility & PDF/A Audit
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="pt-8 mt-8 border-t border-border flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
          <p>© {new Date().getFullYear()} OpenPDF Studio. Released under permissive Open Source licenses.</p>
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <Cpu className="w-3.5 h-3.5 text-blue-500" />
              <span>WebAssembly & Web Workers</span>
            </span>
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <Lock className="w-3.5 h-3.5 text-emerald-500" />
              <span>Local In-Memory Execution</span>
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
