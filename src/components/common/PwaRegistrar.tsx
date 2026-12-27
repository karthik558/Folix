'use client';

import React, { useEffect, useState } from 'react';
import { WifiOff, X } from 'lucide-react';

export function PwaRegistrar() {
  const [showOfflineNotice, setShowOfflineNotice] = useState(false);

  useEffect(() => {
    if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production') {
      // Hydration can finish after the window load event.
      navigator.serviceWorker.register('/sw.js').catch(error => {
        console.warn('Folix service worker registration failed', error);
      });
    }
    const online = () => setShowOfflineNotice(false);
    const offline = () => setShowOfflineNotice(true);
    window.addEventListener('online', online);
    window.addEventListener('offline', offline);
    return () => {
      window.removeEventListener('online', online);
      window.removeEventListener('offline', offline);
    };
  }, []);

  if (!showOfflineNotice) return null;
  return (
    <div className="fixed bottom-20 right-4 z-50 flex items-center gap-3 px-4 py-2.5 bg-card/95 backdrop-blur-md border border-amber-500/40 text-amber-500 rounded-lg shadow-xl animate-in slide-in-from-bottom duration-300">
      <WifiOff className="w-4 h-4 shrink-0 text-amber-500" />
      <div className="text-xs">
        <span className="font-semibold text-foreground">Offline Mode Active</span>
        <p className="text-[11px] text-muted-foreground">Some tools may need a connection to load.</p>
      </div>
      <button
        aria-label="Dismiss offline notice"
        onClick={() => setShowOfflineNotice(false)}
        className="p-1 rounded hover:bg-secondary/60 text-muted-foreground hover:text-foreground ml-2"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
