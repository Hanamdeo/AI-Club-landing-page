'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ShieldCheck,
  ChevronDown,
  Linkedin,
  Github,
  Mail,
  ExternalLink,
} from 'lucide-react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useLiveContent } from '@/components/providers/ContentProvider';
import { audioManager } from '@/utils/audioManager';
import MemberPhoto from '@/components/ui/MemberPhoto';
import { useTeamPhotos } from '@/hooks/useTeamPhotos';

if (typeof window !== 'undefined') {
  gsap.registerPlugin(ScrollTrigger);
}

export default function TeamHierarchyTree({ photos: externalPhotos }) {
  const { getCollection } = useLiveContent();
  const teamMembers = getCollection('team', []);
  const TEAM_HIERARCHY_TREE = useMemo(() => {
    const l1 = teamMembers.filter((m) => m.level === 'L1');
    const l2 = teamMembers.filter((m) => m.level === 'L2');
    const l3 = teamMembers.filter((m) => m.level === 'L3');
    const l4 = teamMembers.filter((m) => m.level === 'L4');
    return {
      levels: [
        { rows: [{ members: l1[0] ? [l1[0]] : [] }, { members: l1[1] ? [l1[1]] : [] }] },
        { rows: [{ members: l2 }] },
        { rows: [{ members: l3 }] },
        { rows: [{ members: l4.slice(0, 5) }, { members: l4.slice(5) }] },
      ],
    };
  }, [teamMembers]);

  const containerRef = useRef(null);
  const treeRef = useRef(null);
  const spineRef = useRef(null);
  const progressBarRef = useRef(null);
  const [selectedMember, setSelectedMember] = useState(null);
  const { photos: fetchedPhotos } = useTeamPhotos();
  const photos = externalPhotos || fetchedPhotos;

  useEffect(() => {
    if (typeof window === 'undefined') return;

    // Small delay to ensure DOM and fonts have settled before measuring triggers
    const timer = setTimeout(() => {
      ScrollTrigger.refresh();
    }, 150);

    const ctx = gsap.context(() => {
      // Progress bar scrub at the top
      if (progressBarRef.current && treeRef.current) {
        gsap.to(progressBarRef.current, {
          scaleX: 1,
          ease: 'none',
          scrollTrigger: {
            trigger: treeRef.current,
            start: 'top 85%',
            end: 'bottom 85%',
            scrub: 0.3,
          },
        });
      }

      // Continuous Spine growth scrub
      if (spineRef.current && treeRef.current) {
        gsap.fromTo(
          spineRef.current,
          { scaleY: 0, transformOrigin: 'top center' },
          {
            scaleY: 1,
            ease: 'none',
            scrollTrigger: {
              trigger: treeRef.current,
              start: 'top 80%',
              end: 'bottom 85%',
              scrub: 0.4,
            },
          }
        );
      }

      // Animate each hierarchy level safely (always visible fallback, once: true)
      const levelElements = gsap.utils.toArray('.hierarchy-level');
      levelElements.forEach((levelEl) => {
        const depthVal = levelEl.getAttribute('data-depth');
        const tag = levelEl.querySelector('.level-tag');
        const busLines = levelEl.querySelectorAll('.bus-line');
        const nodeCards = levelEl.querySelectorAll('.member-node');

        // Reveal tag
        if (tag) {
          gsap.fromTo(
            tag,
            { opacity: 0, y: 15 },
            {
              opacity: 1,
              y: 0,
              duration: 0.45,
              ease: 'power2.out',
              clearProps: 'opacity,transform',
              scrollTrigger: {
                trigger: levelEl,
                start: 'top 95%',
                once: true,
              },
            }
          );
        }

        // Expand bus lines horizontally
        if (busLines.length > 0) {
          gsap.fromTo(
            busLines,
            { scaleX: 0 },
            {
              scaleX: 1,
              duration: 0.5,
              ease: 'power2.out',
              transformOrigin: 'center center',
              clearProps: 'transform',
              scrollTrigger: {
                trigger: levelEl,
                start: 'top 95%',
                once: true,
              },
            }
          );
        }

        // Stagger nodes into view without ever hiding them if scroll happens fast
        if (nodeCards.length > 0) {
          gsap.fromTo(
            nodeCards,
            { opacity: 0, y: 20 },
            {
              opacity: 1,
              y: 0,
              duration: 0.5,
              stagger: 0.05,
              ease: 'power2.out',
              clearProps: 'opacity,transform',
              scrollTrigger: {
                trigger: levelEl,
                start: 'top 95%',
                once: true,
              },
            }
          );
        }
      });
    }, containerRef);

    return () => {
      clearTimeout(timer);
      ctx.revert();
    };
  }, []);

  return (
    <div ref={containerRef} className="relative w-full py-4 select-none">
      {/* Top Section Scroll Progress Bar */}
      <div className="sticky top-16 left-0 right-0 h-[2px] bg-white/10 z-30 overflow-hidden mb-6">
        <div
          ref={progressBarRef}
          className="h-full w-full bg-white origin-left scale-x-0 transition-transform shadow-[0_0_8px_#FFFFFF]"
        />
      </div>

      {/* Main Hierarchy Tree Container */}
      <div
        ref={treeRef}
        className="relative max-w-6xl mx-auto px-2 sm:px-4 md:px-6 pb-20"
      >
        {/* Continuous Central Vertical Spine Line */}
        <div
          ref={spineRef}
          className="absolute left-1/2 -translate-x-1/2 top-4 bottom-16 w-[1.5px] bg-gradient-to-b from-white via-white/40 to-white/15 pointer-events-none z-0"
        />

        {/* ================================================================ */}
        {/* LEVEL 1: LEADERSHIP (President & Vice President)                */}
        {/* ================================================================ */}
        <section
          className="hierarchy-level relative z-10 mb-16 sm:mb-20"
          data-depth="L1 // Leadership"
        >
          {/* Level Header Tag */}
          <div className="level-tag flex justify-center mb-6 sm:mb-8">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#0C1014] border border-white/30 backdrop-blur-md shadow-[0_0_16px_rgba(255,255,255,0.12)]">
              <span className="w-1.5 h-1.5 rounded-full bg-white shadow-[0_0_6px_#FFFFFF]" />
              <span className="text-[11px] font-mono font-bold tracking-[0.2em] uppercase text-white">
                LEADERSHIP CADRE
              </span>
            </div>
          </div>

          {/* President Card */}
          <div className="max-w-[340px] sm:max-w-[360px] mx-auto mb-8 sm:mb-10">
            {TEAM_HIERARCHY_TREE.levels[0].rows[0].members[0] && (
              <MemberNodeCard
                member={TEAM_HIERARCHY_TREE.levels[0].rows[0].members[0]}
                photoUrl={TEAM_HIERARCHY_TREE.levels[0].rows[0].members[0]?.imageUrl || photos[TEAM_HIERARCHY_TREE.levels[0].rows[0].members[0]?.id] || null}
                prominent
                onClick={() => setSelectedMember(TEAM_HIERARCHY_TREE.levels[0].rows[0].members[0])}
              />
            )}
          </div>

          {/* Vice President Card */}
          <div className="max-w-[340px] sm:max-w-[360px] mx-auto">
            {TEAM_HIERARCHY_TREE.levels[0].rows[1].members[0] && (
              <MemberNodeCard
                member={TEAM_HIERARCHY_TREE.levels[0].rows[1].members[0]}
                photoUrl={TEAM_HIERARCHY_TREE.levels[0].rows[1].members[0]?.imageUrl || photos[TEAM_HIERARCHY_TREE.levels[0].rows[1].members[0]?.id] || null}
                prominent
                onClick={() => setSelectedMember(TEAM_HIERARCHY_TREE.levels[0].rows[1].members[0])}
              />
            )}
          </div>
        </section>

        {/* ================================================================ */}
        {/* LEVEL 2: ADMINISTRATION (Secretary & Treasurer)                  */}
        {/* ================================================================ */}
        <section
          className="hierarchy-level relative z-10 mb-20 sm:mb-24"
          data-depth="L2 // Administration"
        >
          {/* Level Header Tag */}
          <div className="level-tag flex justify-center mb-8 sm:mb-10">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#0C1014] border border-white/25 backdrop-blur-md shadow-[0_0_14px_rgba(255,255,255,0.1)]">
              <span className="w-1.5 h-1.5 rounded-full bg-slate-300" />
              <span className="text-[11px] font-mono font-bold tracking-[0.2em] uppercase text-white">
                ADMINISTRATION & FISCAL
              </span>
            </div>
          </div>

          {/* 2-Column Pair Grid with Horizontal Bus Connector */}
          <div className="relative max-w-xl mx-auto pt-6">
            {/* Bus Line joining the 2 nodes */}
            <div className="bus-line hidden sm:block absolute top-0 left-[25%] right-[25%] h-[1.5px] bg-white/30" />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 sm:gap-8">
              {TEAM_HIERARCHY_TREE.levels[1].rows[0].members.map((member) => (
                <div key={member.id} className="relative">
                  {/* Vertical stem connecting node to bus */}
                  <div className="hidden sm:block absolute -top-6 left-1/2 -translate-x-1/2 w-[1.5px] h-6 bg-white/30" />
                  <MemberNodeCard
                    member={member}
                    photoUrl={photos[member.id] || null}
                    onClick={() => setSelectedMember(member)}
                  />
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ================================================================ */}
        {/* LEVEL 3: CORE HEADS (6 Domain Leads)                             */}
        {/* ================================================================ */}
        <section
          className="hierarchy-level relative z-10 mb-20 sm:mb-24"
          data-depth="L3 // Core Heads"
        >
          {/* Level Header Tag */}
          <div className="level-tag flex justify-center mb-8 sm:mb-10">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#0C1014] border border-white/25 backdrop-blur-md shadow-[0_0_14px_rgba(255,255,255,0.1)]">
              <span className="w-1.5 h-1.5 rounded-full bg-slate-300" />
              <span className="text-[11px] font-mono font-bold tracking-[0.2em] uppercase text-white">
                CORE TECHNICAL & DOMAIN HEADS
              </span>
            </div>
          </div>

          {/* 7-Column Grid with Horizontal Bus */}
          <div className="relative w-full pt-6">
            {/* Bus Line spanning across columns */}
            <div className="bus-line hidden xl:block absolute top-0 left-[7.14%] right-[7.14%] h-[1.5px] bg-white/30" />

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7 gap-3 sm:gap-4">
              {TEAM_HIERARCHY_TREE.levels[2].rows[0].members.map((member) => (
                <div key={member.id} className="relative">
                  {/* Vertical stem connecting node to bus */}
                  <div className="hidden xl:block absolute -top-6 left-1/2 -translate-x-1/2 w-[1.5px] h-6 bg-white/30" />
                  <MemberNodeCard
                    member={member}
                    photoUrl={photos[member.id] || null}
                    compact
                    onClick={() => setSelectedMember(member)}
                  />
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ================================================================ */}
        {/* LEVEL 4: SUB-HEADS & COORDINATORS (2 Rows of 5)                  */}
        {/* ================================================================ */}
        <section
          className="hierarchy-level relative z-10"
          data-depth="L4 // Sub-Heads & Coordinators"
        >
          {/* Level Header Tag */}
          <div className="level-tag flex justify-center mb-8 sm:mb-10">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#0C1014] border border-white/25 backdrop-blur-md shadow-[0_0_14px_rgba(255,255,255,0.1)]">
              <span className="w-1.5 h-1.5 rounded-full bg-slate-300" />
              <span className="text-[11px] font-mono font-bold tracking-[0.2em] uppercase text-white">
                SUB-HEADS & COORDINATORS
              </span>
            </div>
          </div>

          {/* Row 1 of 5 */}
          <div className="relative w-full pt-6 mb-8 sm:mb-10">
            <div className="bus-line hidden lg:block absolute top-0 left-[10%] right-[10%] h-[1.5px] bg-white/25" />
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
              {TEAM_HIERARCHY_TREE.levels[3].rows[0].members.map((member) => (
                <div key={member.id} className="relative">
                  <div className="hidden lg:block absolute -top-6 left-1/2 -translate-x-1/2 w-[1.5px] h-6 bg-white/25" />
                  <MemberNodeCard
                    member={member}
                    photoUrl={photos[member.id] || null}
                    compact
                    onClick={() => setSelectedMember(member)}
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Row 2 of 5 */}
          <div className="relative w-full pt-6">
            <div className="bus-line hidden lg:block absolute top-0 left-[10%] right-[10%] h-[1.5px] bg-white/25" />
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
              {TEAM_HIERARCHY_TREE.levels[3].rows[1].members.map((member) => (
                <div key={member.id} className="relative">
                  <div className="hidden lg:block absolute -top-6 left-1/2 -translate-x-1/2 w-[1.5px] h-6 bg-white/25" />
                  <MemberNodeCard
                    member={member}
                    photoUrl={photos[member.id] || null}
                    compact
                    onClick={() => setSelectedMember(member)}
                  />
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Quick Profile Modal Preview */}
      {selectedMember && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md transition-opacity"
          onClick={() => setSelectedMember(null)}
        >
          <div
            className="relative w-full max-w-lg max-h-[90vh] overflow-y-auto p-5 sm:p-8 rounded-2xl bg-[#0C1014] border border-white/25 shadow-[0_16px_48px_rgba(0,0,0,0.8)] text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setSelectedMember(null)}
              className="absolute top-3.5 right-3.5 sm:top-4 sm:right-4 w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-slate-400 hover:text-white transition-colors cursor-pointer"
            >
              ✕
            </button>

            <div className="flex items-center gap-3.5 sm:gap-4 mb-4 sm:mb-5 pr-8">
              <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl overflow-hidden bg-[#14181C] border border-white/30 flex items-center justify-center text-xl sm:text-2xl font-bold font-barlow-condensed text-white shadow-[0_0_16px_rgba(255,255,255,0.15)] shrink-0">
                <MemberPhoto
                  src={photos[selectedMember.id] || selectedMember.image || null}
                  name={selectedMember.name}
                  initials={selectedMember.initials}
                  sizes="64px"
                  imgClassName="w-full h-full object-cover"
                  fallbackClassName="w-full h-full flex items-center justify-center text-xl sm:text-2xl font-bold font-barlow-condensed text-white select-none"
                />
              </div>
              <div className="min-w-0">
                <span className="text-[9px] sm:text-[10px] font-mono px-2 py-0.5 rounded-full bg-white/10 border border-white/20 text-slate-300 uppercase block truncate max-w-fit">
                  {selectedMember.level} • {selectedMember.levelTitle}
                </span>
                <h3 className="text-xl sm:text-2xl font-barlow-condensed font-bold uppercase tracking-tight text-white mt-1 break-words">
                  {selectedMember.name}
                </h3>
                <p className="text-xs font-mono text-slate-300 uppercase">
                  {selectedMember.role}
                </p>
              </div>
            </div>

            <p className="text-xs sm:text-sm text-slate-300 font-manrope leading-relaxed mb-5 sm:mb-6">
              {selectedMember.bio}
            </p>

            <div className="pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs font-mono text-slate-400">
              <span className="truncate">{selectedMember.department}</span>
              <div className="flex items-center gap-3">
                {selectedMember.linkedin && (
                  <a
                    href={selectedMember.linkedin}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-white transition-colors"
                  >
                    <Linkedin className="w-4 h-4" />
                  </a>
                )}
                {selectedMember.email && (
                  <a
                    href={`mailto:${selectedMember.email}`}
                    className="hover:text-white transition-colors"
                  >
                    <Mail className="w-4 h-4" />
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Individual Node Card representing a member in the hierarchy.
 * Opacity is set to 100% by default so it never stays invisible during load.
 */
function MemberNodeCard({ member, photoUrl = null, prominent = false, compact = false, onClick }) {
  if (!member) return null;

  return (
    <div
      onClick={onClick}
      className={`member-node group relative rounded-2xl bg-[#0E1215] border transition-all duration-200 cursor-pointer flex flex-col items-center justify-center text-center opacity-100 ${
        prominent
          ? 'p-6 sm:p-7 border-white/35 hover:border-white shadow-[0_8px_32px_rgba(0,0,0,0.6)] hover:shadow-[0_0_30px_rgba(255,255,255,0.2)]'
          : compact
          ? 'p-3.5 sm:p-4 border-white/20 hover:border-white/50 shadow-[0_4px_16px_rgba(0,0,0,0.5)] hover:shadow-[0_0_18px_rgba(255,255,255,0.15)]'
          : 'p-5 sm:p-6 border-white/25 hover:border-white/60 shadow-[0_6px_24px_rgba(0,0,0,0.5)] hover:shadow-[0_0_22px_rgba(255,255,255,0.18)]'
      } hover:-translate-y-1`}
    >
      {/* Node Profile Photo / Initials Avatar */}
      <div
        className={`rounded-full overflow-hidden flex items-center justify-center border transition-all duration-300 ${
          prominent
            ? 'w-16 h-16 mb-3 bg-[#14181C] border-white/30 text-white font-barlow-condensed font-bold text-2xl shadow-[0_0_16px_rgba(255,255,255,0.15)] group-hover:scale-105'
            : compact
            ? 'w-10 h-10 mb-2 bg-[#14181C] border-white/25 text-slate-200 font-barlow-condensed font-bold text-sm shadow-sm group-hover:scale-105'
            : 'w-12 h-12 mb-2.5 bg-[#14181C] border-white/30 text-white font-barlow-condensed font-bold text-base shadow-[0_0_12px_rgba(255,255,255,0.1)] group-hover:scale-105'
        }`}
      >
        <MemberPhoto
          src={photoUrl || member.image || null}
          name={member.name}
          initials={member.initials}
          sizes="64px"
          imgClassName="w-full h-full object-cover"
          fallbackClassName="w-full h-full flex items-center justify-center select-none"
        />
      </div>

      {/* Role Monospace Pill */}
      <span
        className={`font-mono uppercase tracking-wider block font-semibold truncate max-w-full ${
          prominent
            ? 'text-[11px] text-slate-300 mb-1'
            : compact
            ? 'text-[9px] text-slate-300 mb-0.5'
            : 'text-[10px] text-slate-300 mb-1'
        }`}
      >
        {member.role}
      </span>

      {/* Name Heading */}
      <strong
        className={`font-barlow-condensed font-bold uppercase tracking-tight text-white block leading-tight break-words max-w-full ${
          prominent
            ? 'text-xl sm:text-2xl'
            : compact
            ? 'text-sm sm:text-base'
            : 'text-base sm:text-lg'
        }`}
      >
        {member.name}
      </strong>

      {/* Quick Domain Tag */}
      {member.domain && !compact && (
        <span className="text-[9px] font-mono text-slate-400 mt-2 px-2.5 py-0.5 rounded-full bg-white/[0.06] border border-white/[0.1] truncate max-w-full">
          {member.domain}
        </span>
      )}
    </div>
  );
}
