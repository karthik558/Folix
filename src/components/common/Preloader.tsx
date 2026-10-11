'use client';

import React, { useEffect, useState } from 'react';
import Image from 'next/image';

export function Preloader() {
  const [mounted, setMounted] = useState(false);
  const [isFading, setIsFading] = useState(false);
  const [isDestroyed, setIsDestroyed] = useState(false);

  useEffect(() => {
    setMounted(true);
    // Display briefly on initial website load / reload, then smoothly fade out
    const fadeTimer = setTimeout(() => {
      setIsFading(true);
    }, 700);

    const destroyTimer = setTimeout(() => {
      setIsDestroyed(true);
    }, 1100);

    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(destroyTimer);
    };
  }, []);

  if (isDestroyed) return null;

  return (
    <div
      aria-hidden="true"
      className={`fixed inset-0 z-[99999] bg-background flex flex-col items-center justify-center select-none transition-opacity duration-400 ease-out ${
        isFading ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <div className="flex flex-col items-center justify-center p-8">
        {/* Animated Bouncing Folix Logo (Theme Aware) */}
        <div className="relative animate-preloader-bounce">
          {/* Light Mode Logo */}
          <Image
            src="/folix-logo-light.png"
            alt="Folix"
            width={140}
            height={44}
            className="folix-logo-light h-9 sm:h-11 w-auto object-contain drop-shadow-xs"
            priority
          />
          {/* Dark Mode Logo */}
          <Image
            src="/folix-logo-dark.png"
            alt="Folix"
            width={140}
            height={44}
            className="folix-logo-dark h-9 sm:h-11 w-auto object-contain drop-shadow-xs"
            priority
          />
        </div>

        {/* Dynamic Shadow Pulse */}
        <div className="w-24 h-2 bg-primary/25 rounded-full blur-[3px] mt-2 animate-preloader-blink" />

        {/* Indeterminate Micro Progress Bar */}
        <div className="w-32 h-1 bg-secondary rounded-full mt-6 overflow-hidden relative border border-border/40">
          <div className="absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-primary to-transparent rounded-full animate-shimmer-bar" />
        </div>
      </div>
    </div>
  );
}
