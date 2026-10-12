'use client';

import React, { useEffect, useState } from 'react';

export function Preloader() {
  const [isFading, setIsFading] = useState(false);
  const [isDestroyed, setIsDestroyed] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.self !== window.top || window.location.search.includes('embedded=true');
  });

  useEffect(() => {
    if (typeof window !== 'undefined' && (window.self !== window.top || window.location.search.includes('embedded=true'))) {
      setIsDestroyed(true);
      return;
    }

    // Keep visible briefly on initial load / reload so bounce animation plays smoothly
    const fadeTimer = setTimeout(() => {
      setIsFading(true);
    }, 900);

    const destroyTimer = setTimeout(() => {
      setIsDestroyed(true);
    }, 1350);

    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(destroyTimer);
    };
  }, []);

  if (isDestroyed) return null;

  return (
    <div
      aria-hidden="true"
      className={`fixed inset-0 z-99999 bg-[#FAF9F6] dark:bg-[#1C1A17] flex flex-col items-center justify-center select-none transition-opacity duration-400 ease-out ${
        isFading ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <style>{`
        @keyframes folixPreloaderBounce {
          0%, 100% {
            transform: translateY(0) scale(1);
          }
          50% {
            transform: translateY(-12px) scale(1.04);
          }
        }
        @keyframes folixPreloaderPulse {
          0%, 100% {
            opacity: 1;
          }
          50% {
            opacity: 0.75;
          }
        }
        .folix-preloader-bounce {
          animation: folixPreloaderBounce 1.1s cubic-bezier(0.34, 1.56, 0.64, 1) infinite, folixPreloaderPulse 1.1s ease-in-out infinite;
          will-change: transform, opacity;
        }
      `}</style>

      {/* Pure, Crisp Animated Folix Logo - No Blurred Elements */}
      <div className="folix-preloader-bounce flex items-center justify-center p-4">
        {/* Light Mode Logo */}
        <img
          src="/folix-logo-light.png"
          alt="Folix"
          className="folix-logo-light h-11 sm:h-12 w-auto object-contain select-none"
        />
        {/* Dark Mode Logo */}
        <img
          src="/folix-logo-dark.png"
          alt="Folix"
          className="folix-logo-dark h-11 sm:h-12 w-auto object-contain select-none"
        />
      </div>
    </div>
  );
}
