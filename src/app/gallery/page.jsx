'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { useLiveContent } from '@/components/providers/ContentProvider';
import {
  ChevronRight,
  ChevronLeft,
  X,
  Calendar,
  ExternalLink,
  Maximize2,
  Images,
} from 'lucide-react';
import { audioManager } from '@/utils/audioManager';

const PAGE_SIZE = 6;

export default function GalleryPage() {
  const { getCollection } = useLiveContent();
  const GALLERY_ITEMS = getCollection('gallery', []);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [lastBatchStart, setLastBatchStart] = useState(0);
  const [selectedEventIndex, setSelectedEventIndex] = useState(null);
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);
  const galleryGridRef = useRef(null);

  const categories = ['All', 'Hackathons', 'Workshops', 'Paper Circles', 'Hardware Labs', 'Demonstrations'];

  const filteredItems = GALLERY_ITEMS.filter(
    (item) => selectedCategory === 'All' || item.category === selectedCategory
  );
  const visibleItems = filteredItems.slice(0, visibleCount);
  const remainingCount = filteredItems.length - visibleItems.length;

  const activeEvent = selectedEventIndex !== null ? filteredItems[selectedEventIndex] : null;
  const eventImages = activeEvent
    ? activeEvent.images?.length > 0
      ? activeEvent.images.filter((img) => img?.url)
      : activeEvent.image
        ? [{ url: activeEvent.image, path: activeEvent.imagePath || '' }]
        : []
    : [];
  const activePhoto = eventImages[activePhotoIndex] || eventImages[0] || null;

  const handlePrev = useCallback(() => {
    if (eventImages.length <= 1) return;
    try { audioManager.playClick(); } catch {}
    setActivePhotoIndex((prev) => (prev > 0 ? prev - 1 : eventImages.length - 1));
  }, [eventImages.length]);

  const handleNext = useCallback(() => {
    if (eventImages.length <= 1) return;
    try { audioManager.playClick(); } catch {}
    setActivePhotoIndex((prev) => (prev < eventImages.length - 1 ? prev + 1 : 0));
  }, [eventImages.length]);

  const closeLightbox = useCallback(() => {
    try { audioManager.playClick(); } catch {}
    setSelectedEventIndex(null);
    setActivePhotoIndex(0);
  }, []);

  // Keyboard navigation & body scroll lock for Event Album Lightbox
  useEffect(() => {
    if (selectedEventIndex === null) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') closeLightbox();
      if (e.key === 'ArrowLeft') handlePrev();
      if (e.key === 'ArrowRight') handleNext();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [selectedEventIndex, closeLightbox, handlePrev, handleNext]);

  return (
    <main className="relative min-h-screen bg-[#07090A] text-white font-manrope pt-24 sm:pt-28 pb-20 sm:pb-24 px-4 sm:px-8 md:px-12 lg:px-16 overflow-hidden">
      {/* Background Ambience */}
      <div className="absolute inset-0 bg-facility-grid opacity-20 pointer-events-none" />
      <div className="absolute top-1/4 right-1/4 w-96 h-96 bg-[radial-gradient(circle_at_center,rgba(255,255,255,0.08)_0%,transparent_70%)] pointer-events-none" />

      <div className="relative z-10 max-w-6xl mx-auto">
        {/* Breadcrumb Navigation */}
       

        {/* Master Page Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10 sm:mb-12 border-b border-[rgba(255,255,255,0.18)] pb-8">
          <div>
           
            <h1 className="text-3xl sm:text-5xl md:text-6xl lg:text-7xl font-barlow-condensed font-bold uppercase tracking-tight text-white leading-tight">
              EVENT GALLERY
            </h1>
            <p className="text-sm sm:text-base text-slate-300 font-manrope mt-3 max-w-2xl leading-relaxed">
              Approved photographs, hardware lab snapshots, and hackathon highlights from AI Club technical operations.
            </p>
          </div>

          <div className="p-3.5 sm:p-4 px-4 sm:px-6 rounded-2xl bg-[#0C1014]/90 border border-[rgba(255,255,255,0.22)] shadow-[0_8px_32px_rgba(0,0,0,0.5)] self-start md:self-auto text-left md:text-right w-full sm:w-auto">
            <span className="block text-[9px] font-mono text-slate-400 uppercase tracking-widest">
              CONFIRMED RECORDS
            </span>
            <span className="text-2xl sm:text-3xl font-barlow-condensed font-bold text-[#FFFFFF] tracking-wider block">
              {GALLERY_ITEMS.length} ARCHIVES
            </span>
            <span className="text-[10px] font-mono text-[#E2E8F0]">Approved Visual Logs</span>
          </div>
        </div>

        {/* Category Filter Pills */}
        <div className="flex items-center gap-2 mb-8 overflow-x-auto no-scrollbar pb-1">
          {categories.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                onClick={() => {
                  try { audioManager.playClick(); } catch {}
                  setSelectedCategory(cat);
                  setLastBatchStart(0);
                  setVisibleCount(PAGE_SIZE);
                }}
                className={`px-3.5 py-1.5 text-xs font-mono rounded-full transition-all cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-gradient-to-r from-[#FFFFFF] to-[#E2E8F0] text-black font-bold shadow-[0_0_14px_rgba(255,255,255,0.4)]'
                    : 'bg-[#0C1014] text-slate-400 hover:text-white border border-white/10'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        {/* Gallery Grid */}
        <div ref={galleryGridRef} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 mb-10 scroll-mt-28">
          {visibleItems.map((item, index) => {
            const coverImage = item.image || item.images?.[0]?.url || '';
            const photoCount = item.images?.length > 0 ? item.images.length : coverImage ? 1 : 0;

            return (
              <div
                key={item.id}
                style={
                  index >= lastBatchStart && lastBatchStart > 0
                    ? { animationDelay: `${(index - lastBatchStart) * 55}ms` }
                    : undefined
                }
                onClick={() => {
                  try { audioManager.playClick(); } catch {}
                  setSelectedEventIndex(index);
                  setActivePhotoIndex(0);
                }}
                className={`group cursor-pointer rounded-2xl bg-[#0C1014]/90 border border-white/10 hover:border-white/25 hover:shadow-[0_8px_32px_rgba(0,0,0,0.6)] overflow-hidden transition-all duration-300 flex flex-col justify-between ${
                  index >= lastBatchStart && lastBatchStart > 0 ? 'animate-reveal-card' : ''
                }`}
              >
                {/* Visual Photo Frame with Obsidian Monochrome Overlay */}
                <div className="relative h-52 w-full overflow-hidden bg-[#07090A]">
                  {coverImage && (
                    <img
                      src={coverImage}
                      alt={item.alt || item.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                  )}

                  {/* Dark Obsidian Gradient Overlay that deepens on hover */}
                  <div className="absolute inset-0 bg-gradient-to-t from-[#07090A] via-[#0C1014]/55 to-[#07090A]/30 group-hover:from-[#07090A] group-hover:via-[#0C1014]/75 group-hover:to-[#07090A]/50 transition-all duration-300 pointer-events-none" />

                  {/* Overlaid Meta Badges & Heading */}
                  <div className="absolute inset-0 p-4 flex flex-col justify-between pointer-events-none">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-mono px-2.5 py-0.5 rounded-full bg-[#07090A]/85 border border-white/[0.15] text-white backdrop-blur-sm">
                        {item.category}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <span className="inline-flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#07090A]/85 border border-white/[0.15] text-slate-200 backdrop-blur-sm">
                          <Images className="w-3 h-3" />
                          {photoCount} {photoCount === 1 ? 'Photo' : 'Photos'}
                        </span>
                        <div className="w-8 h-8 rounded-full bg-[#07090A]/85 border border-white/[0.15] group-hover:border-white/40 flex items-center justify-center text-slate-300 group-hover:text-white transition-colors shadow-md backdrop-blur-sm">
                          <Maximize2 className="w-3.5 h-3.5" />
                        </div>
                      </div>
                    </div>

                    <div>
                      <div className="text-[10px] font-mono text-slate-300 flex items-center gap-1.5 mb-1 drop-shadow-md">
                        <Calendar className="w-3 h-3 text-[#E2E8F0]" />
                        <span>{item.date}</span>
                      </div>
                      <h3 className="text-lg font-barlow-condensed font-bold uppercase text-white leading-tight drop-shadow-md group-hover:text-[#E2E8F0] transition-colors">
                        {item.title}
                      </h3>
                    </div>
                  </div>
                </div>

                {/* Caption & Event Link */}
                <div className="p-4 pt-3 flex flex-col justify-between flex-grow">
                  <p className="text-xs text-slate-300 font-manrope leading-relaxed mb-3">
                    {item.caption}
                  </p>

                  <div className="pt-2 border-t border-white/[0.08] flex items-center justify-between text-[11px] font-mono text-slate-400">
                    <span className="truncate">{item.eventTitle || item.title}</span>
                    <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-white group-hover:translate-x-1 transition-all shrink-0" />
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Pagination Controls */}
        {(remainingCount > 0 || visibleCount > PAGE_SIZE) && (
          <div className="flex flex-col items-center gap-3 mb-14">
            <span className="text-[11px] font-sans text-[#A7B0C0]">
              Showing {visibleItems.length} of {filteredItems.length} photos
            </span>
            <div className="flex items-center gap-3">
              {remainingCount > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    try { audioManager.playClick(); } catch {}
                    setLastBatchStart(visibleCount);
                    setVisibleCount((prev) => prev + PAGE_SIZE);
                  }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white text-black hover:bg-neutral-200 active:scale-[0.97] font-display font-bold text-xs uppercase tracking-wider transition-all duration-200 cursor-pointer shadow-[0_6px_18px_rgba(255,255,255,0.12)]"
                >
                  <span>See More ({Math.min(PAGE_SIZE, remainingCount)})</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              )}
              {visibleCount > PAGE_SIZE && remainingCount === 0 && (
                <button
                  type="button"
                  onClick={() => {
                    try { audioManager.playClick(); } catch {}
                    setLastBatchStart(0);
                    setVisibleCount(PAGE_SIZE);
                    galleryGridRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] active:scale-[0.97] border border-white/[0.14] text-white text-xs font-sans font-medium transition-all duration-200 cursor-pointer"
                >
                  Show Less
                </button>
              )}
            </div>
          </div>
        )}

        {/* EVENT ALBUM LIGHTBOX MODAL (portaled to document.body to escape z-10 stacking context) */}
        {activeEvent && typeof document !== 'undefined' && createPortal(
          <div
            className="fixed inset-0 z-[100] bg-black/90 backdrop-blur-md flex items-center justify-center p-2 sm:p-4 md:p-6 animate-fadeIn"
            role="dialog"
            aria-modal="true"
            aria-label={activeEvent.title}
          >
            {/* Backdrop click closer */}
            <div className="absolute inset-0" onClick={closeLightbox} />

            <div className="relative z-10 w-full max-w-5xl h-[90dvh] max-h-[820px] flex flex-col bg-[#0C1014] border border-[rgba(255,255,255,0.3)] rounded-xl sm:rounded-3xl overflow-hidden shadow-[0_0_50px_rgba(255,255,255,0.25)]">
              {/* Top Modal Controls */}
              <div className="flex items-center justify-between gap-2 sm:gap-3 px-3 sm:px-6 py-2.5 sm:py-3.5 border-b border-[rgba(255,255,255,0.18)] bg-[#07090A] shrink-0">
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <span className="text-[10px] font-mono px-2 sm:px-2.5 py-0.5 rounded bg-[rgba(255,255,255,0.15)] text-[#FFFFFF] border border-[rgba(255,255,255,0.3)] font-semibold shrink-0">
                    {activeEvent.category}
                  </span>
                  <span className="text-xs sm:text-sm font-mono text-white font-semibold truncate">
                    {activeEvent.title}
                  </span>
                  {eventImages.length > 0 && (
                    <span className="text-[11px] sm:text-xs font-mono text-slate-400 shrink-0">
                      ({activePhotoIndex + 1}/{eventImages.length})
                    </span>
                  )}
                </div>

                <button
                  onClick={closeLightbox}
                  className="p-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.15] text-slate-300 hover:text-white transition-colors cursor-pointer shrink-0"
                  aria-label="Close Lightbox [Esc]"
                >
                  <X className="w-4 h-4 sm:w-5 sm:h-5" />
                </button>
              </div>

              {/* Main Visual Display - flex-1 min-h-0 so it adapts to any viewport height */}
              <div className="relative flex-1 min-h-0 w-full bg-[#07090A] overflow-hidden flex items-center justify-center p-2 sm:p-4">
                {activePhoto ? (
                  <img
                    src={activePhoto.url}
                    alt={`${activeEvent.alt || activeEvent.title} (${activePhotoIndex + 1})`}
                    className="max-w-full max-h-full w-auto h-auto object-contain rounded-lg"
                  />
                ) : (
                  <span className="text-xs font-mono text-slate-500">No photos uploaded for this event.</span>
                )}

                {/* Left / Right Nav Controls */}
                {eventImages.length > 1 && (
                  <>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handlePrev();
                      }}
                      className="absolute left-2 sm:left-4 top-1/2 -translate-y-1/2 p-2 sm:p-2.5 rounded-full bg-black/75 hover:bg-white hover:text-black border border-white/[0.2] text-white transition-all cursor-pointer shadow-lg"
                      aria-label="Previous Image"
                    >
                      <ChevronLeft className="w-4 h-4 sm:w-5 sm:h-5" />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleNext();
                      }}
                      className="absolute right-2 sm:right-4 top-1/2 -translate-y-1/2 p-2 sm:p-2.5 rounded-full bg-black/75 hover:bg-white hover:text-black border border-white/[0.2] text-white transition-all cursor-pointer shadow-lg"
                      aria-label="Next Image"
                    >
                      <ChevronRight className="w-4 h-4 sm:w-5 sm:h-5" />
                    </button>
                  </>
                )}
              </div>

              {/* Thumbnail Strip */}
              {eventImages.length > 1 && (
                <div className="flex items-center gap-2 px-3 sm:px-6 py-2 bg-[#0A0D10] border-t border-white/[0.08] overflow-x-auto no-scrollbar shrink-0">
                  {eventImages.map((img, idx) => {
                    const isActive = idx === activePhotoIndex;
                    return (
                      <button
                        key={img.path || `${img.url}-${idx}`}
                        type="button"
                        onClick={() => {
                          try { audioManager.playClick(); } catch {}
                          setActivePhotoIndex(idx);
                        }}
                        className={`relative w-12 h-9 sm:w-16 sm:h-12 rounded-md sm:rounded-lg overflow-hidden shrink-0 border-2 transition-all cursor-pointer ${
                          isActive
                            ? 'border-white shadow-[0_0_10px_rgba(255,255,255,0.4)]'
                            : 'border-white/15 opacity-60 hover:opacity-100'
                        }`}
                      >
                        <img
                          src={img.url}
                          alt={`Thumbnail ${idx + 1}`}
                          className="w-full h-full object-cover"
                        />
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Lightbox Footer Info */}
              <div className="px-3 sm:px-6 py-3 sm:py-4 bg-[#07090A] border-t border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-4 shrink-0 max-h-36 overflow-y-auto">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-[11px] sm:text-xs font-mono text-[#E2E8F0] mb-0.5 sm:mb-1">
                    <Calendar className="w-3.5 h-3.5 text-[#FFFFFF] shrink-0" />
                    <span>Recorded: {activeEvent.date}</span>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-300 font-manrope max-w-xl line-clamp-2 sm:line-clamp-none">
                    {activeEvent.caption}
                  </p>
                </div>

                {activeEvent.eventSlug && (
                  <Link
                    href={`/events/${activeEvent.eventSlug}`}
                    onClick={closeLightbox}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#FFFFFF] to-[#E2E8F0] text-black text-[11px] sm:text-xs font-mono font-bold shadow-[0_0_14px_rgba(255,255,255,0.4)] hover:brightness-95 transition-all shrink-0 self-start sm:self-auto"
                  >
                    <span>VIEW ASSOCIATED EVENT</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </Link>
                )}
              </div>
            </div>
          </div>,
          document.body
        )}
      </div>
    </main>
  );
}
