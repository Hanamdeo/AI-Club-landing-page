'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { X, ArrowUpRight } from 'lucide-react';
import RobotFace from '@/components/ui/RobotFace';
import { audioManager } from '@/utils/audioManager';

/**
 * AnnouncementsPopup
 * Facility-wide modal displaying all active (non-expired) club announcements.
 * Styled to match the website's glassmorphism theme, RobotFace mascot,
 * Space Grotesk headings, and Inter body typography.
 */
export default function AnnouncementsPopup({ isOpen, onClose, announcements = [] }) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || announcements.length === 0) return null;

  const handleClose = () => {
    try {
      audioManager.playClick();
    } catch {}
    onClose();
  };

  const renderAction = (ann) => {
    if (!ann.actionText || !ann.actionLink) return null;

    const href = String(ann.actionLink).trim();
    const isExternal = /^https?:\/\//i.test(href);
    const className =
      'inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-display font-bold tracking-[0.06em] uppercase bg-white text-black hover:bg-neutral-200 shadow-[0_6px_18px_rgba(255,255,255,0.12)] transition-all btn-tactile cursor-pointer';

    if (isExternal) {
      return (
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          onClick={handleClose}
          className={className}
        >
          <span>{ann.actionText}</span>
          <ArrowUpRight className="w-3.5 h-3.5" />
        </a>
      );
    }

    if (href.startsWith('/')) {
      return (
        <Link href={href} onClick={handleClose} className={className}>
          <span>{ann.actionText}</span>
          <ArrowUpRight className="w-3.5 h-3.5" />
        </Link>
      );
    }

    return (
      <a href={href} onClick={handleClose} className={className}>
        <span>{ann.actionText}</span>
        <ArrowUpRight className="w-3.5 h-3.5" />
      </a>
    );
  };

  return (
    <div
      onClick={handleClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="announcements-popup-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-2 sm:p-6 bg-[#05070B]/70 sm:bg-[#05070B]/80 backdrop-blur-md animate-fade-in pointer-events-auto"
      style={{ paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom, 0px))' }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-xl max-h-[75svh] sm:max-h-[calc(100svh-2rem)] flex flex-col rounded-2xl bg-gradient-to-b from-[#0A0E15]/95 to-[#05070B]/95 backdrop-blur-xl border border-white/[0.12] shadow-[0_28px_70px_rgba(0,0,0,0.75),0_0_32px_rgba(22,139,255,0.12)] text-white font-sans overflow-hidden"
      >
        {/* Subtle top cyan edge highlight */}
        <div className="absolute inset-x-0 top-0 h-[1.5px] bg-gradient-to-r from-transparent via-[#00E5FF]/70 to-transparent pointer-events-none" />

        {/* Header with RobotFace Mascot */}
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-white/[0.10] shrink-0">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-[#05070B] border border-[#00E5FF]/30 shadow-[0_0_16px_rgba(22,139,255,0.20)] flex items-center justify-center shrink-0 overflow-hidden">
              <RobotFace variant="friendly" size={36} />
            </div>
            <div>
              <h2
                id="announcements-popup-title"
                className="text-base sm:text-lg font-display font-bold tracking-tight text-white leading-tight"
              >
                Announcements
              </h2>
              <p className="flex items-center gap-1.5 text-[11px] font-sans text-[#A7B0C0] mt-0.5">
                <span className="w-1.5 h-1.5 rounded-full bg-[#00E5FF] animate-pulse shadow-[0_0_6px_#00E5FF]" />
                <span>
                  {announcements.length}{' '}
                  {announcements.length === 1 ? 'active update' : 'active updates'}
                </span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Close announcements"
            className="p-2 rounded-xl text-[#A7B0C0] hover:text-white hover:bg-white/[0.06] border border-transparent hover:border-white/[0.12] transition-all btn-tactile cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable List of Announcements */}
        <div className="p-4 sm:p-6 space-y-3.5 overflow-y-auto custom-scrollbar">
          {announcements.map((ann) => (
            <article
              key={ann.id}
              className="group relative p-4 sm:p-5 rounded-xl bg-[#05070B]/75 border border-white/[0.10] hover:border-[#00E5FF]/35 transition-all space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
                <h3 className="text-sm sm:text-base font-display font-bold text-white leading-snug group-hover:text-[#E6F4FF] transition-colors">
                  {ann.title}
                </h3>
                <span className="shrink-0 px-2 py-0.5 rounded-full text-[9px] font-sans font-semibold uppercase tracking-wider bg-[#168BFF]/15 border border-[#00E5FF]/30 text-[#00E5FF]">
                  Live
                </span>
              </div>

              {ann.content && (
                <p className="text-xs sm:text-sm font-sans text-[#A7B0C0] leading-relaxed">
                  {ann.content}
                </p>
              )}

              {ann.actionText && ann.actionLink && (
                <div className="pt-1.5">{renderAction(ann)}</div>
              )}
            </article>
          ))}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-5 sm:px-6 py-3 bg-[#0A0E15]/80 border-t border-white/[0.08] shrink-0">
          <span className="text-[10px] font-sans text-[#A7B0C0]/70 uppercase tracking-wider">
            Press ESC to close
          </span>
          <button
            type="button"
            onClick={handleClose}
            className="px-3.5 py-1.5 rounded-lg text-xs font-sans font-medium text-[#A7B0C0] hover:text-white bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.10] transition-all cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      </div>
    </div>
  );
}
