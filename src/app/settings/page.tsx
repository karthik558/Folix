'use client';

import { showNotice } from '@/components/common/AppDialog';
import { Dropdown } from '@/components/common/Dropdown';
import React, { useState } from 'react';
import { preferenceKey, readPreferences } from '@/lib/preferences';
import {
  Trash2,
  CheckCircle2,
  Sliders,
  HardDrive,
  Cpu,
} from 'lucide-react';
import { usePdfStore } from '@/store/pdfStore';

export default function SettingsPage() {
  const { reset } = usePdfStore();
  const [highDpi, setHighDpi] = useState(true);
  const [maxMemoryMb, setMaxMemoryMb] = useState(250);
  const [savedSuccess, setSavedSuccess] = useState(false);

  React.useEffect(() => {
    const settings = readPreferences();
    setHighDpi(settings.highDpi);
    setMaxMemoryMb(settings.maxMemoryMb);
  }, []);

  const handleClearSession = () => {
    reset();
    showNotice('Active document session and temporary in-memory buffers cleared.');
  };

  const handleSavePreferences = () => {
    try {
      localStorage.setItem(preferenceKey, JSON.stringify({ highDpi, maxMemoryMb }));
    } catch {
      showNotice('Browser storage is unavailable. Settings could not be saved.');
      return;
    }
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 2500);
  };

  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6 text-foreground">

      {/* Header */}
      <div className="pb-4 border-b border-border">
        <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-foreground">
          Settings
        </h1>
        <p className="text-xs text-muted-foreground mt-0.5">
          Manage rendering fidelity, local client memory limits, and workspace cache.
        </p>
      </div>

      <div className="bg-card border border-border rounded-lg p-6 shadow-2xs space-y-6">
        {/* Rendering Engine Preferences */}
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Cpu className="w-4 h-4 text-primary" />
            <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Canvas Rendering & Performance
            </h2>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between p-4 rounded-md bg-secondary/40 border border-border">
              <div>
                <div className="font-medium text-xs text-foreground">High-DPI Retina Rendering</div>
                <div className="text-[11px] text-muted-foreground mt-0.5">
                  Renders pages at 2.0x scale for crisp font outlines and vector clarity.
                </div>
              </div>
              <input
                type="checkbox"
                checked={highDpi}
                onChange={(e) => setHighDpi(e.target.checked)}
                className="w-4 h-4 rounded border-border accent-primary cursor-pointer text-primary focus:ring-1 focus:ring-primary"
              />
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between p-4 rounded-md bg-secondary/40 border border-border">
              <div>
                <div className="font-medium text-xs text-foreground">Large upload warning</div>
                <div className="text-[11px] text-muted-foreground mt-0.5">
                  Ask before loading more than {maxMemoryMb} MB through a drop zone.
                </div>
              </div>
              <Dropdown
                label="Large upload warning"
                value={maxMemoryMb}
                onValueChange={(value) => setMaxMemoryMb(Number(value))}
                className="px-3 py-1.5 rounded-md border border-border bg-background text-xs font-medium text-foreground outline-none focus:ring-1 focus:ring-primary focus:border-primary"
                options={[
                  { value: "100", label: "100 MB (Low Memory)" },
                  { value: "250", label: "250 MB (Balanced)" },
                  { value: "500", label: "500 MB (High Performance)" },
                ]}
              />
            </div>
          </div>
        </div>

        {/* Local Storage & Cache */}
        <div className="space-y-3 pt-4 border-t border-border">
          <div className="flex items-center gap-2">
            <HardDrive className="w-4 h-4 text-primary" />
            <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Session Memory & Storage
            </h2>
          </div>

          <div className="flex items-center justify-between p-4 rounded-md bg-secondary/40 border border-border">
            <div>
              <div className="font-medium text-xs text-foreground">Active PDF session</div>
              <div className="text-[11px] text-muted-foreground mt-0.5">
                Clear the active PDF, thumbnails and undo history. Recent files stay on this device.
              </div>
            </div>
            <button
              onClick={handleClearSession}
              className="px-3 py-1.5 rounded-md bg-destructive/10 text-destructive hover:bg-destructive/20 border border-destructive/20 text-xs font-medium flex items-center gap-1.5 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear Session</span>
            </button>
          </div>
        </div>

        {/* Save button */}
        <div className="pt-4 border-t border-border flex items-center justify-between">
          {savedSuccess && (
            <span className="flex items-center gap-1.5 text-xs text-primary font-medium">
              <CheckCircle2 className="w-4 h-4 text-primary" /> Preferences Saved!
            </span>
          )}
          <div className="ml-auto">
            <button
              onClick={handleSavePreferences}
              className="px-4 py-2 rounded-md bg-primary hover:bg-primary-hover text-white text-xs font-medium shadow-2xs transition-colors"
            >
              Save Preferences
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
