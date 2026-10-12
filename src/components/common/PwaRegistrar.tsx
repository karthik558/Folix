'use client';

import React, { useEffect, useState } from 'react';
import { Download, WifiOff, X, CheckCircle2 } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function PwaRegistrar() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstallable, setIsInstallable] = useState(false);
  const [isDismissed, setIsDismissed] = useState(false);
  const [isOffline, setIsOffline] = useState(false);
  const [showOfflineNotice, setShowOfflineNotice] = useState(false);
  const [isInstalled, setIsInstalled] = useState(false);

  useEffect(() => {
    // 1. Service Worker Registration
    if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
      const isLocalDev =
        process.env.NODE_ENV !== 'production' ||
        window.location.hostname === 'localhost' ||
        window.location.hostname === '127.0.0.1' ||
        window.location.hostname === '[::1]';

      if (isLocalDev) {
        // Automatically unregister service workers and clear cache in development
        // to prevent stale HTML hydration mismatches.
        navigator.serviceWorker.getRegistrations().then((registrations) => {
          for (const reg of registrations) {
            reg.unregister();
          }
        });
        if ('caches' in window) {
          caches.keys().then((keys) => {
            for (const key of keys) {
              caches.delete(key);
            }
          });
        }
      } else {
        window.addEventListener('load', () => {
          navigator.serviceWorker
            .register('/sw.js')
            .then((registration) => {
              console.log('Folix ServiceWorker registered with scope:', registration.scope);
            })
            .catch((error) => {
              console.warn('Folix ServiceWorker registration failed:', error);
            });
        });
      }
    }

    // 2. Install Prompt Listener
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setIsInstallable(true);
      (window as any).__folix_pwa_prompt = e;
      window.dispatchEvent(new CustomEvent('folix-pwa-ready'));
    };

    // 3. App Installed Listener
    const handleAppInstalled = () => {
      setIsInstalled(true);
      setIsInstallable(false);
      setDeferredPrompt(null);
    };

    // 4. Online / Offline Listener
    const handleOnline = () => {
      setIsOffline(false);
      setShowOfflineNotice(false);
    };
    const handleOffline = () => {
      setIsOffline(true);
      setShowOfflineNotice(true);
    };

    if (typeof window !== 'undefined') {
      setIsOffline(!navigator.onLine);
      window.addEventListener('beforeinstallprompt', handleBeforeInstall);
      window.addEventListener('appinstalled', handleAppInstalled);
      window.addEventListener('online', handleOnline);
      window.addEventListener('offline', handleOffline);
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleAppInstalled);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setIsInstallable(false);
        setIsInstalled(true);
      }
      setDeferredPrompt(null);
    } catch (err) {
      console.warn('Install prompt error:', err);
    }
  };

  return (
    <>
      {/* Offline Toast */}
      {showOfflineNotice && (
        <div className="fixed bottom-20 right-4 z-50 flex items-center gap-3 px-4 py-2.5 bg-card/95 backdrop-blur-md border border-amber-500/40 text-amber-500 rounded-lg shadow-xl animate-in slide-in-from-bottom duration-300">
          <WifiOff className="w-4 h-4 shrink-0 text-amber-500" />
          <div className="text-xs">
            <span className="font-semibold text-foreground">Offline Mode Active</span>
            <p className="text-[11px] text-muted-foreground">Folix works 100% locally with zero server dependence.</p>
          </div>
          <button
            onClick={() => setShowOfflineNotice(false)}
            className="p-1 rounded hover:bg-secondary/60 text-muted-foreground hover:text-foreground ml-2"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Sleek Bottom-Right Desktop PWA Install Notification */}
      {isInstallable && !isDismissed && (
        <div className="fixed bottom-4 right-4 z-50 max-w-sm flex items-center justify-between gap-3 p-3.5 rounded-lg bg-card border border-primary/30 shadow-2xl backdrop-blur-md animate-in slide-in-from-bottom duration-300">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-md bg-primary/10 flex items-center justify-center shrink-0">
              <Download className="w-4 h-4 text-primary" />
            </div>
            <div>
              <div className="text-xs font-semibold text-foreground">Install Folix Desktop App</div>
              <div className="text-[11px] text-muted-foreground">Native offline access, dock icon & fast shortcuts</div>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={handleInstallClick}
              className="px-3 py-1.5 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-medium cursor-pointer shadow-xs transition-all"
            >
              Install
            </button>
            <button
              onClick={() => setIsDismissed(true)}
              className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary cursor-pointer transition-colors"
              title="Dismiss"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
