'use client';

import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';

interface InstallPrompt extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

type InstallNavigator = Navigator & {
  standalone?: boolean;
  getInstalledRelatedApps?: () => Promise<{ platform: string; url?: string }[]>;
};

export function InstallButton() {
  const [offer, setOffer] = useState<InstallPrompt | null>(null);

  useEffect(() => {
    const nav: InstallNavigator = navigator;
    const appWindow = window.matchMedia(
      '(display-mode: standalone), (display-mode: minimal-ui), (display-mode: window-controls-overlay)'
    );
    const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('folix-install') : null;
    let revision = 0;
    const hide = () => {
      revision++;
      setOffer(null);
    };
    const installed = () => {
      hide();
      channel?.postMessage('installed');
    };
    if (channel) channel.onmessage = hide;

    // A fresh browser offer also allows reinstalling after an uninstall.
    // Avoid a permanent "installed" flag that could outlive the app.
    const ready = async (event: Event) => {
      event.preventDefault();
      hide();
      if (appWindow.matches || nav.standalone) return;
      const check = revision;
      try {
        const apps = await nav.getInstalledRelatedApps?.();
        if (apps?.some(app => app.platform === 'webapp')) return;
      } catch {
        // A browser may allow installation but restrict related-app detection.
      }
      if (revision === check) setOffer(event as InstallPrompt);
    };
    window.addEventListener('beforeinstallprompt', ready);
    window.addEventListener('appinstalled', installed);
    appWindow.addEventListener('change', hide);
    return () => {
      revision++;
      window.removeEventListener('beforeinstallprompt', ready);
      window.removeEventListener('appinstalled', installed);
      appWindow.removeEventListener('change', hide);
      channel?.close();
    };
  }, []);

  if (!offer) return null;
  async function install(prompt: InstallPrompt) {
    // Native install prompts are single-use, including after dismissal.
    setOffer(null);
    try {
      await prompt.prompt();
      await prompt.userChoice;
    } catch (error) {
      console.warn('Folix installation prompt unavailable', error);
    }
  }

  return (
    <button type="button" aria-label="Install Folix" title="Install Folix"
      onClick={() => install(offer)}
      className="inline-flex items-center gap-2 rounded-lg bg-accent px-2.5 py-2 text-xs font-semibold text-accent-foreground hover:bg-primary hover:text-primary-foreground sm:px-3">
      <Download size={16} aria-hidden />
      <span className="hidden sm:inline">Install Folix</span>
    </button>
  );
}
