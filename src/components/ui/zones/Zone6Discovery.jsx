'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Send, CheckCircle, ChevronUp, ArrowUpRight, Github, Disc as Discord, Linkedin, Twitter, Compass, ShieldCheck, Calendar, BookOpen, Code, Users } from 'lucide-react';
import { ZONE_EXIT, CLUB_META } from '@/data/clubData';
import { audioManager } from '@/utils/audioManager';

/**
 * Zone 06: Discovery / Exit Zone
 * Final landmark and navigation hub (Projection Chamber).
 * Content revealed: Join the club, explore pages and contact links.
 */
export default function Zone6Discovery({ onReturnTop }) {
  const [submitted, setSubmitted] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    domain: ZONE_EXIT.formFields[2].options[0],
    portfolio: '',
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    if (formData.name && formData.email) {
      audioManager.playBeep(1200, 0.15);
      setSubmitted(true);
    }
  };

  const directoryPortals = [
    { label: 'Operations & Events', desc: 'Hackathons & code sprints', href: '/events', icon: Calendar, color: '#FFFFFF' },
    { label: 'Research Commons', desc: '4 active reading tracks', href: '/research', icon: BookOpen, color: '#FFFFFF' },
    { label: 'Project Archive', desc: '32 shipped repositories', href: '/projects', icon: Code, color: '#FFFFFF' },
    { label: 'Leadership Cadre', desc: 'Student leads & mentors', href: '/team', icon: Users, color: '#FFFFFF' },
    { label: 'Foundational Charter', desc: 'Three innovation pillars', href: '/about', icon: Compass, color: '#FFFFFF' },
    { label: 'Clearance Portal', desc: 'Full intake application', href: '/join', icon: ShieldCheck, color: '#FFFFFF' },
  ];

  return (
    <div className="w-full select-none font-sans safe-viewport-card custom-scrollbar">
      <div className="glass-panel p-5 sm:p-6 rounded-2xl relative shadow-[0_16px_48px_rgba(0,0,0,0.65)]">
        {/* Top Telemetry Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 mb-4 border-b border-white/[0.12] text-[10px] font-mono">
          <div className="flex items-center gap-2 text-white">
            <span className="w-2 h-2 rounded-full bg-white animate-pulse shadow-[0_0_8px_#FFFFFF]" />
            <span className="font-bold tracking-widest uppercase">
              ZONE 06 // DISCOVERY & INTAKE HUB
            </span>
          </div>
          <div className="flex items-center gap-1.5 text-slate-300">
            <span className="tracking-tight uppercase">
              ALL ARCHIVES OPEN
            </span>
          </div>
        </div>

        {/* Section Heading */}
        <div className="mb-4">
          <h2 className="text-2xl sm:text-3xl font-display font-bold text-white tracking-tight mb-1.5 drop-shadow-[0_2px_12px_rgba(0,0,0,0.9)]">
            The Future Is Built Together
          </h2>
          <p className="text-xs sm:text-[13px] text-slate-200 font-sans leading-relaxed drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)]">
            Apply for research clearance, join working groups, or explore dedicated facility branches across the collective.
          </p>
        </div>

        {/* Main Stack: Intake Form above Directory Portals (Fits cleanly opposite the 3D robot) */}
        <div className="flex flex-col gap-5 mb-4">
          {/* Quick Clearance Application */}
          <div className="flex flex-col justify-between">
            <div>
              <div className="text-[10px] font-mono text-slate-300 uppercase tracking-widest flex items-center gap-2 mb-2.5">
                <ShieldCheck className="w-3.5 h-3.5 text-white" />
                <span>MEMBERSHIP INTAKE PROTOCOL</span>
              </div>

              {submitted ? (
                <div className="py-4 border-l-2 border-white pl-4 my-2">
                  <CheckCircle className="w-7 h-7 text-white mb-1.5" />
                  <div className="text-sm font-display font-bold text-white mb-1">
                    Clearance Dispatch Logged
                  </div>
                  <p className="text-xs text-slate-300 font-sans">
                    Welcome to AI Club. A coordinator will verify your intake credentials shortly.
                  </p>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-2.5 pointer-events-auto">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="text-[10px] font-mono text-slate-300 uppercase tracking-wider block mb-1">
                        Full Name
                      </label>
                      <input
                        type="text"
                        required
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        placeholder="e.g. Alex Mercer"
                        className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/20 text-xs font-mono text-white placeholder-slate-500 focus:outline-none focus:border-white transition-colors"
                      />
                    </div>

                    <div>
                      <label className="text-[10px] font-mono text-slate-300 uppercase tracking-wider block mb-1">
                        Institutional Email
                      </label>
                      <input
                        type="email"
                        required
                        value={formData.email}
                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                        placeholder="student@mitsgwl.ac.in"
                        className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/20 text-xs font-mono text-white placeholder-slate-500 focus:outline-none focus:border-white transition-colors"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-[10px] font-mono text-slate-300 uppercase tracking-wider block mb-1">
                      Primary Focus Domain
                    </label>
                    <select
                      value={formData.domain}
                      onChange={(e) => setFormData({ ...formData, domain: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/20 text-xs font-mono text-white focus:outline-none focus:border-white transition-colors"
                    >
                      {ZONE_EXIT.formFields[2].options.map((opt, i) => (
                        <option key={i} value={opt} className="bg-[#121617] text-white">
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>

                  <button
                    type="submit"
                    className="w-full mt-1 py-2 px-4 rounded-lg bg-white hover:bg-slate-200 text-[#0A0D10] font-display font-bold text-xs uppercase tracking-wider transition-all cursor-pointer flex items-center justify-center gap-2 shadow-[0_4px_16px_rgba(255,255,255,0.25)] btn-tactile pointer-events-auto"
                  >
                    <Send className="w-3.5 h-3.5 text-[#0A0D10]" />
                    <span>TRANSMIT CLEARANCE APPLICATION</span>
                  </button>
                </form>
              )}
            </div>

            {/* Social Channels */}
            <div className="pt-3 border-t border-white/[0.10] mt-3 flex items-center justify-between text-xs text-slate-300 pointer-events-auto">
              <span className="font-mono text-[10px]">FACILITY CHANNELS:</span>
              <div className="flex items-center gap-4">
                <a href={CLUB_META.socials.github} target="_blank" rel="noreferrer" className="hover:text-white transition-colors" aria-label="GitHub">
                  <Github className="w-4 h-4" />
                </a>
                <a href={CLUB_META.socials.discord} target="_blank" rel="noreferrer" className="hover:text-white transition-colors" aria-label="Discord">
                  <Discord className="w-4 h-4" />
                </a>
                <a href={CLUB_META.socials.linkedin} target="_blank" rel="noreferrer" className="hover:text-white transition-colors" aria-label="LinkedIn">
                  <Linkedin className="w-4 h-4" />
                </a>
                <a href={CLUB_META.socials.twitter} target="_blank" rel="noreferrer" className="hover:text-white transition-colors" aria-label="Twitter">
                  <Twitter className="w-4 h-4" />
                </a>
              </div>
            </div>
          </div>

          {/* Complete Navigation Hub Directory */}
          <div className="border-t border-white/[0.12] pt-3.5 flex flex-col justify-between">
            <div>
              <div className="text-[10px] font-mono text-slate-300 uppercase tracking-widest flex items-center gap-2 mb-2.5 font-semibold">
                <Compass className="w-3.5 h-3.5 text-white" />
                <span>EXPLORE DEDICATED FACILITY HUBS</span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pointer-events-auto">
                {directoryPortals.map((portal, idx) => {
                  const Icon = portal.icon;
                  return (
                    <Link
                      key={idx}
                      href={portal.href}
                      onClick={() => audioManager.playClick()}
                      className="group p-2.5 rounded-xl glass-card hover:border-white/50 transition-all flex flex-col justify-between"
                    >
                      <div className="flex items-center justify-between mb-1.5">
                        <Icon className="w-3.5 h-3.5 text-white" />
                        <ArrowUpRight className="w-3 h-3 text-slate-400 group-hover:text-white group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                      </div>
                      <div>
                        <div className="text-[11px] font-display font-bold text-white group-hover:text-slate-100 transition-colors leading-tight">
                          {portal.label}
                        </div>
                        <div className="text-[9px] font-sans text-slate-300 mt-0.5 line-clamp-1">
                          {portal.desc}
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </div>

            {/* Institution credit */}
            <div className="pt-2.5 border-t border-white/[0.10] mt-3 text-[10px] font-mono text-slate-400">
              DEPARTMENT OF COMPUTER SCIENCE & ENGINEERING • MITS GWALIOR
            </div>
          </div>
        </div>

        {/* Bottom Actions Bar: Return to Top */}
        <div className="pt-4 border-t border-white/[0.12] flex flex-wrap items-center justify-between gap-4">
          <span className="text-[11px] font-mono text-slate-400">
            {CLUB_META.tagline}
          </span>

          {onReturnTop && (
            <button
              onClick={() => {
                audioManager.playWhoosh();
                onReturnTop();
              }}
              className="flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.18] text-xs font-mono text-slate-200 hover:text-white transition-colors cursor-pointer border border-white/20 btn-tactile pointer-events-auto"
            >
              <span>RETURN TO CORRIDOR ENTRANCE</span>
              <ChevronUp className="w-3.5 h-3.5 text-white" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
