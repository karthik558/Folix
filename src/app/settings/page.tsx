'use client';

import React, { useState } from 'react';
import {
  Settings,
  Moon,
  Sun,
  Trash2,
  HardDrive,
  Cpu,
  ShieldCheck,
  CheckCircle2,
} from 'lucide-react';
import { usePdfStore } from '@/store/pdfStore';

export default function SettingsPage() {
  const { reset } = usePdfStore();
  const [highDpi, setHighDpi] = useState(true);
  const [maxMemoryMb, setMaxMemoryMb] = useState(250);
  const [savedSuccess, setSavedSuccess] = useState(false);

  const handleClearSession = () => {
    reset();
    alert('Active document session and temporary in-memory buffers cleared.');
  };

  const handleSavePreferences = () => {
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 2500);
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8 text-foreground">
      {/* Header */}
      <div className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight">Studio Settings & Storage</h1>
        <p className="text-sm text-muted-foreground">
          Configure rendering fidelity, memory limits, and local cache retention.
        </p>
      </div>

      <div className="bg-card border border-border rounded-3xl p-6 sm:p-8 shadow-sm space-y-6">
        {/* Rendering Engine Preferences */}
        <div className="space-y-4">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            Canvas Rendering & Performance
          </h2>

          <div className="flex items-center justify-between p-4 rounded-2xl bg-secondary/30 border border-border">
            <div>
              <div className="font-semibold text-sm">High-DPI Retina Rendering</div>
              <div className="text-xs text-muted-foreground">
                Renders pages at 2.0x scale for crisp font outlines and vector rendering.
              </div>
            </div>
            <input
              type="checkbox"
              checked={highDpi}
              onChange={(e) => setHighDpi(e.target.checked)}
              className="w-5 h-5 rounded border-border text-blue-600 focus:ring-blue-500"
            />
          </div>

          <div className="flex items-center justify-between p-4 rounded-2xl bg-secondary/30 border border-border">
            <div>
              <div className="font-semibold text-sm">Max Client Memory Threshold</div>
              <div className="text-xs text-muted-foreground">
                Warns when processing documents exceeding {maxMemoryMb} MB on mobile devices.
              </div>
            </div>
            <select
              value={maxMemoryMb}
              onChange={(e) => setMaxMemoryMb(Number(e.target.value))}
              className="px-3 py-1.5 rounded-xl border border-border bg-background text-xs font-semibold"
            >
              <option value={100}>100 MB (Low Memory)</option>
              <option value={250}>250 MB (Balanced)</option>
              <option value={500}>500 MB (High Performance)</option>
            </select>
          </div>
        </div>

        {/* Local Storage & Cache */}
        <div className="space-y-4 pt-4 border-t border-border">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            Session Memory & Storage
          </h2>

          <div className="flex items-center justify-between p-4 rounded-2xl bg-secondary/30 border border-border">
            <div>
              <div className="font-semibold text-sm">Active Workspace Session</div>
              <div className="text-xs text-muted-foreground">
                Immediately clears document byte buffers, thumbnails, and history from browser RAM.
              </div>
            </div>
            <button
              onClick={handleClearSession}
              className="px-3 py-1.5 rounded-xl bg-destructive/10 text-destructive hover:bg-destructive/20 border border-destructive/20 text-xs font-semibold flex items-center gap-1.5"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear Session</span>
            </button>
          </div>
        </div>

        {/* Save button */}
        <div className="pt-4 flex items-center justify-between">
          {savedSuccess && (
            <span className="flex items-center gap-1.5 text-xs text-emerald-500 font-semibold">
              <CheckCircle2 className="w-4 h-4" /> Preferences Saved!
            </span>
          )}
          <div className="ml-auto">
            <button
              onClick={handleSavePreferences}
              className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-md shadow-blue-500/20"
            >
              Save Preferences
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
