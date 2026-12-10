'use client';

import React, { useEffect, useState, useRef } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';

export function ProgressBar() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [progress, setProgress] = useState(0);
  const [visible, setVisible] = useState(false);
  const [showSlowPill, setShowSlowPill] = useState(false);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const slowTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const startProgress = () => {
    setVisible(true);
    setProgress(22);
    setShowSlowPill(false);

    if (intervalRef.current) clearInterval(intervalRef.current);
    if (slowTimerRef.current) clearTimeout(slowTimerRef.current);

    slowTimerRef.current = setTimeout(() => {
      setShowSlowPill(true);
    }, 250);

    intervalRef.current = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 88) {
          if (intervalRef.current) clearInterval(intervalRef.current);
          return prev;
        }
        return prev + Math.floor(Math.random() * 10 + 5);
      });
    }, 140);
  };

  // Complete and reset progress on route/search changes
  useEffect(() => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    if (slowTimerRef.current) clearTimeout(slowTimerRef.current);
    setShowSlowPill(false);

    if (!visible) return;
    setProgress(100);
    const hideTimer = setTimeout(() => {
      setVisible(false);
      setProgress(0);
    }, 220);
    return () => clearTimeout(hideTimer);
  }, [pathname, searchParams]);

  // Intercept <a> clicks AND programmatic router.push / history.pushState
  useEffect(() => {
    const handleAnchorClick = (e: MouseEvent) => {
      const target = (e.target as HTMLElement)?.closest('a');
      if (!target) return;

      const href = target.getAttribute('href');
      const targetAttr = target.getAttribute('target');
      const download = target.getAttribute('download');

      if (
        !href ||
        href.startsWith('#') ||
        href.startsWith('mailto:') ||
        href.startsWith('tel:') ||
        href.startsWith('javascript:') ||
        targetAttr === '_blank' ||
        download !== null
      ) {
        return;
      }

      const isInternal = href.startsWith('/') || href.startsWith(window.location.origin);
      if (!isInternal) return;

      const destinationUrl = new URL(href, window.location.origin);
      if (
        destinationUrl.pathname === window.location.pathname &&
        destinationUrl.search === window.location.search
      ) {
        return;
      }

      startProgress();
    };

    const origPushState = window.history.pushState.bind(window.history);
    window.history.pushState = (...args: Parameters<History['pushState']>) => {
      const nextUrl = args[2];
      if (typeof nextUrl === 'string' && nextUrl !== window.location.pathname + window.location.search) {
        startProgress();
      }
      return origPushState(...args);
    };

    document.addEventListener('click', handleAnchorClick, true);
    return () => {
      document.removeEventListener('click', handleAnchorClick, true);
      window.history.pushState = origPushState;
      if (intervalRef.current) clearInterval(intervalRef.current);
      if (slowTimerRef.current) clearTimeout(slowTimerRef.current);
    };
  }, []);

  if (!visible && progress === 0) return null;

  return (
    <div
      aria-hidden="true"
      className="fixed top-0 left-0 right-0 z-[99999] pointer-events-none transition-opacity duration-200"
      style={{ opacity: visible ? 1 : 0 }}
    >
      <div
        className="h-[3.5px] transition-all duration-150 ease-out"
        style={{
          width: `${progress}%`,
          background: 'linear-gradient(90deg, #17AA5C 0%, #10b981 60%, #34d399 100%)',
          boxShadow: '0 0 12px rgba(23, 170, 92, 0.7), 0 0 4px rgba(23, 170, 92, 0.9)',
        }}
      />
      {showSlowPill && (
        <div className="fixed top-3 right-4 flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/95 dark:bg-[#14171d]/95 border border-gray-200 dark:border-neutral-700 shadow-lg text-[11px] font-semibold text-gray-700 dark:text-neutral-200">
          <span className="w-3 h-3 rounded-full border-2 border-[#17AA5C] border-t-transparent animate-spin" />
          <span>Loading page...</span>
        </div>
      )}
    </div>
  );
}
