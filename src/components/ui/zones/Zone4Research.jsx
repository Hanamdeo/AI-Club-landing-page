'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Radio, ArrowRight, ArrowDown, BookOpen, ChevronRight } from 'lucide-react';
import { ZONE_RESEARCH } from '@/data/clubData';
import { audioManager } from '@/utils/audioManager';

/**
 * Zone 04: Research Zone
 * Open architectural HUD (Intelligence Core).
 * Content revealed: AI research, learning initiatives and resources.
 */
export default function Zone4Research({ onNextZone }) {
  const [activeTab, setActiveTab] = useState(ZONE_RESEARCH.domains[0].id);

  const currentDomain =
    ZONE_RESEARCH.domains.find((d) => d.id === activeTab) ||
    ZONE_RESEARCH.domains[0];

  return (
    <div className="w-full select-none font-sans safe-viewport-card custom-scrollbar">
      <div className="glass-panel p-5 sm:p-6 rounded-2xl relative shadow-[0_16px_48px_rgba(0,0,0,0.65)]">
        {/* Top Telemetry Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 mb-4 border-b border-white/[0.12] text-[10px] font-mono">
          <div className="flex items-center gap-2 text-white">
            <span className="w-2 h-2 rounded-full bg-white animate-pulse shadow-[0_0_8px_rgba(255,255,255,0.8)]" />
            <span className="font-bold tracking-widest uppercase">
              ZONE 04 // RESEARCH LABS
            </span>
          </div>
          <div className="flex items-center gap-1.5 text-slate-300">
            <BookOpen className="w-3.5 h-3.5 text-white" />
            <span className="tracking-tight uppercase">
              14 PREPRINTS • 4 TRACKS
            </span>
          </div>
        </div>

        {/* Section Heading */}
        <div className="mb-4">
          <h2 className="text-2xl sm:text-3xl font-display font-bold text-white tracking-tight mb-1.5 drop-shadow-[0_2px_12px_rgba(0,0,0,0.9)]">
            AI Research, Learning & Resources
          </h2>
          <p className="text-xs sm:text-[13px] text-slate-200 font-sans leading-relaxed drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)]">
            Investigating novel cognitive and algorithmic paradigms through reproducible benchmarks, open preprints, and low-latency system runtimes.
          </p>
        </div>

        {/* Research Radar Interface (Stacked cleanly opposite the 3D robot) */}
        <div className="flex flex-col gap-3.5 mb-5">
          {/* Domain Selector Tabs */}
          <div>
            <span className="text-[10px] font-mono text-slate-300 uppercase tracking-widest flex items-center gap-1.5 mb-2 font-semibold">
              <Radio className="w-3.5 h-3.5 text-white animate-pulse" />
              <span>ACTIVE RESEARCH TRACKS</span>
            </span>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {ZONE_RESEARCH.domains.map((domain) => {
                const isSelected = domain.id === activeTab;
                return (
                  <button
                    key={domain.id}
                    onClick={() => {
                      audioManager.playClick();
                      setActiveTab(domain.id);
                    }}
                    className={`flex items-center justify-between p-2.5 text-left rounded-xl transition-all duration-200 cursor-pointer border btn-tactile pointer-events-auto ${
                      isSelected
                        ? 'bg-white/[0.16] border-white text-white shadow-[0_0_16px_rgba(255,255,255,0.20)]'
                        : 'glass-card text-slate-200 hover:text-white hover:border-white/40'
                    }`}
                  >
                    <div className="min-w-0 pr-1">
                      <div className="text-xs font-display font-bold tracking-tight text-white truncate">
                        {domain.name}
                      </div>
                      <div className="text-[9px] font-mono text-slate-300 mt-0.5 font-medium truncate">
                        {domain.badge}
                      </div>
                    </div>
                    <ChevronRight
                      className={`w-3.5 h-3.5 shrink-0 transition-transform ${
                        isSelected ? 'text-white translate-x-0.5' : 'text-slate-400'
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Detailed Laboratory Dossier */}
          <div className="rounded-xl p-4 sm:p-5 glass-card flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between pb-2 border-b border-white/[0.12] mb-3">
                <span className="text-xs font-mono font-bold text-white uppercase tracking-wider">
                  {currentDomain.name}
                </span>
                <span className="px-2 py-0.5 text-[10px] font-mono rounded-full bg-white/[0.10] text-slate-200 border border-white/20 font-semibold">
                  {currentDomain.badge}
                </span>
              </div>

              <p className="text-xs text-slate-200 leading-relaxed mb-3 font-sans">
                {currentDomain.abstract}
              </p>

              {/* Core Publications */}
              <div className="mb-3">
                <span className="text-[10px] font-mono text-slate-300 uppercase tracking-widest block mb-1.5 font-semibold">
                  DISPATCHED PAPERS & PREPRINTS
                </span>
                <div className="space-y-1">
                  {currentDomain.publications.map((pub, idx) => (
                    <div
                      key={idx}
                      className="flex items-center gap-2 py-0.5 text-[11px] font-mono text-white/90"
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-white shrink-0 shadow-[0_0_6px_rgba(255,255,255,0.7)]" />
                      <span className="truncate">{pub}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Focus Keywords / Tags */}
              <div>
                <div className="flex flex-wrap gap-1.5">
                  {currentDomain.keywords.map((kw, i) => (
                    <span
                      key={i}
                      className="px-2 py-0.5 text-[10px] font-mono rounded-md bg-white/[0.08] text-slate-200 border border-white/[0.12]"
                    >
                      #{kw}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-white/[0.10] mt-3">
              <Link
                href="/research"
                onClick={() => audioManager.playClick()}
                className="flex items-center justify-between text-xs font-mono text-slate-200 hover:text-white transition-colors group pointer-events-auto"
              >
                <span className="font-semibold">EXPLORE ALL 4 RESEARCH TRACKS & LABS</span>
                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
              </Link>
            </div>
          </div>
        </div>

        {/* Bottom Actions Bar */}
        <div className="pt-4 border-t border-white/[0.12] flex flex-wrap items-center justify-between gap-4">
          <span className="text-[11px] font-mono text-slate-400">
            OPEN REPRODUCIBILITY • CITABLE ARTIFACTS
          </span>

          {onNextZone && (
            <button
              onClick={() => {
                audioManager.playWhoosh();
                onNextZone();
              }}
              className="flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.18] text-xs font-mono text-slate-200 hover:text-white transition-colors cursor-pointer border border-white/20 btn-tactile pointer-events-auto"
            >
              <span>DESCEND TO PROJECTS ZONE</span>
              <ArrowDown className="w-3.5 h-3.5 text-white" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
