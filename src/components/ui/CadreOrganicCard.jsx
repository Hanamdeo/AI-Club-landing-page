'use client';

import React from 'react';
import { Linkedin, Github, Mail } from 'lucide-react';
import MemberPhoto from '@/components/ui/MemberPhoto';

/**
 * 8 Organic Blob Shape presets mirroring the asymmetric artistic shapes in the design reference.
 */
const BLOB_VARIANTS = [
  {
    outer: '60% 40% 30% 70% / 60% 30% 70% 40%',
    inner: '55% 45% 35% 65% / 55% 35% 65% 45%',
    rotate: '-3deg',
  },
  {
    outer: '40% 60% 65% 35% / 40% 45% 55% 60%',
    inner: '45% 55% 60% 40% / 45% 50% 50% 55%',
    rotate: '2deg',
  },
  {
    outer: '50% 50% 30% 70% / 55% 65% 35% 45%',
    inner: '48% 52% 35% 65% / 50% 60% 40% 50%',
    rotate: '-2deg',
  },
  {
    outer: '70% 30% 50% 50% / 30% 60% 40% 70%',
    inner: '65% 35% 45% 55% / 35% 55% 45% 65%',
    rotate: '4deg',
  },
  {
    outer: '35% 65% 60% 40% / 60% 35% 65% 40%',
    inner: '40% 60% 55% 45% / 55% 40% 60% 45%',
    rotate: '-4deg',
  },
  {
    outer: '55% 45% 70% 30% / 45% 55% 45% 55%',
    inner: '50% 50% 65% 35% / 45% 50% 50% 55%',
    rotate: '3deg',
  },
  {
    outer: '45% 55% 40% 60% / 65% 40% 60% 35%',
    inner: '45% 55% 45% 55% / 60% 45% 55% 40%',
    rotate: '-1deg',
  },
  {
    outer: '65% 35% 55% 45% / 40% 65% 35% 60%',
    inner: '60% 40% 50% 50% / 45% 60% 40% 55%',
    rotate: '2deg',
  },
];

/**
 * CadreOrganicCard
 * Implements the editorial off-white organic blob team directory layout:
 * - Off-white / ivory organic backdrop blob matching website theme
 * - Full-color portrait photo with very thin black border
 * - Minimalist info: Position -> Name -> Official LinkedIn Profile
 */
export default function CadreOrganicCard({ member, index = 0, photoUrl = null }) {
  const variant = BLOB_VARIANTS[index % BLOB_VARIANTS.length];
  const photoSrc = photoUrl || member.image || null;

  return (
    <div className="group relative flex flex-col items-center text-center transition-all duration-300 hover:-translate-y-1.5">
      {/* 1. Off-White / Ivory Organic Blob + Full-Color Photo Frame */}
      <div className="relative w-44 h-48 sm:w-48 sm:h-52 mb-4 flex items-center justify-center">
        {/* Organic Off-White / Ivory Blob Backdrop */}
        <div
          className="absolute inset-0 bg-gradient-to-tr from-[#E6E2D8] via-[#F2EFE8] to-[#DDD8CE] transition-all duration-500 shadow-[0_8px_32px_rgba(230,226,216,0.30)] group-hover:shadow-[0_12px_42px_rgba(242,239,232,0.55)] group-hover:scale-105"
          style={{
            borderRadius: variant.outer,
            transform: `rotate(${variant.rotate})`,
          }}
        />

        {/* Soft warm off-white atmospheric glow halo behind blob */}
        <div
          className="absolute -inset-2 bg-[#E6E2D8]/18 blur-xl pointer-events-none rounded-full transition-opacity group-hover:opacity-90 opacity-50"
        />

        {/* Person Portrait in Full Vibrant Color with Thin Black Border */}
        <div
          className="relative z-10 w-36 h-44 sm:w-40 sm:h-48 overflow-hidden border border-black/90 transition-all duration-300 group-hover:scale-105 shadow-[0_0_0_1px_rgba(0,0,0,0.85)] bg-[#0E1215]"
          style={{
            borderRadius: variant.inner,
          }}
        >
          <MemberPhoto
            src={photoSrc}
            name={member.name}
            initials={member.initials}
            sizes="(max-width: 640px) 144px, 160px"
            imgClassName="w-full h-full object-cover transition-all duration-500 pointer-events-none"
            fallbackClassName="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#181D23] via-[#11151A] to-[#0A0D10] text-white/90 font-barlow-condensed font-bold text-4xl sm:text-5xl tracking-wider select-none"
          />
        </div>
      </div>

      {/* 2. Position / Role (Top Line) */}
      <span className="text-[11px] sm:text-xs font-mono text-slate-300 uppercase tracking-wider block mb-1 font-medium">
        {member.role}
      </span>

      {/* 3. Name (Bold White Heading) */}
      <h3 className="text-xl sm:text-2xl font-barlow-condensed font-bold uppercase text-white tracking-tight leading-tight mb-2">
        {member.name}
      </h3>

      {/* 4. Contact & Social Links */}
      <div className="flex items-center justify-center gap-2 mt-1">
        {member.linkedin && (
          <a
            href={member.linkedin}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${member.name} LinkedIn`}
            className="p-1.5 rounded-lg bg-white/5 border border-white/10 text-[#0A66C2] hover:text-[#2884E0] hover:bg-[#0A66C2]/15 hover:border-[#0A66C2]/40 transition-all cursor-pointer shadow-sm hover:scale-110"
          >
            <Linkedin className="w-3.5 h-3.5" />
          </a>
        )}
        {member.github && (
          <a
            href={member.github}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${member.name} GitHub`}
            className="p-1.5 rounded-lg bg-white/5 border border-white/10 text-slate-300 hover:text-white hover:bg-white/10 hover:border-white/30 transition-all cursor-pointer shadow-sm hover:scale-110"
          >
            <Github className="w-3.5 h-3.5" />
          </a>
        )}
        {member.email && (
          <a
            href={`mailto:${member.email}`}
            aria-label={`Email ${member.name}`}
            className="p-1.5 rounded-lg bg-white/5 border border-white/10 text-slate-300 hover:text-white hover:bg-white/10 hover:border-white/30 transition-all cursor-pointer shadow-sm hover:scale-110"
          >
            <Mail className="w-3.5 h-3.5" />
          </a>
        )}
        {!member.linkedin && !member.github && !member.email && (
          <span className="text-[11px] font-mono text-slate-400">
            {member.department || 'MITS Gwalior'}
          </span>
        )}
      </div>
    </div>
  );
}
