'use client';

import { useEffect } from 'react';

function applyTheme(dark: boolean) {
  document.documentElement.classList.toggle('dark', dark);
  window.dispatchEvent(new Event('folix-theme-change'));
}

export function toggleTheme() {
  const dark = !document.documentElement.classList.contains('dark');
  try {
    localStorage.setItem('folix_theme', dark ? 'dark' : 'light');
  } catch {
    // The current tab can still change theme when storage is unavailable.
  }
  applyTheme(dark);
}

// The head script sets the initial theme. Only listen for later changes here.
export function ThemeInitializer() {
  useEffect(() => {
    const system = window.matchMedia('(prefers-color-scheme: dark)');
    const followSystem = () => {
      try {
        if (localStorage.getItem('folix_theme')) return;
      } catch {
        return;
      }
      applyTheme(system.matches);
    };
    const sync = (event: StorageEvent) => {
      if (event.key !== 'folix_theme' && event.key !== null) return;
      applyTheme(event.newValue === 'dark' || (!event.newValue && system.matches));
    };
    window.addEventListener('storage', sync);
    system.addEventListener('change', followSystem);
    return () => {
      window.removeEventListener('storage', sync);
      system.removeEventListener('change', followSystem);
    };
  }, []);
  return null;
}
