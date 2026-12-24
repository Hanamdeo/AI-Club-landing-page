'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { X, Megaphone, ArrowUpRight } from 'lucide-react';
import { audioManager } from '@/utils/audioManager';

/**
 * AnnouncementsPopup
 * Facility-wide modal displaying all active (non-expired) club announcements
 * when a visitor lands on the main facility page.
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
      'inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-mono font-semibold bg-sage text-graphite hover:bg-sage/90 transition-colors btn-tactile cursor-pointer';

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
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-graphite/80 backdrop-blur-md animate-fade-in pointer-events-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl max-h-[calc(100svh-2rem)] flex flex-col rounded-xl bg-[#141819] border border-white/[0.12] shadow-2xl text-ivory font-sans overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-4 border-b border-white/[0.08] shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-sage/10 border border-sage/30 flex items-center justify-center shrink-0">
              <Megaphone className="w-4 h-4 text-sage" />
            </div>
            <div>
              <h2
                id="announcements-popup-title"
                className="text-base sm:text-lg font-bold tracking-tight text-ivory"
              >
                Announcements
              </h2>
              <p className="text-[11px] font-mono text-ivory/50">
                {announcements.length}{' '}
                {announcements.length === 1 ? 'active update' : 'active updates'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Close announcements"
            className="p-1.5 rounded-lg text-ivory/60 hover:text-ivory hover:bg-white/[0.06] transition-colors btn-tactile cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable List of Announcements */}
        <div className="p-4 sm:p-6 space-y-3.5 overflow-y-auto custom-scrollbar">
          {announcements.map((ann) => (
            <div
              key={ann.id}
              className="p-4 rounded-lg bg-[#101415] border border-white/[0.08] space-y-2.5"
            >
              <h3 className="text-sm sm:text-base font-semibold text-ivory leading-snug">
                {ann.title}
              </h3>

              {ann.content && (
                <p className="text-xs sm:text-sm text-ivory/75 leading-relaxed">
                  {ann.content}
                </p>
              )}

              {ann.actionText && ann.actionLink && (
                <div className="pt-1">{renderAction(ann)}</div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
