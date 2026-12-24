'use client';

import React from 'react';
import Link from 'next/link';
import { Users, ArrowRight, ArrowDown, MessageSquare, ShieldCheck } from 'lucide-react';
import { ZONE_TEAM } from '@/data/clubData';
import { audioManager } from '@/utils/audioManager';

/**
 * Zone 03: Community Zone
 * Collaborative aisle & open HUD architecture.
 * Content revealed: Group discussions, workshops and club culture.
 */
export default function Zone3Community({ onNextZone }) {
  // Weekly Discussion / Workshop Topics
  const discussions = [
    {
      topic: 'Latent Chain-of-Thought & Test-Time Search',
      time: 'Thursdays 18:00',
      venue: 'Computing Lab 02',
      badge: 'Active Debate',
      attendees: '45+ Researchers',
    },
    {
      topic: 'Sparse Attention & Sub-Millisecond KV Caches',
      time: 'Saturdays 14:00',
      venue: 'Systems Server Room',
      badge: 'Systems Deep Dive',
      attendees: '30+ Builders',
    },
    {
      topic: 'Agentic Tool-Use Protocols (MCP & Sandboxing)',
      time: 'Bi-Weekly Wednesdays',
      venue: 'Innovation Hub',
      badge: 'Architecture Track',
      attendees: '60+ Members',
    },
  ];

  return (
    <div className="w-full select-none font-sans safe-viewport-card custom-scrollbar">
      <div className="glass-panel p-5 sm:p-6 rounded-2xl relative shadow-[0_16px_48px_rgba(0,0,0,0.65)]">
        {/* Top Telemetry Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 mb-4 border-b border-white/[0.12] text-[10px] font-mono">
          <div className="flex items-center gap-2 text-white">
            <span className="w-2 h-2 rounded-full bg-white animate-pulse shadow-[0_0_8px_rgba(255,255,255,0.8)]" />
            <span className="font-bold tracking-widest uppercase">
              ZONE 03 // COMMUNITY AISLE
            </span>
          </div>
          <div className="flex items-center gap-1.5 text-slate-300">
            <Users className="w-3.5 h-3.5 text-white" />
            <span className="tracking-tight uppercase">
              450+ MEMBERS • 6 GROUPS
            </span>
          </div>
        </div>

        {/* Section Heading */}
        <div className="mb-4">
          <h2 className="text-2xl sm:text-3xl font-display font-bold text-white tracking-tight mb-1.5 drop-shadow-[0_2px_12px_rgba(0,0,0,0.9)]">
            Discussions, Workshops & Culture
          </h2>
          <p className="text-xs sm:text-[13px] text-slate-200 font-sans leading-relaxed drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)]">
            Where research preprints meet practical deployment. Peer-to-peer reading circles, architectural debates, and open-source contributions.
          </p>
        </div>

        {/* Discussions & Community Open Stack (Fits cleanly opposite the 3D robot) */}
        <div className="flex flex-col gap-4 mb-5">
          {/* Weekly Reading Circles & Discussions */}
          <div className="flex flex-col gap-2.5">
            <div className="text-[10px] font-mono text-slate-300 uppercase tracking-widest flex items-center gap-2 font-semibold">
              <MessageSquare className="w-3.5 h-3.5 text-white" />
              <span>WEEKLY DISCUSSIONS & WORKING GROUPS</span>
            </div>

            <div className="space-y-2.5">
              {discussions.map((d, i) => (
                <div
                  key={i}
                  className="rounded-xl p-3.5 glass-card transition-all duration-200"
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-white/[0.10] text-slate-200 border border-white/20 font-semibold">
                      {d.badge}
                    </span>
                    <span className="text-[10px] font-mono text-slate-400 font-medium">
                      {d.time}
                    </span>
                  </div>
                  <h4 className="text-xs sm:text-sm font-display font-bold text-white mb-1 drop-shadow-sm">
                    {d.topic}
                  </h4>
                  <div className="flex items-center justify-between text-[10px] font-mono text-slate-300">
                    <span>{d.venue}</span>
                    <span className="text-white font-semibold">{d.attendees}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Student Leadership & Mentors Cadre */}
          <div className="border-t border-white/[0.12] pt-3.5">
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <div className="text-[10px] font-mono text-slate-300 uppercase tracking-widest flex items-center gap-2 font-semibold">
                <ShieldCheck className="w-3.5 h-3.5 text-white" />
                <span>LEADERSHIP CADRE</span>
              </div>
              <Link
                href="/team"
                onClick={() => audioManager.playClick()}
                className="flex items-center gap-1.5 text-[10px] font-mono text-slate-200 hover:text-white transition-colors group pointer-events-auto"
              >
                <span className="font-semibold">ALL TEAM</span>
                <ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {ZONE_TEAM.members.slice(0, 3).map((m, idx) => (
                <div key={idx} className="flex items-center gap-2.5 p-2.5 rounded-xl glass-card">
                  <div className="w-8 h-8 rounded-lg bg-white/[0.10] border border-white/20 flex items-center justify-center text-[11px] font-mono font-bold text-white shrink-0">
                    {m.initials}
                  </div>
                  <div className="min-w-0">
                    <div className="text-[11px] font-display font-bold text-white truncate">
                      {m.name}
                    </div>
                    <div className="text-[9px] font-sans text-slate-300 truncate">
                      {m.role}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Bottom Actions Bar */}
        <div className="pt-4 border-t border-white/[0.12] flex flex-wrap items-center justify-between gap-4">
          <span className="text-[11px] font-mono text-slate-400">
            DISCUSSIONS OPEN TO ALL COLLEGIATE STUDENTS
          </span>

          {onNextZone && (
            <button
              onClick={() => {
                audioManager.playWhoosh();
                onNextZone();
              }}
              className="flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.18] text-xs font-mono text-slate-200 hover:text-white transition-colors cursor-pointer border border-white/20 btn-tactile pointer-events-auto"
            >
              <span>DESCEND TO RESEARCH ZONE</span>
              <ArrowDown className="w-3.5 h-3.5 text-white" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
