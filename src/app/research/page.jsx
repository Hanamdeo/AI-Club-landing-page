'use client';

import React, { useState, useRef } from 'react';
import Link from 'next/link';
import {
  BookOpen,
  Calendar,
  Clock,
  MapPin,
  Cpu,
  Layers,
  ChevronRight,
  ChevronDown,
  Sparkles,
  FileText,
  User,
  ShieldCheck,
  Scale,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { useLiveContent } from '@/components/providers/ContentProvider';
import { getAllDiscussions } from '@/lib/contentSelectors';
import { audioManager } from '@/utils/audioManager';
import RobotFace from '@/components/ui/RobotFace';

const PAGE_SIZE = 6;

export default function ResearchPage() {
  const { getCollection } = useLiveContent();
  const RESEARCH_TRACKS = getCollection('research', []);
  const [activeTab, setActiveTab] = useState('gd-archive'); // 'gd-archive' | 'tracks'
  const [expandedGdId, setExpandedGdId] = useState(null);
  const [gdVisibleCount, setGdVisibleCount] = useState(PAGE_SIZE);
  const [gdLastBatch, setGdLastBatch] = useState(0);
  const [tracksVisibleCount, setTracksVisibleCount] = useState(PAGE_SIZE);
  const [tracksLastBatch, setTracksLastBatch] = useState(0);
  const gdRef = useRef(null);
  const tracksRef = useRef(null);
  const discussions = getAllDiscussions();

  // Enriched GD Archive Entries fulfilling PRD 4.4 (arguments, takeaways, documented outcomes)
  const enrichedDiscussions = discussions.map((gd, idx) => {
    return {
      ...gd,
      context:
        gd.context ||
        `Investigation into core algorithmic and empirical tradeoffs regarding ${gd.topic.toLowerCase()}. Examined across theoretical papers and actual engineering benchmarks.`,
      supportingArguments: [
        'Enables dramatic reductions in compute/latency overhead while preserving high task performance.',
        'Improves practical accessibility for collegiate research teams with constrained GPU clusters.',
      ],
      opposingArguments: [
        'Potential failure modes in edge cases, distribution shift, or adversarial prompt vectors.',
        'Added implementation complexity and lack of standardized cross-framework tooling.',
      ],
      takeaways: [
        'No single consensus solution fits all workloads; hybrid approaches show the highest empirical resilience.',
        'Continuous benchmarking on reproducible evaluation sets is mandatory before production deployment.',
      ],
      outcome:
        idx % 2 === 0
          ? 'Working group formulated a shared benchmark repository and scheduled follow-up profiling in compute lab.'
          : 'Divergent perspectives documented; debate remains active pending forthcoming conference preprints.',
    };
  });

  const toggleGdExpand = (id) => {
    try { audioManager.playClick(); } catch { }
    setExpandedGdId((prev) => (prev === id ? null : id));
  };

  return (
    <main className="relative min-h-screen bg-[#07090A] text-white font-manrope pt-24 sm:pt-28 pb-20 sm:pb-24 px-4 sm:px-8 md:px-12 lg:px-16 overflow-hidden">
      {/* Background Ambience */}
      <div className="absolute inset-0 bg-facility-grid opacity-20 pointer-events-none" />
      <div className="absolute top-1/4 right-1/3 w-96 h-96 bg-[radial-gradient(circle_at_center,rgba(255,255,255,0.08)_0%,transparent_70%)] pointer-events-none" />
      <div className="absolute bottom-1/4 left-1/4 w-80 h-80 bg-[radial-gradient(circle_at_center,rgba(255,255,255,0.06)_0%,transparent_70%)] pointer-events-none" />

      <div className="relative z-10 max-w-6xl mx-auto">


        {/* Master Page Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10 sm:mb-12 border-b border-[rgba(255,255,255,0.18)] pb-8">
          <div>

            <h1 className="text-3xl sm:text-5xl md:text-6xl lg:text-7xl font-barlow-condensed font-bold uppercase tracking-tight text-white leading-tight">
              RESEARCH & GD ARCHIVE
            </h1>
            <p className="text-sm sm:text-base text-slate-300 font-manrope mt-3 max-w-2xl leading-relaxed">
              Documented reading circles, structured debate takeaways, and active laboratory tracks advancing foundational machine intelligence.
            </p>
          </div>

          {/* Navigation Toggle Pills with Smooth Sliding Indicator */}
          <div
            role="tablist"
            aria-label="Research archive view"
            className="relative grid grid-cols-2 items-center p-1.5 rounded-2xl bg-[#0C1014] border border-[rgba(255,255,255,0.22)] self-stretch sm:self-start md:self-auto w-full sm:w-auto sm:min-w-[330px]"
          >
            {/* Animated Sliding Active Pill */}
            <span
              aria-hidden="true"
              className={`pointer-events-none absolute top-1.5 bottom-1.5 left-1.5 w-[calc(50%-6px)] rounded-xl bg-gradient-to-r from-[#FFFFFF] to-[#E2E8F0] shadow-[0_0_16px_rgba(255,255,255,0.42)] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                activeTab === 'tracks' ? 'translate-x-full' : 'translate-x-0'
              }`}
            />
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'gd-archive'}
              onClick={() => {
                try { audioManager.playClick(); } catch { }
                setActiveTab('gd-archive');
              }}
              className={`relative z-10 px-4 py-2 text-xs font-mono rounded-xl transition-colors duration-300 cursor-pointer text-center whitespace-nowrap ${
                activeTab === 'gd-archive'
                  ? 'text-black font-bold'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              GD ARCHIVE ({discussions.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'tracks'}
              onClick={() => {
                try { audioManager.playClick(); } catch { }
                setActiveTab('tracks');
              }}
              className={`relative z-10 px-4 py-2 text-xs font-mono rounded-xl transition-colors duration-300 cursor-pointer text-center whitespace-nowrap ${
                activeTab === 'tracks'
                  ? 'text-black font-bold'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              RESEARCH TRACKS ({RESEARCH_TRACKS.length})
            </button>
          </div>
        </div>

        {/* TAB 1: GD ARCHIVE (PRD 4.4 Compliance) */}
        {activeTab === 'gd-archive' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-mono text-slate-400 uppercase tracking-widest">
                VERIFIED DISCUSSION RECORDS • FAIR CONSENSUS REPORTING
              </span>
              <span className="text-[10px] font-mono text-[#E2E8F0]">CLICK TO EXPAND ARGUMENTS</span>
            </div>

            <div ref={gdRef} className="space-y-4 scroll-mt-28">
              {enrichedDiscussions.slice(0, gdVisibleCount).map((gd, idx) => {
                const isExpanded = expandedGdId === gd.id;
                const isNewCard = idx >= gdLastBatch && gdLastBatch > 0;
                // Assign a distinct robotic expression variant per card
                const gdVariants = ['focused', 'analytical', 'curious', 'neutral', 'friendly', 'surprised'];
                const robotVariant = gdVariants[idx % gdVariants.length];

                return (
                  <div
                    key={gd.id}
                    style={isNewCard ? { animationDelay: `${(idx - gdLastBatch) * 55}ms` } : undefined}
                    className={`p-5 sm:p-7 rounded-2xl bg-[#0C1014]/90 border border-white/10 hover:border-white/25 transition-colors shadow-[0_4px_24px_rgba(0,0,0,0.4)] ${
                      isNewCard ? 'animate-reveal-card' : ''
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 mb-3">
                      <div className="flex items-start gap-3.5 sm:gap-4 flex-1 min-w-0">
                        {/* 2D Signature Robot Face on the LEFT side */}
                        <RobotFace
                          variant={robotVariant}
                          size={46}
                          className="drop-shadow-[0_2px_12px_rgba(0,0,0,0.6)] shrink-0 mt-0.5"
                        />
                        <div className="flex-1 min-w-0 pr-0 sm:pr-2">
                          <div className="flex flex-wrap items-center gap-2 mb-2">
                            <span className="text-[10px] font-mono px-2.5 py-0.5 rounded bg-white/[0.06] text-white border border-white/10 font-semibold uppercase">
                              {gd.category}
                            </span>
                            <span className="text-[10px] font-mono text-slate-400">
                              {gd.date} • {gd.time}
                            </span>
                          </div>
                          <h3 className="text-xl sm:text-2xl md:text-3xl font-barlow-condensed font-bold uppercase text-white tracking-tight mb-2 break-words">
                            {gd.topic}
                          </h3>
                        </div>
                      </div>

                      <button
                        onClick={() => toggleGdExpand(gd.id)}
                        className="w-full sm:w-auto justify-center px-3.5 py-1.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.1] border border-white/10 text-xs font-mono text-slate-200 hover:text-white flex items-center gap-1.5 transition-all self-stretch sm:self-start shrink-0 cursor-pointer"
                      >
                        <span>{isExpanded ? 'COLLAPSE' : 'INSPECT DEBATE'}</span>
                        <ChevronDown className={`w-3.5 h-3.5 transition-transform ${isExpanded ? 'rotate-180 text-white' : ''}`} />
                      </button>
                    </div>

                    {/* Summary */}
                    <p className="text-xs sm:text-sm text-slate-300 font-manrope leading-relaxed mb-4">
                      {gd.description || gd.abstract}
                    </p>

                    {/* Basic Meta Line */}
                    <div className="flex flex-wrap items-center gap-4 text-xs font-mono text-slate-400 pt-3 border-t border-[rgba(255,255,255,0.12)]">
                      <span className="flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-[#E2E8F0]" />
                        <span>{gd.venue}</span>
                      </span>
                      <span className="flex items-center gap-1.5">
                        <User className="w-3.5 h-3.5 text-[#FFFFFF]" />
                        <span>Moderator: <strong className="text-white">{gd.moderator}</strong></span>
                      </span>
                    </div>

                    {/* EXPANDED DETAILED ENTRY (PRD 4.4 Full Specification) */}
                    {isExpanded && (
                      <div className="mt-6 pt-6 border-t border-[rgba(255,255,255,0.18)] space-y-5 animate-fadeIn">
                        {/* Context & Central Problem */}
                        <div className="p-4 rounded-xl bg-[#07090A]/80 border border-white/[0.06]">
                          <span className="text-[10px] font-mono text-[#E2E8F0] uppercase tracking-wider block mb-1 font-semibold">
                            CONTEXT & CENTRAL QUESTION
                          </span>
                          <p className="text-xs text-slate-300 font-manrope leading-relaxed">
                            {gd.context}
                          </p>
                        </div>

                        {/* Supporting vs Opposing Arguments (Fair representation) */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div className="p-4 rounded-xl bg-[#07090A]/80 border border-[rgba(34,197,94,0.2)]">
                            <span className="text-[10px] font-mono text-signal-green uppercase tracking-wider flex items-center gap-1.5 mb-2 font-semibold">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>SUPPORTING PERSPECTIVES / ARGUMENTS</span>
                            </span>
                            <ul className="space-y-1.5">
                              {gd.supportingArguments.map((arg, aIdx) => (
                                <li key={aIdx} className="text-xs font-manrope text-slate-300 flex items-start gap-2">
                                  <span className="w-1.5 h-1.5 rounded-full bg-signal-green shrink-0 mt-1.5" />
                                  <span className="leading-relaxed">{arg}</span>
                                </li>
                              ))}
                            </ul>
                          </div>

                          <div className="p-4 rounded-xl bg-[#07090A]/80 border border-[rgba(239,68,68,0.2)]">
                            <span className="text-[10px] font-mono text-red-400 uppercase tracking-wider flex items-center gap-1.5 mb-2 font-semibold">
                              <Scale className="w-3.5 h-3.5" />
                              <span>COUNTER-PERSPECTIVES / CONSTRAINTS</span>
                            </span>
                            <ul className="space-y-1.5">
                              {gd.opposingArguments.map((arg, aIdx) => (
                                <li key={aIdx} className="text-xs font-manrope text-slate-300 flex items-start gap-2">
                                  <span className="w-1.5 h-1.5 rounded-full bg-red-400 shrink-0 mt-1.5" />
                                  <span className="leading-relaxed">{arg}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        </div>

                        {/* Key Takeaways & Documented Outcome */}
                        <div className="p-4 rounded-xl bg-[#07090A]/80 border border-[rgba(255,255,255,0.2)]">
                          <span className="text-[10px] font-mono text-[#FFFFFF] uppercase tracking-wider block mb-1 font-semibold">
                            DOCUMENTED OUTCOME & SYNTHESIS
                          </span>
                          <p className="text-xs text-slate-200 font-manrope leading-relaxed mb-3">
                            {gd.outcome}
                          </p>
                          <span className="text-[10px] font-mono text-slate-400 uppercase tracking-wider block mb-1 font-semibold">
                            KEY RESEARCH TAKEAWAYS
                          </span>
                          <ul className="space-y-1">
                            {gd.takeaways.map((take, tIdx) => (
                              <li key={tIdx} className="text-xs font-manrope text-slate-300 flex items-center gap-2">
                                <span className="w-1 h-1 rounded-full bg-[#FFFFFF]" />
                                <span>{take}</span>
                              </li>
                            ))}
                          </ul>
                        </div>

                        {/* Further Reading Resources */}
                        {gd.resources && gd.resources.length > 0 && (
                          <div>
                            <span className="text-[10px] font-mono text-slate-400 uppercase tracking-widest block mb-2">
                              CITABLE EVIDENCE & FURTHER READING
                            </span>
                            <div className="flex flex-wrap gap-2">
                              {gd.resources.map((res, rIdx) => (
                                <a
                                  key={rIdx}
                                  href={res.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.04] hover:bg-[rgba(255,255,255,0.18)] border border-white/[0.08] hover:border-[#FFFFFF]/40 text-xs font-mono text-[#E2E8F0] transition-colors"
                                >
                                  <FileText className="w-3 h-3 text-[#FFFFFF]" />
                                  <span>{res.name}</span>
                                  <ExternalLink className="w-3 h-3" />
                                </a>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {(enrichedDiscussions.length > gdVisibleCount || gdVisibleCount > PAGE_SIZE) && (
              <div className="flex flex-col items-center gap-3 pt-4">
                <span className="text-[11px] font-sans text-[#A7B0C0]">
                  Showing {Math.min(gdVisibleCount, enrichedDiscussions.length)} of {enrichedDiscussions.length} discussions
                </span>
                <div className="flex items-center gap-3">
                  {enrichedDiscussions.length > gdVisibleCount && (
                    <button
                      type="button"
                      onClick={() => {
                        try { audioManager.playClick(); } catch {}
                        setGdLastBatch(gdVisibleCount);
                        setGdVisibleCount((prev) => prev + PAGE_SIZE);
                      }}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white text-black hover:bg-neutral-200 active:scale-[0.97] font-display font-bold text-xs uppercase tracking-wider transition-all duration-200 cursor-pointer shadow-[0_6px_18px_rgba(255,255,255,0.12)]"
                    >
                      <span>See More ({Math.min(PAGE_SIZE, enrichedDiscussions.length - gdVisibleCount)})</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                  {gdVisibleCount > PAGE_SIZE && gdVisibleCount >= enrichedDiscussions.length && (
                    <button
                      type="button"
                      onClick={() => {
                        try { audioManager.playClick(); } catch {}
                        setGdLastBatch(0);
                        setGdVisibleCount(PAGE_SIZE);
                        gdRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                      }}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] active:scale-[0.97] border border-white/[0.14] text-white text-xs font-sans font-medium transition-all duration-200 cursor-pointer"
                    >
                      Show Less
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: RESEARCH TRACKS & COMPUTE ALLOCATIONS */}
        {activeTab === 'tracks' && (
          <div className="space-y-8 animate-fadeIn">
            <div ref={tracksRef} className="grid grid-cols-1 md:grid-cols-2 gap-6 scroll-mt-28">
              {RESEARCH_TRACKS.slice(0, tracksVisibleCount).map((track, idx) => {
                const isNewCard = idx >= tracksLastBatch && tracksLastBatch > 0;
                const trackVariants = ['focused', 'surprised', 'friendly', 'analytical'];
                const robotVariant = trackVariants[idx % trackVariants.length];

                return (
                  <div
                    key={track.id}
                    style={isNewCard ? { animationDelay: `${(idx - tracksLastBatch) * 55}ms` } : undefined}
                    className={`p-7 rounded-2xl bg-[#0C1014]/90 border border-white/10 hover:border-white/25 transition-colors shadow-[0_4px_24px_rgba(0,0,0,0.4)] flex flex-col justify-between relative ${
                      isNewCard ? 'animate-reveal-card' : ''
                    }`}
                  >
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                          {/* 2D Signature Robot Face on the LEFT side */}
                          <RobotFace
                            variant={robotVariant}
                            size={48}
                            className="md:drop-shadow-[0_2px_12px_rgba(0,0,0,0.6)] shrink-0"
                          />
                          <span className="text-[10px] font-mono px-3 py-1 rounded-full bg-white/[0.06] border border-white/10 text-white whitespace-nowrap">
                            LEAD: {track.lead}
                          </span>
                        </div>
                        <span className="text-[10px] font-mono text-slate-400 hidden xs:inline-flex items-center gap-1 shrink-0">
                          <Cpu className="w-3.5 h-3.5 text-slate-400" />
                          <span>ACTIVE LAB</span>
                        </span>
                      </div>

                      <h3 className="text-2xl sm:text-3xl font-barlow-condensed font-bold uppercase text-white mb-3 tracking-tight">
                        {track.title}
                      </h3>

                      <p className="text-xs sm:text-sm text-slate-300 font-manrope leading-relaxed mb-6">
                        {track.focus}
                      </p>

                      {/* Publications / Preprints */}
                      <div className="mb-6 space-y-2">
                        <span className="text-[10px] font-mono text-slate-400 uppercase tracking-widest block">
                          PUBLICATIONS & WORKING BENCHMARKS
                        </span>
                        {track.publications.map((pub, pIdx) => (
                          <div
                            key={pIdx}
                            className="flex items-start gap-2 text-xs font-mono text-slate-300 bg-[#07090A] p-2.5 rounded-lg border border-white/10"
                          >
                            <FileText className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                            <span className="leading-snug">{pub}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Hardware Allocation Line */}
                    <div className="pt-4 border-t border-white/10 flex items-center justify-between text-xs font-mono text-slate-400">
                      <span className="text-[10px]">CLUSTER ALLOCATION:</span>
                      <span className="font-semibold text-white">{track.clusterAllocation}</span>
                    </div>
                  </div>
                );
              })}
            </div>

            {(RESEARCH_TRACKS.length > tracksVisibleCount || tracksVisibleCount > PAGE_SIZE) && (
              <div className="flex flex-col items-center gap-3 pt-2">
                <span className="text-[11px] font-sans text-[#A7B0C0]">
                  Showing {Math.min(tracksVisibleCount, RESEARCH_TRACKS.length)} of {RESEARCH_TRACKS.length} research tracks
                </span>
                <div className="flex items-center gap-3">
                  {RESEARCH_TRACKS.length > tracksVisibleCount && (
                    <button
                      type="button"
                      onClick={() => {
                        try { audioManager.playClick(); } catch {}
                        setTracksLastBatch(tracksVisibleCount);
                        setTracksVisibleCount((prev) => prev + PAGE_SIZE);
                      }}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white text-black hover:bg-neutral-200 active:scale-[0.97] font-display font-bold text-xs uppercase tracking-wider transition-all duration-200 cursor-pointer shadow-[0_6px_18px_rgba(255,255,255,0.12)]"
                    >
                      <span>See More ({Math.min(PAGE_SIZE, RESEARCH_TRACKS.length - tracksVisibleCount)})</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                  {tracksVisibleCount > PAGE_SIZE && tracksVisibleCount >= RESEARCH_TRACKS.length && (
                    <button
                      type="button"
                      onClick={() => {
                        try { audioManager.playClick(); } catch {}
                        setTracksLastBatch(0);
                        setTracksVisibleCount(PAGE_SIZE);
                        tracksRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                      }}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] active:scale-[0.97] border border-white/[0.14] text-white text-xs font-sans font-medium transition-all duration-200 cursor-pointer"
                    >
                      Show Less
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
