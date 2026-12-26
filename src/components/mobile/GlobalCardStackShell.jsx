'use client';

import React, { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';

const MobileCardStack = dynamic(() => import('./MobileCardStack'), {
  ssr: false,
});

/**
 * GlobalCardStackShell
 * Mounts mobile sticky card stacking across every public subpage while keeping
 * desktop bundles untouched, / handled by MobileSwarmExperience, and /manali excluded.
 */
export default function GlobalCardStackShell() {
  const pathname = usePathname();
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const check = () => {
      setIsMobile(window.innerWidth < 768);
    };
    check();
    window.addEventListener('resize', check, { passive: true });
    return () => window.removeEventListener('resize', check);
  }, []);

  if (!isMobile) return null;
  if (!pathname || pathname === '/' || pathname.startsWith('/manali')) return null;

  return <MobileCardStack pathname={pathname} />;
}
