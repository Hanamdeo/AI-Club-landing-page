'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Box, Layers } from 'lucide-react';
import {
  PERSPECTIVE_PX,
  ORIGIN_Y_RATIO,
  clamp,
  lerp,
  easeOutCubic,
  measureOffsetRelativeTo,
  computeTargetTiltDeg,
  stepSpring,
} from './mobileMath';
import { createSwarmEngine } from './swarmEngine';
import { collectScrambleNodes, scrambleText } from './asciiScramble';

const ZONE_IDS = ['entry', 'featured', 'community', 'research', 'projects', 'discovery'];
const ZONE_DOM_IDS = [
  'zone-mobile-arrival',
  'zone-mobile-featured',
  'zone-mobile-community',
  'zone-mobile-research',
  'zone-mobile-projects',
  'zone-mobile-discovery',
];

const PART_SELECTORS = [
  { selector: '.glass-panel', type: 'panel', priority: 1 },
  { selector: '.glass-card', type: 'card', priority: 2 },
  { selector: 'h1, h2', type: 'heading', priority: 3 },
  { selector: 'form', type: 'form', priority: 4 },
  { selector: 'button', type: 'button', priority: 5 },
  { selector: 'a[href]', type: 'link', priority: 6 },
];

const MAX_PARTS_PER_ZONE = 18;

function isNearlyDuplicateRect(a, b) {
  return (
    Math.abs(a.x - b.x) < 12 &&
    Math.abs(a.y - b.y) < 12 &&
    Math.abs(a.w - b.w) < 14 &&
    Math.abs(a.h - b.h) < 14
  );
}

/**
 * Trigger a subtle Chrome Android haptic micro-tick after user gesture.
 */
function triggerMicroHaptic(lastHapticRef) {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  const now = performance.now();
  if (now - lastHapticRef.current < 750) return;
  lastHapticRef.current = now;
  try {
    navigator.vibrate(6);
  } catch {
    // Blocked prior to user gesture or unsupported browser — ignore silently
  }
}

/**
 * MobileSwarmExperience
 *
 * Replaces the missing desktop WebGL 3D facility on mobile with a high-craft
 * HTML5 Canvas 2D + modern Chrome Web APIs experience:
 *   - The entire page tilts backwards smoothly in true 3D perspective as you scroll down
 *   - A receding 3D drafting blueprint grid tilts behind the page in lockstep
 *   - An autonomous swarm of crisp UI cursors drafts wireframes, places corner anchor
 *     handles, sweeps laser scanlines, and constructs every website component on scroll
 *
 * Uses modern Chrome/Chromium Web APIs with graceful fallbacks:
 *   - Scroll-Driven Animations API (ScrollTimeline + Element.animate) for compositor rail
 *   - visualViewport API for dynamic mobile address-bar / keyboard height accuracy
 *   - ResizeObserver & MutationObserver for zero-lag layout quad resynchronization
 *   - Vibration API for subtle haptic lock ticks on Android Chrome
 *   - matchMedia(prefers-reduced-motion) for accessibility
 */
export default function MobileSwarmExperience({
  scrollProgressRef,
  onZoneChange,
  onRegisterNavigator,
  renderZones,
}) {
  const spacerRef = useRef(null);
  const bgCanvasRef = useRef(null);
  const fgCanvasRef = useRef(null);
  const stageRef = useRef(null);
  const planeRef = useRef(null);
  const stripRef = useRef(null);
  const topRailFillRef = useRef(null);
  const tiltHudRef = useRef(null);
  const zoneHudRef = useRef(null);
  const buildHudRef = useRef(null);

  const [isFlatMode, setIsFlatMode] = useState(false);
  const isFlatModeRef = useRef(false);
  const hasNativeScrollTimelineRef = useRef(false);
  const lastHapticRef = useRef(0);
  const activeZoneIdxRef = useRef(0);
  const onZoneChangeRef = useRef(onZoneChange);

  useEffect(() => {
    onZoneChangeRef.current = onZoneChange;
  }, [onZoneChange]);

  useEffect(() => {
    isFlatModeRef.current = isFlatMode;
  }, [isFlatMode]);

  // Register smooth scroll navigator back to page.jsx so HUDNavbar / CTAs jump cleanly
  useEffect(() => {
    if (!onRegisterNavigator) return;
    const navigate = (zoneIndex) => {
      const strip = stripRef.current;
      const domId = ZONE_DOM_IDS[zoneIndex] || ZONE_DOM_IDS[0];
      const zoneEl = strip?.querySelector(`#${domId}`);
      if (!zoneEl || !strip) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      const rect = measureOffsetRelativeTo(zoneEl, strip);
      const targetY = rect ? Math.max(0, rect.y - (zoneIndex === 0 ? 0 : 72)) : 0;
      window.scrollTo({ top: targetY, behavior: 'smooth' });
    };
    onRegisterNavigator(navigate);
    return () => onRegisterNavigator(null);
  }, [onRegisterNavigator]);

  const toggleFlatMode = useCallback(() => {
    setIsFlatMode((prev) => !prev);
  }, []);

  useEffect(() => {
    const strip = stripRef.current;
    const spacer = spacerRef.current;
    const bgCanvas = bgCanvasRef.current;
    const fgCanvas = fgCanvasRef.current;
    const plane = planeRef.current;
    const topRailFill = topRailFillRef.current;
    if (!strip || !spacer || !bgCanvas || !fgCanvas || !plane) return;

    const bgCtx = bgCanvas.getContext('2d', { alpha: true });
    const fgCtx = fgCanvas.getContext('2d', { alpha: true });
    if (!bgCtx || !fgCtx) return;

    const engine = createSwarmEngine(16);
    const mqReduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let reducedMotion = mqReduced.matches;
    const onReducedChange = (e) => {
      reducedMotion = e.matches;
    };
    mqReduced.addEventListener('change', onReducedChange);

    // Chrome Scroll-Driven Animations API (compositor-thread progress rail)
    let scrollTimelineAnim = null;
    if (
      topRailFill &&
      typeof window.ScrollTimeline === 'function' &&
      typeof topRailFill.animate === 'function'
    ) {
      try {
        const timeline = new window.ScrollTimeline({
          source: document.documentElement,
          axis: 'block',
        });
        scrollTimelineAnim = topRailFill.animate(
          [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }],
          {
            timeline,
            fill: 'both',
          }
        );
        hasNativeScrollTimelineRef.current = true;
      } catch {
        hasNativeScrollTimelineRef.current = false;
      }
    }

    // Viewport dimensions (synced via visualViewport API for Chrome mobile chrome)
    let vpW = window.innerWidth;
    let vpH = window.visualViewport?.height || window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resizeCanvases = () => {
      vpW = window.visualViewport?.width || window.innerWidth;
      vpH = window.visualViewport?.height || window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);

      [bgCanvas, fgCanvas].forEach((cv) => {
        cv.width = Math.round(vpW * dpr);
        cv.height = Math.round(vpH * dpr);
        cv.style.width = `${vpW}px`;
        cv.style.height = `${vpH}px`;
      });

      bgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      fgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resizeCanvases();

    // Runtime state (zero React re-renders!)
    let docHeight = Math.max(strip.scrollHeight, vpH * 2);
    let zones = [];
    let parts = [];
    const lockedZones = new Set([0]);
    let isInputFocused = false;

    const resetPartInlineStyles = (el) => {
      if (!el) return;
      el.style.opacity = '';
      el.style.clipPath = '';
      el.style.transform = '';
      el.style.willChange = '';
    };

    const restorePartText = (part) => {
      if (!part?.textNodes || part.textRestored) return;
      for (let t = 0; t < part.textNodes.length; t++) {
        const entry = part.textNodes[t];
        if (entry.node.nodeValue !== entry.original) {
          entry.node.nodeValue = entry.original;
        }
      }
      part.textRestored = true;
    };

    const restoreAllText = () => {
      for (let i = 0; i < parts.length; i++) {
        restorePartText(parts[i]);
      }
    };

    // Measure untransformed document coordinates for all zones & constructible components
    const measureLayout = () => {
      // Restore originals before re-collecting so scrambled strings never become "original"
      restoreAllText();

      docHeight = Math.max(strip.scrollHeight + 80, vpH * 1.5);
      spacer.style.height = `${docHeight}px`;

      const prevProgressByEl = new WeakMap();
      for (let i = 0; i < parts.length; i++) {
        prevProgressByEl.set(parts[i].el, parts[i].progress);
      }

      const nextZones = [];
      const nextParts = [];
      const zoneNodes = strip.querySelectorAll('[data-swarm-zone]');

      zoneNodes.forEach((zoneEl, idx) => {
        const zRect = measureOffsetRelativeTo(zoneEl, strip);
        if (!zRect) return;
        const zoneIndex = Number(zoneEl.getAttribute('data-zone-index') ?? idx);
        nextZones.push({
          el: zoneEl,
          index: zoneIndex,
          id: ZONE_IDS[zoneIndex] || 'entry',
          rect: zRect,
          progress: idx === 0 ? 0.1 : 0,
        });

        const foundForZone = [];
        const seenEls = new Set();

        for (let s = 0; s < PART_SELECTORS.length; s++) {
          const { selector, type } = PART_SELECTORS[s];
          const matches = zoneEl.querySelectorAll(selector);
          for (let m = 0; m < matches.length; m++) {
            if (foundForZone.length >= MAX_PARTS_PER_ZONE) break;
            const el = matches[m];
            if (seenEls.has(el)) continue;

            // Skip invisible or tiny utility icons
            const rect = measureOffsetRelativeTo(el, strip);
            if (!rect || rect.w < 36 || rect.h < 22) continue;

            // Skip links that live inside a card if they're tiny inline duplicates
            if (type === 'link' && rect.w < 96 && rect.h < 28) continue;

            // Deduplicate overlapping quads so blueprint strokes never double-up
            const dup = foundForZone.some((existing) => isNearlyDuplicateRect(existing.rect, rect));
            if (dup) continue;

            seenEls.add(el);
            const prevP = prevProgressByEl.get(el);
            foundForZone.push({
              el,
              type,
              zoneIndex,
              rect,
              progress: typeof prevP === 'number' ? prevP : zoneIndex === 0 ? 0.08 : 0,
              appliedBucket: -1,
              wasLocked: typeof prevP === 'number' ? prevP >= 0.85 : false,
              lockFlash: 0,
              justLocked: false,
              textNodes: [],
              textRestored: true,
            });
          }
        }

        // Assign every leaf text node to its INNERMOST enclosing card/panel so
        // ASCII processing codes decode in exact sync with each card's own progress.
        const claimedTextNodes = new Set();
        const textOwners = foundForZone
          .filter((p) => p.type === 'card' || p.type === 'panel')
          .sort((a, b) => a.rect.w * a.rect.h - b.rect.w * b.rect.h);

        for (let o = 0; o < textOwners.length; o++) {
          const owner = textOwners[o];
          const candidates = collectScrambleNodes(owner.el, 48);
          const unique = [];
          for (let c = 0; c < candidates.length; c++) {
            if (claimedTextNodes.has(candidates[c].node)) continue;
            claimedTextNodes.add(candidates[c].node);
            unique.push(candidates[c]);
          }
          owner.textNodes = unique;
        }

        // Order top-to-bottom so the cursor swarm constructs naturally downward
        foundForZone.sort((a, b) => a.rect.y - b.rect.y || a.rect.x - b.rect.x);
        nextParts.push(...foundForZone);
      });

      zones = nextZones;
      parts = nextParts;
    };

    measureLayout();

    // Debounced re-measure for dynamic content (e.g. Research tab switches, form state)
    // Hysteresis prevents ResizeObserver feedback loops from proportional ASCII glyphs.
    let measureRaf = 0;
    let lastMeasuredHeight = strip.scrollHeight;
    let lastMeasuredWidth = vpW;
    const scheduleMeasure = (force = false) => {
      if (measureRaf) return;
      measureRaf = requestAnimationFrame(() => {
        measureRaf = 0;
        const curW = window.visualViewport?.width || window.innerWidth;
        const curH = strip.scrollHeight;
        if (
          !force &&
          Math.abs(curW - lastMeasuredWidth) < 2 &&
          Math.abs(curH - lastMeasuredHeight) < 16
        ) {
          return;
        }
        lastMeasuredWidth = curW;
        lastMeasuredHeight = curH;
        resizeCanvases();
        measureLayout();
      });
    };

    const resizeObserver = new ResizeObserver(() => scheduleMeasure(false));
    resizeObserver.observe(strip);

    const mutationObserver = new MutationObserver(() => {
      scheduleMeasure(true);
    });
    mutationObserver.observe(strip, { childList: true, subtree: true });

    // Form focus flattening (great mobile keyboard ergonomics)
    const onFocusIn = (e) => {
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
        isInputFocused = true;
      }
    };
    const onFocusOut = () => {
      isInputFocused = false;
    };
    strip.addEventListener('focusin', onFocusIn);
    strip.addEventListener('focusout', onFocusOut);

    // visualViewport listeners for Chrome mobile address bar collapse/expand
    const vv = window.visualViewport;
    const handleViewportResize = () => scheduleMeasure(true);
    if (vv) {
      vv.addEventListener('resize', handleViewportResize);
    }
    window.addEventListener('resize', handleViewportResize, { passive: true });
    window.addEventListener('orientationchange', handleViewportResize, { passive: true });

    // Track scroll velocity & critically-damped smooth springs
    let lastScrollY = window.scrollY || 0;
    let smoothedScrollY = lastScrollY;
    let smoothedScrollVel = 0;
    let scrollVelocity = 0;
    let currentTiltDeg = 0;
    let currentTiltVel = 0;
    let introTime = 0;
    let lastHudUpdate = 0;
    let lastAsciiTime = 0;
    let asciiTick = 0;
    let lastTime = performance.now();
    let rafId = 0;

    // Apply GPU-friendly DOM materialization to each part (quantized to prevent style thrashing)
    const applyPartDomStyle = (part, p, forceFlat) => {
      if (forceFlat || reducedMotion) {
        if (part.appliedBucket !== 999) {
          part.appliedBucket = 999;
          resetPartInlineStyles(part.el);
        }
        return;
      }

      const bucket = p >= 0.86 ? 100 : p <= 0.03 ? 0 : Math.round(p * 50) * 2;
      if (part.appliedBucket === bucket) return;
      part.appliedBucket = bucket;

      if (bucket >= 100) {
        resetPartInlineStyles(part.el);
        return;
      }

      if (bucket <= 0) {
        part.el.style.opacity = '0';
        part.el.style.clipPath = 'inset(0 0 100% 0)';
        part.el.style.transform = 'translate3d(0, 10px, 0) scale(0.975)';
        part.el.style.willChange = 'opacity, clip-path, transform';
        return;
      }

      const reveal = easeOutCubic(clamp((p - 0.08) / 0.72, 0, 1));
      const remPct = ((1 - reveal) * 100).toFixed(1);
      const op = clamp((p - 0.04) / 0.50, 0, 1).toFixed(3);
      const ty = ((1 - reveal) * 10).toFixed(2);
      const sc = lerp(0.978, 1, reveal).toFixed(4);

      part.el.style.opacity = op;
      if (part.type === 'heading' || part.type === 'button' || part.type === 'link') {
        part.el.style.clipPath = `inset(0 ${remPct}% 0 0)`;
      } else {
        part.el.style.clipPath = `inset(0 0 ${remPct}% 0)`;
      }
      part.el.style.transform = `translate3d(0, ${ty}px, 0) scale(${sc})`;
      part.el.style.willChange = 'opacity, clip-path, transform';
    };

    const tick = (now) => {
      rafId = requestAnimationFrame(tick);

      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      introTime += dt;

      // Read native scroll position
      const rawScrollY = window.scrollY || document.documentElement.scrollTop || 0;
      const maxScroll = Math.max(1, docHeight - vpH);
      const scrollProgress = clamp(rawScrollY / maxScroll, 0, 1);

      // Update shared scrollProgressRef for any sibling components
      if (scrollProgressRef) {
        scrollProgressRef.current = scrollProgress;
      }

      // Compute refined velocity & critically-damped scroll/tilt springs
      const instVel = (rawScrollY - lastScrollY) / Math.max(0.008, dt);
      lastScrollY = rawScrollY;
      scrollVelocity = lerp(scrollVelocity, instVel, 1 - Math.exp(-5.5 * dt));

      const scrollSpring = stepSpring(smoothedScrollY, smoothedScrollVel, rawScrollY, 18, dt);
      smoothedScrollY = scrollSpring.value;
      smoothedScrollVel = scrollSpring.velocity;
      if (Math.abs(smoothedScrollY - rawScrollY) < 0.2 && Math.abs(smoothedScrollVel) < 4) {
        smoothedScrollY = rawScrollY;
        smoothedScrollVel = 0;
      }

      // Compute deeper 3D backward tilt angle with silky settling
      const flat = isFlatModeRef.current || reducedMotion;
      const targetTiltDeg = computeTargetTiltDeg(
        scrollProgress,
        scrollVelocity,
        flat,
        isInputFocused
      );
      const tiltSpring = stepSpring(currentTiltDeg, currentTiltVel, targetTiltDeg, 5.2, dt);
      currentTiltDeg = Math.max(0, tiltSpring.value);
      currentTiltVel = tiltSpring.velocity;
      if (flat && currentTiltDeg < 0.04) {
        currentTiltDeg = 0;
        currentTiltVel = 0;
      }

      const tiltRad = (currentTiltDeg * Math.PI) / 180;

      // Apply exact 3D tilt + vertical scroll translation to the DOM plane & strip
      plane.style.transform =
        currentTiltDeg > 0.01 ? `rotateX(${currentTiltDeg.toFixed(3)}deg)` : 'none';
      strip.style.transform = `translate3d(0, ${(-smoothedScrollY).toFixed(2)}px, 0)`;

      // Fallback progress rail update if Chrome ScrollTimeline is unavailable
      if (topRailFill && !hasNativeScrollTimelineRef.current) {
        topRailFill.style.transform = `scaleX(${scrollProgress.toFixed(4)})`;
      }

      // Zone 1 crisp live arrival assembly & ASCII decode (~1.35s)
      const introProgress = reducedMotion ? 1 : clamp(0.06 + (introTime / 1.35) * 0.94, 0, 1);
      const nearBottomBoost = rawScrollY >= maxScroll - 48;

      // Advance ASCII processing tick at ~24fps for smooth, legible terminal decoding
      const shouldStepAscii = now - lastAsciiTime >= 42;
      if (shouldStepAscii) {
        lastAsciiTime = now;
        asciiTick += 1;
      }

      // Compute per-part scroll-driven construction progress
      let activeZone = 0;
      let activeZoneDist = Infinity;
      const focusDocY = smoothedScrollY + vpH * 0.44;
      let visibleBuildSum = 0;
      let visibleBuildCount = 0;

      for (let z = 0; z < zones.length; z++) {
        const zone = zones[z];
        const centerDist = Math.abs(zone.rect.y + zone.rect.h * 0.38 - focusDocY);
        if (centerDist < activeZoneDist) {
          activeZoneDist = centerDist;
          activeZone = zone.index;
        }
        const zStart = smoothedScrollY + vpH * 0.96;
        const zEnd = smoothedScrollY + vpH * 0.45;
        let zp = clamp((zStart - zone.rect.y) / Math.max(120, zStart - zEnd), 0, 1);
        if (zone.index === 0) zp = Math.max(zp, introProgress);
        if (nearBottomBoost && zone.index >= zones.length - 1) zp = 1;
        zone.progress = zp;

        if (zp >= 0.92 && !lockedZones.has(zone.index)) {
          lockedZones.add(zone.index);
          triggerMicroHaptic(lastHapticRef);
        } else if (zp < 0.35 && lockedZones.has(zone.index) && zone.index !== 0) {
          lockedZones.delete(zone.index);
        }
      }

      for (let i = 0; i < parts.length; i++) {
        const part = parts[i];
        const topInVp = part.rect.y - smoothedScrollY;

        // Starts drafting as component enters bottom 97% of viewport;
        // 100% locked & crystal-sharp by the time it reaches 56% viewport height!
        const startLine = vpH * 0.97;
        const endLine = vpH * 0.56;
        let p = clamp((startLine - topInVp) / Math.max(90, startLine - endLine), 0, 1);

        if (part.zoneIndex === 0) {
          // Stagger Hero elements smoothly during initial arrival
          const stagger = Math.min(0.32, (part.rect.y / Math.max(1, vpH)) * 0.32);
          const heroP = clamp((introProgress - stagger * 0.65) / (1 - stagger * 0.65), 0, 1);
          p = Math.max(p, heroP);
        }

        if (nearBottomBoost && part.zoneIndex >= zones.length - 1) {
          p = 1;
        }

        if (reducedMotion || flat) {
          // In explicit 2D flat mode we still keep components visible & crisp
          if (flat) p = Math.max(p, 1);
        }

        part.progress = p;
        part.lockFlash = Math.max(0, (part.lockFlash || 0) - dt * 2.2);

        if (p >= 0.85 && !part.wasLocked) {
          part.wasLocked = true;
          part.justLocked = true;
          part.lockFlash = 1.0;
        } else if (p < 0.60 && part.wasLocked) {
          part.wasLocked = false;
        }

        if (part.zoneIndex === activeZone) {
          visibleBuildSum += p;
          visibleBuildCount += 1;
        }

        applyPartDomStyle(part, p, isFlatModeRef.current);

        // Live processing ASCII codes decoding smoothly across card text nodes
        if (part.textNodes && part.textNodes.length > 0) {
          const isNearViewport =
            part.rect.y + part.rect.h >= smoothedScrollY - 220 &&
            part.rect.y <= smoothedScrollY + vpH + 340;
          if (flat || reducedMotion || p >= 0.90 || !isNearViewport) {
            restorePartText(part);
          } else if (shouldStepAscii) {
            // Delay slight fraction so ASCII streams while card is visible & sweeping open
            const textP = clamp((p - 0.04) / 0.86, 0, 0.899);
            for (let t = 0; t < part.textNodes.length; t++) {
              const entry = part.textNodes[t];
              const scrambled = scrambleText(entry.original, textP, asciiTick, entry.seed);
              if (entry.node.nodeValue !== scrambled) {
                entry.node.nodeValue = scrambled;
              }
            }
            part.textRestored = false;
          }
        }
      }

      // Notify parent when active zone changes (syncs HUDNavbar & BDX-01 companion)
      if (activeZone !== activeZoneIdxRef.current) {
        activeZoneIdxRef.current = activeZone;
        const id = ZONE_IDS[activeZone] || 'entry';
        onZoneChangeRef.current?.(activeZone, id);
        if (typeof window !== 'undefined') {
          window.dispatchEvent(
            new CustomEvent('facility-zone-change', {
              detail: { zoneIndex: activeZone, id },
            })
          );
        }
      }

      // Update tiny DOM telemetry pill (throttled ~10fps to keep GC zero)
      if (now - lastHudUpdate > 95) {
        lastHudUpdate = now;
        if (tiltHudRef.current) {
          tiltHudRef.current.textContent = `${Math.round(currentTiltDeg)}°`;
        }
        if (zoneHudRef.current) {
          zoneHudRef.current.textContent = `${String(activeZone + 1).padStart(2, '0')}/06`;
        }
        if (buildHudRef.current) {
          const pct =
            visibleBuildCount > 0
              ? Math.round((visibleBuildSum / visibleBuildCount) * 100)
              : 100;
          buildHudRef.current.textContent = `${pct}%`;
        }
      }

      // Draw BOTH synchronized Canvas 2D passes (floor grid UNDER DOM, swarm/wireframes OVER DOM)
      const timeSec = now / 1000;
      engine.renderBackdrop({
        ctx: bgCtx,
        vpW,
        vpH,
        scrollY: smoothedScrollY,
        tiltRad,
        docHeight,
      });

      engine.renderForeground({
        ctx: fgCtx,
        vpW,
        vpH,
        scrollY: smoothedScrollY,
        scrollProgress,
        scrollVelocity,
        tiltRad,
        dt,
        time: timeSec,
        parts,
        zones,
        reducedMotion,
        isFlatMode: isFlatModeRef.current,
      });
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      if (measureRaf) cancelAnimationFrame(measureRaf);
      mqReduced.removeEventListener('change', onReducedChange);
      resizeObserver.disconnect();
      mutationObserver.disconnect();
      strip.removeEventListener('focusin', onFocusIn);
      strip.removeEventListener('focusout', onFocusOut);
      if (vv) vv.removeEventListener('resize', handleViewportResize);
      window.removeEventListener('resize', handleViewportResize);
      window.removeEventListener('orientationchange', handleViewportResize);
      if (scrollTimelineAnim) {
        try {
          scrollTimelineAnim.cancel();
        } catch {}
      }
      parts.forEach((p) => {
        resetPartInlineStyles(p.el);
        restorePartText(p);
      });
    };
  }, [scrollProgressRef]);

  return (
    <div className="relative w-full">
      {/* 1. Native-height invisible scroll spacer driving real mobile inertia scroll */}
      <div
        ref={spacerRef}
        aria-hidden="true"
        className="w-full pointer-events-none"
        style={{ minHeight: '500vh' }}
      />

      {/* 2. Ultra-thin top scroll-driven construction progress rail (Chrome ScrollTimeline API) */}
      <div
        className="fixed top-0 left-0 right-0 h-[2px] z-[60] pointer-events-none bg-white/[0.06]"
        aria-hidden="true"
      >
        <div
          ref={topRailFillRef}
          className="h-full w-full origin-left bg-gradient-to-r from-[#A2B29F] via-white to-[#BAE6FD] shadow-[0_0_8px_rgba(186,230,253,0.7)]"
          style={{ transform: 'scaleX(0)' }}
        />
      </div>

      {/* 3. Background Canvas 2D: receding 3D drafting grid & vanishing horizon */}
      <canvas
        ref={bgCanvasRef}
        aria-hidden="true"
        className="fixed inset-0 z-0 pointer-events-none"
      />

      {/* 4. Fixed 3D Perspective Stage holding the tilted scrolling page plane */}
      <div
        ref={stageRef}
        className="fixed inset-0 z-10 overflow-hidden pointer-events-none"
        style={{
          perspective: `${PERSPECTIVE_PX}px`,
          perspectiveOrigin: `50% ${ORIGIN_Y_RATIO * 100}%`,
        }}
      >
        <div
          ref={planeRef}
          className="absolute inset-0 will-change-transform"
          style={{
            transformOrigin: `50% ${ORIGIN_Y_RATIO * 100}%`,
            transformStyle: 'preserve-3d',
          }}
        >
          <div
            ref={stripRef}
            className="relative w-full flex flex-col gap-12 px-2 pt-2 pb-36 will-change-transform pointer-events-auto"
            style={{ touchAction: 'pan-y' }}
          >
            {renderZones({
              zoneIds: ZONE_DOM_IDS,
            })}
          </div>
        </div>
      </div>

      {/* 5. Foreground Canvas 2D: wireframe drafting boxes, corner handles, ripples & cursor swarm */}
      <canvas
        ref={fgCanvasRef}
        aria-hidden="true"
        className="fixed inset-0 z-20 pointer-events-none"
      />

      {/* 6. Minimal bottom-left telemetry pill & 3D/2D toggle (keeps right corner free for BDX-01) */}
      <div className="fixed bottom-5 left-4 z-40 pointer-events-auto select-none">
        <button
          type="button"
          onClick={toggleFlatMode}
          aria-label={isFlatMode ? 'Enable 3D tilt plane' : 'Switch to flat 2D view'}
          title={isFlatMode ? 'Switch to 3D tilted library view' : 'Flatten library to 2D'}
          className="flex items-center gap-2 px-2.5 py-2 rounded-xl bg-[#0D1011]/95 border border-white/[0.14] text-ivory shadow-[0_6px_20px_rgba(0,0,0,0.55)] active:scale-95 transition-transform font-mono text-[10px]"
        >
          {isFlatMode ? (
            <Layers className="w-3.5 h-3.5 text-slate-300" />
          ) : (
            <Box className="w-3.5 h-3.5 text-[#BAE6FD]" />
          )}
          <span className="flex items-center gap-1.5 tracking-wider">
            <span
              ref={tiltHudRef}
              className={isFlatMode ? 'text-slate-400 font-semibold' : 'text-[#BAE6FD] font-bold'}
            >
              0°
            </span>
            <span className="text-white/25">·</span>
            <span ref={zoneHudRef} className="text-white/90 font-semibold">
              01/06
            </span>
            <span className="text-white/25">·</span>
            <span ref={buildHudRef} className="text-[#A2B29F] font-semibold">
              100%
            </span>
          </span>
        </button>
      </div>
    </div>
  );
}
