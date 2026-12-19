'use client';

import React, { useState, useEffect, useCallback } from 'react';
import dynamic from 'next/dynamic';
import { useRouter, usePathname } from 'next/navigation';
import HUDNavbar from './HUDNavbar';

const TerminalCLI = dynamic(() => import('./TerminalCLI'), {
  ssr: false,
});

/**
 * RouteProgressBar
 * Ultra-fast, zero-latency visual progress line on the top viewport edge.
 * Provides instant 0ms tactile feedback during page transitions across mobile & desktop.
 */
function RouteProgressBar() {
  const pathname = usePathname();
  const [navigating, setNavigating] = useState(false);
  const [progress, setProgress] = useState(0);

  // Complete and fade out progress bar when pathname finishes changing
  useEffect(() => {
    setProgress(100);
    const timer = setTimeout(() => {
      setNavigating(false);
      setProgress(0);
    }, 200);
    return () => clearTimeout(timer);
  }, [pathname]);

  // Listen for instant route navigation triggers with guaranteed auto-completion
  useEffect(() => {
    let t1, t2, t3, t4;
    const handleStart = () => {
      setNavigating(true);
      setProgress(40);
      t1 = setTimeout(() => setProgress(75), 100);
      t2 = setTimeout(() => setProgress(92), 220);
      // Guaranteed full completion so the bar NEVER freezes mid-screen
      t3 = setTimeout(() => setProgress(100), 400);
      t4 = setTimeout(() => {
        setNavigating(false);
        setProgress(0);
      }, 620);
    };
    window.addEventListener('route-navigate-start', handleStart);
    return () => {
      window.removeEventListener('route-navigate-start', handleStart);
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      clearTimeout(t4);
    };
  }, []);

  if (!navigating && progress === 0) return null;

  return (
    <div className="fixed top-0 left-0 right-0 h-[2.5px] z-[9999] pointer-events-none bg-black/40 overflow-hidden">
      <div
        className="h-full bg-gradient-to-r from-white/40 via-white to-white/60 shadow-[0_0_12px_rgba(255,255,255,0.8)] transition-all duration-200 ease-out"
        style={{ width: `${progress}%` }}
      />
    </div>
  );
}

/**
 * GlobalNavShell
 * Persists the precision HUD Navbar and interactive UNIX Terminal CLI globally
 * across all routes in the Next.js application.
 */
export default function GlobalNavShell() {
  const [isTerminalOpen, setIsTerminalOpen] = useState(false);
  const [hasOpenedTerminal, setHasOpenedTerminal] = useState(false);
  const router = useRouter();
  const pathname = usePathname();

  if (pathname?.startsWith('/manali')) return null;

  const prefetchTerminal = useCallback(() => {
    import('./TerminalCLI');
  }, []);

  const toggleTerminal = useCallback(() => {
    setIsTerminalOpen((prev) => {
      const next = !prev;
      if (next) setHasOpenedTerminal(true);
      return next;
    });
  }, []);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === '`' || e.key === '~') {
        // Prevent typing backtick into input when opening
        if (document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
          e.preventDefault();
          toggleTerminal();
        }
      }
    };
    const handleToggle = () => toggleTerminal();
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('toggle-terminal', handleToggle);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('toggle-terminal', handleToggle);
    };
  }, [toggleTerminal]);

  const handleTerminalNavigate = (targetId, navId) => {
    setIsTerminalOpen(false);
    window.dispatchEvent(new CustomEvent('route-navigate-start'));
    if (navId === 'events') router.push('/events');
    else if (navId === 'team') router.push('/team');
    else if (navId === 'projects') router.push('/projects');
    else if (navId === 'discussions' || navId === 'research') router.push('/research');
    else if (navId === 'radar' || navId === 'about') router.push('/about');
    else if (navId === 'join') router.push('/join');
    else router.push('/');
  };

  return (
    <>
      <RouteProgressBar />
      <HUDNavbar
        onToggleTerminal={toggleTerminal}
        onPrefetchTerminal={prefetchTerminal}
      />
      {hasOpenedTerminal && (
        <TerminalCLI
          isOpen={isTerminalOpen}
          onClose={() => setIsTerminalOpen(false)}
          onNavigateToSection={handleTerminalNavigate}
        />
      )}
    </>
  );
}
