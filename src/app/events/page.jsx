'use client';

import React, { useState, useMemo, useRef } from 'react';
import Link from 'next/link';
import {
  Calendar,
  Clock,
  MapPin,
  Search,
  ArrowRight,
  ExternalLink,
  ChevronRight,
  Users,
} from 'lucide-react';
import { getAllEvents, getEventRegistrationState, resolveEventStatus } from '@/lib/contentSelectors';
import { useLiveContent } from '@/components/providers/ContentProvider';
import { filterByCategory, getUniqueCategories } from '@/lib/contentHelpers';
import { formatEventDateRange } from '@/lib/dateUtils';
import { audioManager } from '@/utils/audioManager';
import HolographicCard from '@/components/ui/HolographicCard';
import RobotFace from '@/components/ui/RobotFace';

const PAST_PAGE_SIZE = 6;

export default function EventsPage() {
  const { getCollection } = useLiveContent();
  const events = useMemo(() => {
    const liveEvents = getCollection('events', null);
    if (Array.isArray(liveEvents)) {
      return liveEvents.map((ev) => ({
        ...ev,
        status: resolveEventStatus(ev),
      }));
    }
    return getAllEvents();
  }, [getCollection]);

  const categories = getUniqueCategories(events, 'category');

  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedStatus, setSelectedStatus] = useState('all'); // 'all' | 'open' | 'upcoming' | 'closed' | 'past'
  const [searchQuery, setSearchQuery] = useState('');
  const [pastVisibleCount, setPastVisibleCount] = useState(PAST_PAGE_SIZE);
  const [lastPastBatchStart, setLastPastBatchStart] = useState(0);
  const pastSectionRef = useRef(null);

  const statusOptions = [
    { id: 'all', label: 'All Statuses' },
    { id: 'open', label: 'Registration Open' },
    { id: 'upcoming', label: 'Upcoming' },
    { id: 'closed', label: 'Closed / Full' },
    { id: 'past', label: 'Past Archives' },
  ];

  const filteredEvents = useMemo(() => {
    return filterByCategory(events, selectedCategory, 'category').filter((ev) => {
      const regState = getEventRegistrationState(ev);

      if (selectedStatus === 'open') {
        if (!regState.isRegistrationOpen) return false;
      } else if (selectedStatus === 'upcoming') {
        if (regState.resolvedStatus !== 'upcoming' && regState.resolvedStatus !== 'open') return false;
      } else if (selectedStatus === 'closed') {
        if (regState.isRegistrationOpen || regState.isConcluded) return false;
      } else if (selectedStatus === 'past') {
        if (!regState.isConcluded) return false;
      }

      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        String(ev.title || '').toLowerCase().includes(q) ||
        String(ev.description || '').toLowerCase().includes(q) ||
        String(ev.venue || '').toLowerCase().includes(q) ||
        String(ev.category || '').toLowerCase().includes(q)
      );
    });
  }, [events, selectedCategory, selectedStatus, searchQuery]);

  // Split into Live / Active Events (big spotlight cards) and Past Events (grid below)
  const { liveEvents, pastEvents } = useMemo(() => {
    const live = [];
    const past = [];
    filteredEvents.forEach((ev) => {
      const { isConcluded } = getEventRegistrationState(ev);
      if (isConcluded) past.push(ev);
      else live.push(ev);
    });
    // Put open registration / featured live events first
    live.sort((a, b) => {
      const ra = getEventRegistrationState(a);
      const rb = getEventRegistrationState(b);
      const scoreA = (ra.isRegistrationOpen ? 2 : 0) + (a.featured ? 1 : 0);
      const scoreB = (rb.isRegistrationOpen ? 2 : 0) + (b.featured ? 1 : 0);
      return scoreB - scoreA;
    });
    return { liveEvents: live, pastEvents: past };
  }, [filteredEvents]);

  const visiblePastEvents = pastEvents.slice(0, pastVisibleCount);
  const remainingPast = pastEvents.length - visiblePastEvents.length;

  const resetPastPaging = () => {
    setLastPastBatchStart(0);
    setPastVisibleCount(PAST_PAGE_SIZE);
  };

  return (
    <main className="relative min-h-screen bg-[#05070B] text-white font-sans pt-24 sm:pt-28 pb-20 sm:pb-24 px-4 sm:px-8 md:px-12 lg:px-16 overflow-hidden">
      {/* Background Ambience */}
      <div className="absolute inset-0 bg-facility-grid opacity-20 pointer-events-none" />
      <div className="absolute top-1/4 right-1/3 w-96 h-96 bg-[radial-gradient(circle_at_center,rgba(255,255,255,0.06)_0%,transparent_70%)] pointer-events-none" />

      <div className="relative z-10 max-w-6xl mx-auto">
        {/* Master Page Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8 sm:mb-10 border-b border-white/[0.14] pb-6 sm:pb-8">
          <div>
            <h1 className="events-hero-title">OPERATIONS BOARD</h1>
            <p className="events-body-text text-[#A7B0C0] mt-3 max-w-2xl text-xs sm:text-sm md:text-base">
              Flagship hackathons, hardware acceleration workshops, and algorithmic code sprints organized by AI Club cohorts.
            </p>
          </div>

          {/* Telemetry Counter */}
          <div className="p-3.5 sm:p-4 px-4 sm:px-6 rounded-2xl bg-[#0A0E15]/90 border border-white/[0.14] shadow-[0_8px_32px_rgba(0,0,0,0.5)] w-full sm:w-auto flex flex-col sm:flex-row items-stretch sm:items-center justify-between sm:justify-start gap-3 sm:gap-6">
            <div className="flex items-center gap-3.5">
              <RobotFace variant="neutral" size={44} className="shrink-0" />
              <div>
                <span className="block events-mono-meta text-[#A7B0C0] text-[9px] sm:text-[10px] mb-0.5 sm:mb-1">
                  VERIFIED OPERATIONS
                </span>
                <span className="text-2xl sm:text-4xl font-bold font-display text-white tracking-wider leading-none tnum">
                  {String(events.length).padStart(2, '0')}
                </span>
              </div>
            </div>
            <div className="hidden sm:block h-10 w-[1px] bg-white/[0.12]" />
            <div className="pt-2.5 sm:pt-0 border-t border-white/10 sm:border-t-0 flex items-center justify-between sm:block">
              <span className="block events-mono-meta text-[#A7B0C0] text-[9px] sm:text-[10px] sm:mb-1">
                LIVE NOW
              </span>
              <span className="inline-flex items-center gap-1.5 text-xs events-mono-meta font-bold text-white whitespace-nowrap shrink-0">
                <span className="w-2 h-2 rounded-full bg-white animate-pulse shadow-[0_0_8px_rgba(255,255,255,0.8)] shrink-0" />
                {liveEvents.length} ACTIVE
              </span>
            </div>
          </div>
        </div>

        {/* Filter Bar & Live Search */}
        <div className="flex flex-col gap-3 mb-10">
          <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
            {/* Category Pills */}
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
              {categories.map((cat) => {
                const active = selectedCategory === cat;
                return (
                  <button
                    key={cat}
                    onClick={() => {
                      try { audioManager.playClick(); } catch {}
                      setSelectedCategory(cat);
                      resetPastPaging();
                    }}
                    className={`px-3.5 py-1.5 text-xs rounded-full transition-all cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-white text-black font-bold shadow-[0_0_14px_rgba(255,255,255,0.28)]'
                        : 'bg-[#0A0E15] text-[#A7B0C0] hover:text-white border border-white/10'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>

            {/* Search Input */}
            <div className="relative w-full md:w-72">
              <Search className="w-4 h-4 text-[#A7B0C0] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search operations, topics..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  resetPastPaging();
                }}
                className="w-full pl-9 pr-4 py-2 rounded-xl bg-[#0A0E15] border border-white/10 text-xs text-white placeholder-[#A7B0C0]/60 focus:outline-none focus:border-white/30 transition-colors"
              />
            </div>
          </div>

          {/* Status Filter Pills */}
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pt-2 border-t border-white/[0.06]">
            <span className="text-[10px] text-[#A7B0C0] uppercase tracking-widest shrink-0 mr-1">
              STATUS:
            </span>
            {statusOptions.map((st) => {
              const active = selectedStatus === st.id;
              return (
                <button
                  key={st.id}
                  onClick={() => {
                    try { audioManager.playClick(); } catch {}
                    setSelectedStatus(st.id);
                    resetPastPaging();
                  }}
                  className={`px-3 py-1 text-[11px] rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-white/15 text-white border border-white/40 font-semibold'
                      : 'text-[#A7B0C0] hover:text-white'
                  }`}
                >
                  {st.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* ============================================================== */}
        {/* 1. LIVE / ACTIVE EVENTS — BIG SPOTLIGHT CARDS                  */}
        {/* ============================================================== */}
        {liveEvents.length > 0 && (
          <section className="mb-14">
            <div className="flex items-center justify-between gap-3 mb-5">
              <div className="flex items-center gap-2.5">
                <span className="w-2.5 h-2.5 rounded-full bg-white animate-pulse shadow-[0_0_10px_rgba(255,255,255,0.9)]" />
                <h2 className="text-lg sm:text-xl font-display font-bold uppercase tracking-wide text-white">
                  Live &amp; Upcoming Events
                </h2>
              </div>
              <span className="text-[11px] text-[#A7B0C0] uppercase tracking-wider">
                {liveEvents.length} {liveEvents.length === 1 ? 'Active Operation' : 'Active Operations'}
              </span>
            </div>

            <div className="space-y-6">
              {liveEvents.map((ev) => {
                const {
                  isRegistrationOpen: isRegOpen,
                  safeRegistrationUrl,
                  badgeLabel,
                } = getEventRegistrationState(ev);
                const useInternalReg = Boolean(ev.registrationEnabled);
                const dateDisplay = formatEventDateRange(ev.date, ev.endDate);
                const slug = ev.slug || ev.id;
                const eventImg = ev.featuredImage || ev.imageUrl || ev.image || '';

                return (
                  <HolographicCard
                    key={ev.id}
                    isFeatured={true}
                    className="overflow-hidden bg-gradient-to-br from-[#0D121B] via-[#0A0E15] to-[#05070B] border border-white/20 hover:border-white/35 shadow-[0_20px_60px_rgba(0,0,0,0.6)] rounded-3xl transition-all"
                  >
                    {eventImg && (
                      <div className="relative h-56 sm:h-72 lg:h-80 w-full overflow-hidden bg-[#05070B] border-b border-white/10">
                        <img
                          src={eventImg}
                          alt={ev.title}
                          className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-[#0A0E15] via-[#0A0E15]/30 to-transparent pointer-events-none" />
                      </div>
                    )}
                    <div className="p-6 sm:p-9 lg:p-11 grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-10 items-center">
                      {/* Left Content (Majority Width) */}
                      <div className="lg:col-span-8 space-y-5">
                        {/* Badges */}
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span className="text-[10px] px-3 py-1 rounded-full bg-white text-black font-bold uppercase tracking-wider whitespace-nowrap">
                            {ev.category}
                          </span>
                          <span className="text-[10px] px-3 py-1 rounded-full bg-white/10 border border-white/25 text-white font-semibold uppercase tracking-wider inline-flex items-center gap-1.5 whitespace-nowrap">
                            <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                            {badgeLabel}
                          </span>
                        </div>

                        {/* Big Display Title */}
                        <h3 className="text-3xl sm:text-4xl lg:text-5xl font-display font-bold text-white leading-[1.08] tracking-tight">
                          {ev.title}
                        </h3>

                        {/* Description */}
                        <p className="text-sm sm:text-base text-[#A7B0C0] leading-relaxed max-w-2xl">
                          {ev.description}
                        </p>

                        {/* Logistics Strip */}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4 border-t border-white/[0.12] text-xs sm:text-sm text-white/90">
                          <div className="flex items-center gap-2.5">
                            <Calendar className="w-4 h-4 text-white shrink-0" />
                            <span className="truncate font-medium">{dateDisplay}</span>
                          </div>
                          <div className="flex items-center gap-2.5">
                            <Clock className="w-4 h-4 text-white/80 shrink-0" />
                            <span className="truncate font-medium">{ev.time}</span>
                          </div>
                          <div className="flex items-center gap-2.5">
                            <MapPin className="w-4 h-4 text-white/80 shrink-0" />
                            <span className="truncate font-medium">{ev.venue}</span>
                          </div>
                        </div>
                      </div>

                      {/* Right Action Panel */}
                      <div className="lg:col-span-4 flex flex-col gap-3 lg:pl-6 lg:border-l lg:border-white/[0.12]">
                        {ev.seats && (
                          <div className="p-4 rounded-2xl bg-[#05070B]/70 border border-white/[0.10] flex items-center justify-between mb-1">
                            <span className="text-[10px] uppercase tracking-wider text-[#A7B0C0] flex items-center gap-1.5">
                              <Users className="w-3.5 h-3.5 text-white/80" />
                              Capacity
                            </span>
                            <span className="text-sm font-display font-bold text-white">
                              {ev.seats}
                            </span>
                          </div>
                        )}

                        {useInternalReg ? (
                          <Link
                            href={`/events/${slug}/register`}
                            className="w-full flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-white hover:bg-neutral-200 text-black font-display font-bold text-xs uppercase tracking-[0.12em] transition-all shadow-[0_8px_24px_rgba(255,255,255,0.16)]"
                          >
                            <span>Register Now</span>
                            <ArrowRight className="w-4 h-4" />
                          </Link>
                        ) : isRegOpen && safeRegistrationUrl ? (
                          <a
                            href={safeRegistrationUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="w-full flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-white hover:bg-neutral-200 text-black font-display font-bold text-xs uppercase tracking-[0.12em] transition-all shadow-[0_8px_24px_rgba(255,255,255,0.16)]"
                          >
                            <span>Register Now</span>
                            <ExternalLink className="w-4 h-4" />
                          </a>
                        ) : null}

                        <Link
                          href={`/events/${slug}`}
                          className="w-full flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.14] border border-white/[0.16] text-white font-display font-bold text-xs uppercase tracking-[0.12em] transition-all"
                        >
                          <span>Event Details</span>
                          <ArrowRight className="w-4 h-4" />
                        </Link>
                      </div>
                    </div>
                  </HolographicCard>
                );
              })}
            </div>
          </section>
        )}

        {/* ============================================================== */}
        {/* 2. PAST EVENTS — 3-COLUMN GRID (6 AT A TIME + SEE MORE)        */}
        {/* ============================================================== */}
        {pastEvents.length > 0 && (
          <section ref={pastSectionRef} className="pt-2 scroll-mt-28">
            <div className="flex items-center justify-between gap-3 mb-6 pb-3 border-b border-white/[0.10]">
              <h2 className="text-lg sm:text-xl font-display font-bold uppercase tracking-wide text-white">
                Past Events Archive
              </h2>
              <span className="text-[11px] text-[#A7B0C0] uppercase tracking-wider">
                {pastEvents.length} {pastEvents.length === 1 ? 'Archive' : 'Archives'}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-10">
              {visiblePastEvents.map((ev, index) => {
                const { badgeLabel } = getEventRegistrationState(ev);
                const slug = ev.slug || ev.id;
                const dateDisplay = formatEventDateRange(ev.date, ev.endDate);
                const isNewCard = index >= lastPastBatchStart && lastPastBatchStart > 0;

                return (
                  <div
                    key={ev.id}
                    style={isNewCard ? { animationDelay: `${(index - lastPastBatchStart) * 55}ms` } : undefined}
                    className={isNewCard ? 'animate-reveal-card flex' : 'flex'}
                  >
                  <HolographicCard
                    isFeatured={false}
                    className="w-full overflow-hidden bg-[#0A0E15]/90 border border-white/10 hover:border-white/25 rounded-2xl flex flex-col justify-between transition-all"
                  >
                    {(ev.featuredImage || ev.imageUrl || ev.image) && (
                      <div className="relative h-44 w-full overflow-hidden bg-[#05070B] border-b border-white/[0.08]">
                        <img
                          src={ev.featuredImage || ev.imageUrl || ev.image}
                          alt={ev.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-[#0A0E15] via-transparent to-transparent pointer-events-none" />
                      </div>
                    )}
                    <div className="p-4 sm:p-6 flex flex-col justify-between flex-grow">
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
                        <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-white/[0.08] border border-white/15 text-white font-semibold uppercase tracking-wider whitespace-nowrap">
                          {ev.category}
                        </span>
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/[0.04] text-[#A7B0C0] border border-white/[0.08] uppercase tracking-wider whitespace-nowrap">
                          {badgeLabel}
                        </span>
                      </div>

                      <h3 className="text-lg sm:text-xl font-display font-bold text-white mb-2.5 leading-snug">
                        {ev.title}
                      </h3>
                      <p className="text-xs sm:text-sm text-[#A7B0C0] mb-5 line-clamp-3 leading-relaxed">
                        {ev.description}
                      </p>

                      <div className="grid grid-cols-2 gap-2.5 pt-4 border-t border-white/[0.10] mb-5 text-[11px] text-[#A7B0C0]">
                        <div className="flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-white/80 shrink-0" />
                          <span className="truncate">{dateDisplay}</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-white/70 shrink-0" />
                          <span className="truncate">{ev.time}</span>
                        </div>
                        <div className="flex items-center gap-1.5 col-span-2">
                          <MapPin className="w-3.5 h-3.5 text-white/70 shrink-0" />
                          <span className="truncate">{ev.venue}</span>
                        </div>
                      </div>
                    </div>

                    <Link
                      href={`/events/${slug}`}
                      className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.12] border border-white/[0.12] hover:border-white/30 text-white text-xs font-display font-bold uppercase tracking-wider transition-all"
                    >
                      <span>View Archive</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                    </div>
                  </HolographicCard>
                  </div>
                );
              })}
            </div>

            {/* Pagination Controls for Past Events */}
            {(remainingPast > 0 || pastVisibleCount > PAST_PAGE_SIZE) && (
              <div className="flex flex-col items-center gap-3 mb-10">
                <span className="text-[11px] text-[#A7B0C0]">
                  Showing {visiblePastEvents.length} of {pastEvents.length} past events
                </span>
                <div className="flex items-center gap-3">
                  {remainingPast > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        try { audioManager.playClick(); } catch {}
                        setLastPastBatchStart(pastVisibleCount);
                        setPastVisibleCount((prev) => prev + PAST_PAGE_SIZE);
                      }}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white text-black hover:bg-neutral-200 active:scale-[0.97] font-display font-bold text-xs uppercase tracking-wider transition-all duration-200 cursor-pointer shadow-[0_6px_18px_rgba(255,255,255,0.12)]"
                    >
                      <span>See More ({Math.min(PAST_PAGE_SIZE, remainingPast)})</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                  {pastVisibleCount > PAST_PAGE_SIZE && remainingPast === 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        try { audioManager.playClick(); } catch {}
                        setLastPastBatchStart(0);
                        setPastVisibleCount(PAST_PAGE_SIZE);
                        pastSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                      }}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] active:scale-[0.97] border border-white/[0.14] text-white text-xs font-sans font-medium transition-all duration-200 cursor-pointer"
                    >
                      Show Less
                    </button>
                  )}
                </div>
              </div>
            )}
          </section>
        )}

        {/* Empty State */}
        {filteredEvents.length === 0 && (
          <div className="text-center py-16 p-8 rounded-2xl bg-[#0A0E15]/80 border border-white/[0.10]">
            <p className="text-sm text-[#A7B0C0] uppercase tracking-wider">
              No operations found matching your criteria
            </p>
          </div>
        )}
      </div>
    </main>
  );
}
