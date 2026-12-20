'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowLeft, Radio, AlertTriangle } from 'lucide-react';

export default function NotFound() {
  return (
    <main className="relative min-h-screen w-full bg-[#07090A] flex items-center justify-center p-6 text-white font-manrope select-none overflow-hidden">
      <div className="absolute inset-0 bg-facility-grid opacity-20 pointer-events-none" />
      <div className="absolute top-1/4 right-1/3 w-96 h-96 bg-[radial-gradient(circle_at_center,rgba(255,255,255,0.08)_0%,transparent_70%)] pointer-events-none" />
      <div className="relative z-10 max-w-md w-full p-8 rounded-2xl bg-[#0C1014]/90 border border-white/10 shadow-[0_4px_24px_rgba(0,0,0,0.4)] text-center">
        <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-[#07090A] border border-white/20 mb-6 text-white">
          <AlertTriangle className="w-6 h-6 animate-pulse" />
        </div>

        <p className="text-xs font-mono text-[#E2E8F0] uppercase tracking-widest mb-2">
          Error 404 • Page Not Found
        </p>

        <h1 className="text-3xl sm:text-4xl font-barlow-condensed font-bold uppercase tracking-tight mb-3 text-white">
          Page Not Found
        </h1>

        <p className="text-sm text-slate-300 font-manrope mb-8 leading-relaxed">
          The requested page does not exist or has been moved.
        </p>

        <Link
          href="/"
          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-[#FFFFFF] to-[#E2E8F0] text-black font-bold text-xs font-mono uppercase tracking-wider transition-all shadow-[0_0_14px_rgba(255,255,255,0.4)] hover:brightness-95"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Return to Facility Entrance</span>
        </Link>
      </div>
    </main>
  );
}
