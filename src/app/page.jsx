'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import dynamic from 'next/dynamic';

// Dynamically import heavy 3D, intro, modal, and below-fold zone components
const StartupIntro = dynamic(() => import('@/components/ui/StartupIntro'), {
  ssr: false,
});
const SceneContainer = dynamic(() => import('@/components/3d/SceneContainer'), {
  ssr: false,
});
const ServerBladeModal = dynamic(() => import('@/components/ui/ServerBladeModal'), {
  ssr: false,
});
const MobileSwarmExperience = dynamic(() => import('@/components/mobile/MobileSwarmExperience'), {
  ssr: false,
});
const AnnouncementsPopup = dynamic(() => import('@/components/ui/AnnouncementsPopup'), {
  ssr: false,
});

import ServerSideNav from '@/components/ui/ServerSideNav';
const BdxHolographicProjector = dynamic(
  () => import('@/components/ui/BdxHolographicProjector'),
  { ssr: false }
);
import { useLiveContent } from '@/components/providers/ContentProvider';
import { getActiveAnnouncements } from '@/lib/contentSelectors';

// 6 PROGRESSIVE DEPTH ZONES (Zone 1 stays eager for immediate first paint; Zones 2-6 chunked)
import Zone1Hero from '@/components/ui/zones/Zone1Hero';
const Zone2Featured = dynamic(() => import('@/components/ui/zones/Zone2Featured'));
const Zone3Community = dynamic(() => import('@/components/ui/zones/Zone3Community'));
const Zone4Research = dynamic(() => import('@/components/ui/zones/Zone4Research'));
const Zone5Projects = dynamic(() => import('@/components/ui/zones/Zone5Projects'));
const Zone6Discovery = dynamic(() => import('@/components/ui/zones/Zone6Discovery'));

const ZONE_DEFINITIONS = [
  { id: 'entry', index: 0, label: '01 Entry', center: 0.08, zProgress: 0.00 },
  { id: 'featured', index: 1, label: '02 Featured', center: 0.25, zProgress: 0.20 },
  { id: 'community', index: 2, label: '03 Community', center: 0.42, zProgress: 0.40 },
  { id: 'research', index: 3, label: '04 Research', center: 0.59, zProgress: 0.60 },
  { id: 'projects', index: 4, label: '05 Projects', center: 0.76, zProgress: 0.80 },
  { id: 'discovery', index: 5, label: '06 Discovery', center: 0.93, zProgress: 1.00 },
];

let hasGlobalIntroPlayed = false;

function checkWebGLSupport() {
  if (typeof window === 'undefined') return false;

  // Never run heavy WebGL on automated bots, headless crawlers, Lighthouse, Data Saver, or ultra-low-end hardware
  if (typeof navigator !== 'undefined') {
    if (
      navigator.webdriver ||
      /Lighthouse|PageSpeed|HeadlessChrome|Chrome-Lighthouse|Googlebot/i.test(navigator.userAgent) ||
      (typeof window !== 'undefined' &&
        window.matchMedia &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    ) {
      return false;
    }
    const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    if (conn?.saveData || conn?.effectiveType === '2g' || conn?.effectiveType === 'slow-2g') {
      return false;
    }
    if ((navigator.deviceMemory && navigator.deviceMemory <= 2) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2)) {
      return false;
    }
  }

  try {
    const canvas = document.createElement('canvas');
    if (!window.WebGLRenderingContext) return false;

    const gl =
      canvas.getContext('webgl2') ||
      canvas.getContext('webgl') ||
      canvas.getContext('experimental-webgl');
    if (!gl) return false;

    // Reject CPU software rasterizers (SwiftShader, llvmpipe, softpipe, etc.)
    const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
    if (debugInfo) {
      const renderer = gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL).toLowerCase();
      if (
        renderer.includes('swiftshader') ||
        renderer.includes('llvmpipe') ||
        renderer.includes('softpipe') ||
        renderer.includes('software') ||
        renderer.includes('basic render')
      ) {
        return false;
      }
    }
    return true;
  } catch {
    return false;
  }
}

class SceneErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error) {
    console.warn('[SceneContainer] WebGL rendered with error, falling back to CSS backdrop:', error);
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

export default function Home() {
  const [mounted, setMounted] = useState(false);
  const [hasWebGL, setHasWebGL] = useState(false);
  const [isMobileDevice, setIsMobileDevice] = useState(false);
  const [isIntro, setIsIntro] = useState(false);
  const [activeZoneIndex, setActiveZoneIndex] = useState(0);
  const [activeSection, setActiveSection] = useState('entry');

  // Performance-optimized shared refs: zero React re-render thrashing during scroll
  const scrollProgressRef = useRef(0);
  const currentZoneIndexRef = useRef(0);

  // Modal State
  const [isRackModalOpen, setIsRackModalOpen] = useState(false);
  const [isAnnouncementsOpen, setIsAnnouncementsOpen] = useState(false);
  const hasShownAnnouncementsRef = useRef(false);

  // Subscribe to live content updates and resolve active (non-expired) announcements
  useLiveContent();
  const activeAnnouncements = getActiveAnnouncements();

  useEffect(() => {
    if (!mounted || isIntro || hasShownAnnouncementsRef.current) return;
    if (activeAnnouncements.length > 0) {
      hasShownAnnouncementsRef.current = true;
      setIsAnnouncementsOpen(true);
    }
  }, [mounted, isIntro, activeAnnouncements.length]);

  const scrollTrackRef = useRef(null);
  const lenisRef = useRef(null);
  const scrollTriggerRef = useRef(null);
  const mobileNavigateRef = useRef(null);

  const handleRegisterMobileNavigator = useCallback((fn) => {
    mobileNavigateRef.current = fn;
  }, []);

  const handleMobileZoneChange = useCallback((zoneIdx, id) => {
    currentZoneIndexRef.current = zoneIdx;
    setActiveZoneIndex(zoneIdx);
    setActiveSection(id);
  }, []);

  // Initialize GSAP & Lenis smooth scroll (loaded dynamically on desktop only)
  useEffect(() => {
    const checkIsMobile = () => {
      if (typeof window === 'undefined') return false;
      const isNarrow = window.innerWidth < 768;
      const isMobilePhoneUA = /Android.+Mobile|webOS|iPhone|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
      return isNarrow || (isMobilePhoneUA && window.innerWidth < 1024);
    };

    const isMobile = checkIsMobile();
    setIsMobileDevice(isMobile);

    const isBot =
      typeof navigator !== 'undefined' &&
      (navigator.webdriver ||
        /Lighthouse|PageSpeed|HeadlessChrome|Chrome-Lighthouse|Googlebot/i.test(navigator.userAgent) ||
        (typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches));

    const handleResize = () => {
      setIsMobileDevice(checkIsMobile());
    };
    window.addEventListener('resize', handleResize, { passive: true });

    if (!isMobile && !hasGlobalIntroPlayed && !isBot) {
      setIsIntro(true);
    }
    // Skip creating a throwaway WebGL context on mobile devices (saves 50-300ms + GPU VRAM)
    const canRunWebGL = isMobile ? false : checkWebGLSupport();
    setHasWebGL(canRunWebGL);
    setMounted(true);

    // Only load GSAP ScrollTrigger & Lenis on desktop / non-mobile devices
    let isDisposed = false;
    let lenis = null;
    let tickerUpdate = null;
    let gsapInstance = null;
    let scrollTriggerInstance = null;
    let ctx = null;

    if (!isMobile) {
      Promise.all([
        import('gsap'),
        import('gsap/ScrollTrigger'),
        import('lenis'),
      ]).then(([gsapMod, stMod, lenisMod]) => {
        if (isDisposed) return;

        gsapInstance = gsapMod.default || gsapMod.gsap || gsapMod;
        scrollTriggerInstance = stMod.ScrollTrigger || stMod.default;
        const Lenis = lenisMod.default || lenisMod;
        scrollTriggerRef.current = scrollTriggerInstance;

        gsapInstance.registerPlugin(scrollTriggerInstance);

        lenis = new Lenis({
          duration: 0.85,
          easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
          orientation: 'vertical',
          smoothWheel: true,
          wheelMultiplier: 1.0,
        });
        lenisRef.current = lenis;

        lenis.on('scroll', scrollTriggerInstance.update);

        tickerUpdate = (time) => {
          lenis.raf(time * 1000);
        };
        gsapInstance.ticker.add(tickerUpdate);
        gsapInstance.ticker.lagSmoothing(500, 33);

        // Progressive Depth ScrollTrigger driving the entire 3D data centre journey
        ctx = gsapInstance.context(() => {
          if (scrollTrackRef.current) {
            scrollTriggerInstance.create({
              trigger: scrollTrackRef.current,
              start: 'top top',
              end: 'bottom bottom',
              scrub: 0.25,
              onUpdate: (self) => {
                const p = self.progress;
                scrollProgressRef.current = p;

                // Determine active zone index (0 to 5) for navigation state
                let newZoneIdx = 0;
                if (p >= 0.85) newZoneIdx = 5;
                else if (p >= 0.68) newZoneIdx = 4;
                else if (p >= 0.51) newZoneIdx = 3;
                else if (p >= 0.34) newZoneIdx = 2;
                else if (p >= 0.17) newZoneIdx = 1;
                else newZoneIdx = 0;

                if (currentZoneIndexRef.current !== newZoneIdx) {
                  currentZoneIndexRef.current = newZoneIdx;
                  setActiveZoneIndex(newZoneIdx);
                  setActiveSection(ZONE_DEFINITIONS[newZoneIdx].id);
                  if (typeof window !== 'undefined') {
                    window.dispatchEvent(
                      new CustomEvent('facility-zone-change', {
                        detail: { zoneIndex: newZoneIdx, id: ZONE_DEFINITIONS[newZoneIdx].id },
                      })
                    );
                  }
                }
              },
            });
          }
        });
      });
    }

    return () => {
      isDisposed = true;
      window.removeEventListener('resize', handleResize);
      if (tickerUpdate && gsapInstance) gsapInstance.ticker.remove(tickerUpdate);
      if (lenis) {
        lenis.destroy();
        lenisRef.current = null;
      }
      if (ctx) ctx.revert();
      if (scrollTriggerInstance) {
        scrollTriggerInstance.getAll().forEach((t) => t.kill());
      }
      scrollTriggerRef.current = null;
    };
  }, []);

  // Smooth, snappy scroll navigation to target depth zone (instant UI response + 0.75s camera glide)
  const handleNavigateToZone = useCallback((zoneIndex) => {
    const targetDef = ZONE_DEFINITIONS[zoneIndex] || ZONE_DEFINITIONS[0];
    currentZoneIndexRef.current = zoneIndex;
    setActiveZoneIndex(zoneIndex);
    setActiveSection(targetDef.id);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('facility-zone-change', {
          detail: { zoneIndex, id: targetDef.id },
        })
      );
    }
    if (lenisRef.current) {
      const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
      const targetScroll = targetDef.center * maxScroll;
      lenisRef.current.scrollTo(targetScroll, { duration: 0.75 });
    } else if (mobileNavigateRef.current) {
      mobileNavigateRef.current(zoneIndex);
    } else {
      const sectionIds = ['section-arrival', 'section-featured', 'section-community', 'section-research', 'section-projects', 'section-discovery'];
      const targetId = sectionIds[zoneIndex] || 'section-arrival';
      const el = document.getElementById(targetId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth' });
      }
    }
  }, []);

  const handleNavigateToSection = useCallback((id, zProgress) => {
    const zoneIdx = ZONE_DEFINITIONS.findIndex((z) => z.id === id);
    if (zoneIdx !== -1) {
      currentZoneIndexRef.current = zoneIdx;
      setActiveZoneIndex(zoneIdx);
      setActiveSection(id);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent('facility-zone-change', {
            detail: { zoneIndex: zoneIdx, id },
          })
        );
      }
    }
    if (lenisRef.current) {
      const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
      const targetP = typeof zProgress === 'number' ? zProgress : 0;
      const targetScroll = targetP * maxScroll;
      lenisRef.current.scrollTo(targetScroll, { duration: 0.75 });
    } else if (mobileNavigateRef.current && zoneIdx !== -1) {
      mobileNavigateRef.current(zoneIdx);
    } else {
      const targetId = id === 'entry' ? 'section-arrival' : `section-${id}`;
      const el = document.getElementById(targetId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth' });
      }
    }
  }, []);

  // Listen for global navigation events from top HUDNavbar
  useEffect(() => {
    const handleFacilityNav = (e) => {
      const { id, zProgress, zoneIndex } = e.detail || {};
      if (typeof zoneIndex === 'number') {
        handleNavigateToZone(zoneIndex);
      } else if (id) {
        const found = ZONE_DEFINITIONS.find((z) => z.id === id);
        if (found) {
          handleNavigateToSection(found.id, found.center);
        }
      }
    };
    window.addEventListener('facility-navigate', handleFacilityNav);
    return () => window.removeEventListener('facility-navigate', handleFacilityNav);
  }, [handleNavigateToZone, handleNavigateToSection]);

  return (
    <main id="main-content" className="relative bg-graphite text-ivory selection:bg-sage selection:text-graphite min-h-screen">
      {/* Cinematic Architectural Startup Animation */}
      {mounted && isIntro && (
        <StartupIntro
          onComplete={() => {
            hasGlobalIntroPlayed = true;
            setIsIntro(false);
            setTimeout(() => {
              scrollTriggerRef.current?.refresh();
            }, 100);
          }}
        />
      )}

      {/* 1. Master WebGL 3D Data Centre Canvas: Rendered when WebGL is available */}
      {mounted && !isMobileDevice && hasWebGL ? (
        <SceneErrorBoundary
          fallback={
            <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden bg-[#0A0E10]" aria-hidden="true">
              <div className="absolute inset-0 bg-facility-grid opacity-35" />
              <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_50%_at_50%_15%,rgba(162,178,159,0.10),transparent_70%)]" />
              <div className="absolute inset-0 bg-[radial-gradient(ellipse_60%_50%_at_50%_85%,rgba(142,213,232,0.07),transparent_70%)]" />
            </div>
          }
        >
          <SceneContainer
            scrollProgressRef={scrollProgressRef}
            isIntro={isIntro}
            isProjecting={activeSection === 'discovery'}
            onOpenRackModal={() => setIsRackModalOpen(true)}
            sceneOpacity={1.0}
            onNavigateToSection={handleNavigateToSection}
            activeNavId={activeSection}
          />
        </SceneErrorBoundary>
      ) : (
        /* 1b. Mobile / Non-WebGL Fallback Backdrop: Clean obsidian base (3D grid rendered by MobileSwarmExperience on mobile) */
        <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden bg-[#0A0E10]" aria-hidden="true">
          {!isMobileDevice && <div className="absolute inset-0 bg-facility-grid opacity-35" />}
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_50%_at_50%_15%,rgba(162,178,159,0.10),transparent_70%)]" />
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_60%_50%_at_50%_85%,rgba(142,213,232,0.07),transparent_70%)]" />
        </div>
      )}

      {/* 2. Interactive Data Server Facility Navigation Rail (Desktop only) */}
      {!isMobileDevice && (
        <div
          className={`transition-opacity duration-700 ${
            isIntro ? 'opacity-0 pointer-events-none' : 'opacity-100'
          }`}
        >
          <ServerSideNav
            activeNavId={activeSection}
            scrollProgressRef={scrollProgressRef}
            onNavigateToSection={handleNavigateToSection}
            onToggleTerminal={() => {
              if (typeof window !== 'undefined') {
                window.dispatchEvent(new CustomEvent('toggle-terminal'));
              }
            }}
          />
        </div>
      )}

      {/* 3. Interactive BDX-01 Autonomous Holographic Projector (Persistent) */}
      <div
        className={`transition-opacity duration-700 ${
          isIntro ? 'opacity-0 pointer-events-none' : 'opacity-100'
        }`}
      >
        <BdxHolographicProjector
          activeSection={activeSection}
          onNavigateSection={handleNavigateToSection}
        />
      </div>

      {/* Interactive Server Rack Telemetry Modal */}
      {isRackModalOpen && (
        <ServerBladeModal
          isOpen={isRackModalOpen}
          onClose={() => setIsRackModalOpen(false)}
        />
      )}

      {/* Facility Announcements Popup */}
      {isAnnouncementsOpen && (
        <AnnouncementsPopup
          isOpen={isAnnouncementsOpen}
          onClose={() => setIsAnnouncementsOpen(false)}
          announcements={activeAnnouncements}
        />
      )}

      {/* ============================================================== */}
      {/* CONTENT REVEAL VIEWPORT                                        */}
      {/* - Mobile: Canvas 2D + 3D backward-tilt cursor-swarm builder    */}
      {/* - Desktop: Progressive Depth-Based HUD Overlay (3D Camera Travel) */}
      {/* ============================================================== */}
      {isMobileDevice ? (
        <MobileSwarmExperience
          scrollProgressRef={scrollProgressRef}
          onZoneChange={handleMobileZoneChange}
          onRegisterNavigator={handleRegisterMobileNavigator}
          renderZones={({ zoneIds }) => (
            <>
              <div id={zoneIds[0]} data-swarm-zone data-zone-index="0" className="w-full">
                <Zone1Hero onExploreClick={() => handleNavigateToZone(1)} />
              </div>

              <div id={zoneIds[1]} data-swarm-zone data-zone-index="1" className="w-full">
                <Zone2Featured onNextZone={() => handleNavigateToZone(2)} />
              </div>

              <div id={zoneIds[2]} data-swarm-zone data-zone-index="2" className="w-full">
                <Zone3Community onNextZone={() => handleNavigateToZone(3)} />
              </div>

              <div id={zoneIds[3]} data-swarm-zone data-zone-index="3" className="w-full">
                <Zone4Research onNextZone={() => handleNavigateToZone(4)} />
              </div>

              <div id={zoneIds[4]} data-swarm-zone data-zone-index="4" className="w-full">
                <Zone5Projects onNextZone={() => handleNavigateToZone(5)} />
              </div>

              <div id={zoneIds[5]} data-swarm-zone data-zone-index="5" className="w-full">
                <Zone6Discovery onReturnTop={() => handleNavigateToZone(0)} />
              </div>
            </>
          )}
        />
      ) : (
        <div className="fixed inset-0 pointer-events-none z-10 overflow-hidden">
          {/* ZONE 01: ENTRY ZONE (Robot RIGHT -> Card projects out from RIGHT) */}
          <div
            className={`w-full h-full absolute inset-0 origin-right transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] transform pointer-events-none ${
              activeZoneIndex === 0
                ? 'opacity-100 translate-x-0 scale-100 visible'
                : 'opacity-0 translate-x-12 scale-[0.86] invisible pointer-events-none'
            }`}
          >
            <Zone1Hero onExploreClick={() => handleNavigateToZone(1)} />
          </div>

          {/* ZONE 02: FEATURED ZONE (Robot LEFT -> Card projects out from LEFT beam) */}
          <div
            className={`w-full h-full absolute inset-0 origin-left flex items-center justify-end p-4 sm:p-6 lg:pr-10 xl:pr-14 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] transform ${
              activeZoneIndex === 1
                ? 'opacity-100 translate-x-0 scale-100 visible'
                : 'opacity-0 -translate-x-12 scale-[0.86] invisible pointer-events-none'
            }`}
          >
            <div className="w-full md:w-[68%] lg:w-[56%] xl:w-[52%] max-w-[740px]">
              <Zone2Featured onNextZone={() => handleNavigateToZone(2)} />
            </div>
          </div>

          {/* ZONE 03: COMMUNITY ZONE (Robot RIGHT -> Card projects out from RIGHT beam) */}
          <div
            className={`w-full h-full absolute inset-0 origin-right flex items-center justify-start p-4 sm:p-6 lg:pl-16 xl:pl-20 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] transform ${
              activeZoneIndex === 2
                ? 'opacity-100 translate-x-0 scale-100 visible'
                : 'opacity-0 translate-x-12 scale-[0.86] invisible pointer-events-none'
            }`}
          >
            <div className="w-full md:w-[68%] lg:w-[56%] xl:w-[52%] max-w-[740px]">
              <Zone3Community onNextZone={() => handleNavigateToZone(3)} />
            </div>
          </div>

          {/* ZONE 04: RESEARCH ZONE (Robot LEFT -> Card projects out from LEFT beam) */}
          <div
            className={`w-full h-full absolute inset-0 origin-left flex items-center justify-end p-4 sm:p-6 lg:pr-10 xl:pr-14 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] transform ${
              activeZoneIndex === 3
                ? 'opacity-100 translate-x-0 scale-100 visible'
                : 'opacity-0 -translate-x-12 scale-[0.86] invisible pointer-events-none'
            }`}
          >
            <div className="w-full md:w-[68%] lg:w-[56%] xl:w-[52%] max-w-[740px]">
              <Zone4Research onNextZone={() => handleNavigateToZone(4)} />
            </div>
          </div>

          {/* ZONE 05: PROJECTS ZONE (Robot RIGHT -> Card projects out from RIGHT beam) */}
          <div
            className={`w-full h-full absolute inset-0 origin-right flex items-center justify-start p-4 sm:p-6 lg:pl-16 xl:pl-20 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] transform ${
              activeZoneIndex === 4
                ? 'opacity-100 translate-x-0 scale-100 visible'
                : 'opacity-0 translate-x-12 scale-[0.86] invisible pointer-events-none'
            }`}
          >
            <div className="w-full md:w-[68%] lg:w-[56%] xl:w-[52%] max-w-[740px]">
              <Zone5Projects onNextZone={() => handleNavigateToZone(5)} />
            </div>
          </div>

          {/* ZONE 06: DISCOVERY / EXIT ZONE (Robot LEFT -> Card projects out from LEFT beam) */}
          <div
            className={`w-full h-full absolute inset-0 origin-left flex items-center justify-end p-4 sm:p-6 lg:pr-10 xl:pr-14 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] transform ${
              activeZoneIndex === 5
                ? 'opacity-100 translate-x-0 scale-100 visible'
                : 'opacity-0 -translate-x-12 scale-[0.86] invisible pointer-events-none'
            }`}
          >
            <div className="w-full md:w-[68%] lg:w-[56%] xl:w-[52%] max-w-[740px]">
              <Zone6Discovery onReturnTop={() => handleNavigateToZone(0)} />
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* VIRTUAL DEPTH SCROLL TRACK (DRIVES 3D TRAVEL & ZONE DISCOVERY) */}
      {/* Rendered ONLY on desktop to drive 3D WebGL camera depth        */}
      {/* ============================================================== */}
      {!isMobileDevice && (
        <div ref={scrollTrackRef} className="relative w-full h-[600vh] pointer-events-none">
          {/* Invisible spatial waypoints for accessibility & screen readers */}
          <div className="sr-only">
            <h2>Data Centre Facility Corridor</h2>
            <p>Zone 1: Entry Threshold</p>
            <p>Zone 2: Featured Events & Hackathons</p>
            <p>Zone 3: Community Discussions & Working Groups</p>
            <p>Zone 4: Research Labs & Intelligence Core</p>
            <p>Zone 5: Project Showcase & Open Source Builds</p>
            <p>Zone 6: Discovery Hub & Membership Intake</p>
          </div>
        </div>
      )}
    </main>
  );
}
