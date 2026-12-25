'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import { Calendar, ArrowRight, ArrowDown, Sparkles, MapPin } from 'lucide-react';
import { getUpcomingEvents } from '@/lib/contentSelectors';
import { formatEventDateRange } from '@/lib/dateUtils';
import { audioManager } from '@/utils/audioManager';

/**
 * Zone 02: Featured Zone
 * Architectural HUD display floating in the cold aisle.
 * Content revealed: Featured events and upcoming activities.
 */
export default function Zone2Featured({ onNextZone }) {
  const featuredEvents = useMemo(() => getUpcomingEvents().slice(0, 2), []);

  return (
    <div className="w-full max-w-5xl mx-auto px-0 sm:px-6 select-text font-sans safe-viewport-card custom-scrollbar pointer-events-auto">
      <div className="glass-panel p-4 sm:p-8 rounded-2xl relative shadow-[0_16px_48px_rgba(0,0,0,0.65)]">
        {/* Top Telemetry Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-2.5 mb-5 border-b border-white/[0.12] text-[10px] font-mono">
          <div className="flex items-center gap-2 text-white">
            <span className="w-2 h-2 rounded-full bg-white animate-pulse shadow-[0_0_8px_rgba(255,255,255,0.8)]" />
            <span className="font-bold tracking-widest uppercase">
              FEATURED EVENTS
            </span>
          </div>
          <div className="flex items-center gap-2 text-slate-300">
            <Sparkles className="w-3.5 h-3.5 text-white" />
            <span className="tracking-tight uppercase">
              CLUSTER DISPATCH • REGISTRATION ACTIVE
            </span>
          </div>
        </div>

        {/* Section Heading */}
        <div className="mb-6">
          <h2 className="text-[26px] leading-[1.08] sm:text-4xl md:text-5xl font-display font-bold text-white tracking-tight mb-2.5 drop-shadow-[0_2px_12px_rgba(0,0,0,0.9)]">
            Featured Activities &amp; Hackathons
          </h2>
          <p className="text-[13px] sm:text-sm text-slate-200 font-sans max-w-2xl leading-relaxed drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)]">
            High-throughput 36-hour code sprints, low-latency CUDA GPU acceleration workshops, and weekly paper deconstructions.
          </p>
        </div>

        {/* Featured Events Frosted Glass Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6 mb-6">
          {featuredEvents.map((ev) => {
            const dateDisplay = formatEventDateRange(ev.date, ev.endDate);

            return (
              <div
                key={ev.id}
                className="group relative rounded-xl p-5 sm:p-6 glass-card transition-all duration-300 flex flex-col justify-between"
              >
                <div>
                  {/* Badge & Date */}
                  <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 mb-3">
                    <span className="text-[10px] font-mono px-2.5 py-0.5 rounded-full bg-white/[0.10] text-slate-200 border border-white/20 uppercase tracking-wider font-semibold whitespace-nowrap">
                      {ev.category}
                    </span>
                    <span className="text-[11px] sm:text-xs font-mono text-slate-300 flex items-center gap-1.5 font-medium whitespace-nowrap">
                      <Calendar className="w-3.5 h-3.5 text-white shrink-0" />
                      <span>{dateDisplay}</span>
                    </span>
                  </div>

                  {/* Title */}
                  <h3 className="text-[17px] sm:text-xl font-display font-bold text-white group-hover:text-slate-100 transition-colors mb-2 leading-snug drop-shadow-sm">
                    {ev.title}
                  </h3>

                  {/* Description */}
                  <p className="text-[13px] text-slate-200 font-sans leading-relaxed mb-4 line-clamp-2">
                    {ev.description}
                  </p>
                </div>

                {/* Venue & Action Footer */}
                <div className="pt-3 border-t border-white/[0.10] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-3">
                  <div className="flex items-center gap-1.5 text-[11px] font-mono text-slate-300 min-w-0 font-medium">
                    <MapPin className="w-3.5 h-3.5 text-white shrink-0" />
                    <span className="sm:truncate">{ev.venue}</span>
                  </div>

                  <Link
                    href={`/events/${ev.slug}`}
                    className="w-full sm:w-auto justify-center px-3.5 py-2 sm:py-1.5 rounded-lg text-xs font-mono font-semibold transition-all cursor-pointer flex items-center gap-1.5 shrink-0 btn-tactile pointer-events-auto bg-white/[0.08] hover:bg-white/[0.18] text-white border border-white/20 hover:border-white/50 shadow-[0_2px_8px_rgba(0,0,0,0.4)]"
                  >
                    <span>VIEW EVENT</span>
                    <ArrowRight className="w-3 h-3 text-white" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>

        {/* Bottom Actions Bar */}
        <div className="pt-4 border-t border-white/[0.12] flex flex-wrap items-center justify-between gap-4">
          <Link
            href="/events"
            onClick={() => audioManager.playClick()}
            className="flex items-center gap-2 text-xs font-mono text-slate-200 hover:text-white transition-colors group pointer-events-auto"
          >
            <span className="font-semibold">VIEW ALL OPERATIONS IN FLIGHT-BOARD</span>
            <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
          </Link>

          {onNextZone && (
            <button
              onClick={() => {
                audioManager.playWhoosh();
                onNextZone();
              }}
              className="flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.18] text-xs font-mono text-slate-200 hover:text-white transition-colors cursor-pointer border border-white/20 btn-tactile pointer-events-auto"
            >
              <span>DESCEND TO COMMUNITY AISLE</span>
              <ArrowDown className="w-3.5 h-3.5 text-white" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
