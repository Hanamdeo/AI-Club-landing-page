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

const CARD_SELECTOR = '.glass-panel, .glass-card';

// Smooth cubic overshoot for crisp diagonal snap-in without bouncy wobble
function easeOutSnap(t) {
  const c = clamp(t, 0, 1);
  const c1 = 1.18;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(c - 1, 3) + c1 * Math.pow(c - 1, 2);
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
 * MobileSwarmExperience (Zero-Canvas GPU-Composited Edition)
 *
 * High-performance mobile replacement for the desktop WebGL 3D facility:
 *   - The entire page and receding 3D drafting grid tilt backwards on the GPU compositor
 *   - Every card starts as a glowing corner dot and explodes diagonally across into full view
 *     with asymmetric whip-stretch scaling (top-left <-> top-right alternating origins)
 *   - Card text streams processing ASCII codes before locking cleanly into readable copy
 *   - Uses modern Chrome Web APIs with graceful fallbacks:
 *       Scroll-Driven Animations API (ScrollTimeline), visualViewport, ResizeObserver,
 *       MutationObserver, Vibration API, and prefers-reduced-motion
 */
export default function MobileSwarmExperience({
  scrollProgressRef,
  onZoneChange,
  onRegisterNavigator,
  renderZones,
}) {
  const spacerRef = useRef(null);
  const stageRef = useRef(null);
  const planeRef = useRef(null);
  const gridRef = useRef(null);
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
    const plane = planeRef.current;
    const grid = gridRef.current;
    const topRailFill = topRailFillRef.current;
    if (!strip || !spacer || !plane) return;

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

    let vpH = window.visualViewport?.height || window.innerHeight;
    let docHeight = Math.max(strip.scrollHeight, vpH * 2);
    let zones = [];
    let cards = [];
    const lockedZones = new Set([0]);
    let isInputFocused = false;

    const resetZoneStyles = (el) => {
      if (!el) return;
      el.style.transform = '';
      el.style.opacity = '';
      el.style.willChange = '';
      el.style.transformOrigin = '';
    };

    const resetCardStyles = (el) => {
      if (!el) return;
      el.style.opacity = '';
      el.style.transform = '';
      el.style.transformOrigin = '';
      el.style.willChange = '';
    };

    const restoreCardText = (card) => {
      if (!card?.textNodes || card.textRestored) return;
      for (let t = 0; t < card.textNodes.length; t++) {
        const entry = card.textNodes[t];
        if (entry.node.nodeValue !== entry.original) {
          entry.node.nodeValue = entry.original;
        }
      }
      card.textRestored = true;
    };

    const restoreAllText = () => {
      for (let i = 0; i < cards.length; i++) {
        restoreCardText(cards[i]);
      }
    };

    // Measure untransformed document coordinates for all zones & card shells
    const measureLayout = () => {
      restoreAllText();
      vpH = window.visualViewport?.height || window.innerHeight;
      docHeight = Math.max(strip.scrollHeight + 120, vpH * 1.5);
      spacer.style.height = `${docHeight}px`;

      const prevProgressByEl = new WeakMap();
      for (let i = 0; i < cards.length; i++) {
        prevProgressByEl.set(cards[i].el, cards[i].progress);
      }

      const nextZones = [];
      const nextCards = [];
      const zoneNodes = strip.querySelectorAll('[data-swarm-zone]');

      zoneNodes.forEach((zoneEl, idx) => {
        const zRect = measureOffsetRelativeTo(zoneEl, strip);
        if (!zRect) return;
        const zoneIndex = Number(zoneEl.getAttribute('data-zone-index') ?? idx);

        // Pin short zones cleanly beneath the navbar in a cascading stack;
        // pin tall zones at their bottom edge so 100% of inner content stays scrollable first.
        const maxReadableH = vpH - 110;
        const cascadeOffset = Math.min(zoneIndex, 3) * 10;
        const pinTop =
          zRect.h <= maxReadableH ? 78 + cascadeOffset : vpH - zRect.h - 24;

        // Monotonic z-index so incoming cards slide cleanly OVER pinned previous cards
        zoneEl.style.position = 'relative';
        zoneEl.style.zIndex = String(10 + zoneIndex);

        nextZones.push({
          el: zoneEl,
          index: zoneIndex,
          id: ZONE_IDS[zoneIndex] || 'entry',
          rect: zRect,
          pinTop,
          progress: idx === 0 ? 0.1 : 0,
          lastStackKey: '',
        });

        const matches = zoneEl.querySelectorAll(CARD_SELECTOR);
        const zoneCards = [];

        for (let m = 0; m < matches.length; m++) {
          const el = matches[m];
          const rect = measureOffsetRelativeTo(el, strip);
          if (!rect || rect.w < 48 || rect.h < 32) continue;

          const isOuterPanel = el.classList.contains('glass-panel');
          const prevP = prevProgressByEl.get(el);
          zoneCards.push({
            el,
            isOuterPanel,
            zoneIndex,
            cardOrder: m,
            originCorner: m % 2 === 0 ? '0% 0%' : '100% 0%',
            leadX: m % 2 === 0,
            rect,
            progress: typeof prevP === 'number' ? prevP : zoneIndex === 0 ? 0.08 : 0,
            appliedBucket: -1,
            textNodes: [],
            textRestored: true,
          });
        }

        // Assign each leaf text node to its INNERMOST card (capped to key nodes for 60/120fps)
        const claimed = new Set();
        const owners = [...zoneCards].sort((a, b) => a.rect.w * a.rect.h - b.rect.w * b.rect.h);
        for (let o = 0; o < owners.length; o++) {
          const owner = owners[o];
          const nodes = collectScrambleNodes(owner.el, 18);
          const unique = [];
          for (let n = 0; n < nodes.length; n++) {
            if (claimed.has(nodes[n].node)) continue;
            claimed.add(nodes[n].node);
            unique.push(nodes[n]);
          }
          owner.textNodes = unique;
        }

        nextCards.push(...zoneCards);
      });

      zones = nextZones;
      cards = nextCards;
    };

    measureLayout();

    // Hysteresis prevents ResizeObserver feedback loops from proportional ASCII glyphs
    let measureRaf = 0;
    let lastMeasuredHeight = strip.scrollHeight;
    let lastMeasuredWidth = window.visualViewport?.width || window.innerWidth;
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
        measureLayout();
      });
    };

    const resizeObserver = new ResizeObserver(() => scheduleMeasure(false));
    resizeObserver.observe(strip);

    const mutationObserver = new MutationObserver(() => scheduleMeasure(true));
    mutationObserver.observe(strip, { childList: true, subtree: true });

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

    const vv = window.visualViewport;
    const handleViewportResize = () => scheduleMeasure(true);
    if (vv) vv.addEventListener('resize', handleViewportResize);
    window.addEventListener('resize', handleViewportResize, { passive: true });
    window.addEventListener('orientationchange', handleViewportResize, { passive: true });

    // Pure GPU compositor-only dot -> diagonal corner stretch-explode (zero paint churn)
    const applyCardTransform = (card, p, forceFlat) => {
      if (forceFlat || reducedMotion) {
        if (card.appliedBucket !== 999) {
          card.appliedBucket = 999;
          resetCardStyles(card.el);
        }
        return;
      }

      const bucket = p >= 0.98 ? 100 : p <= 0.01 ? 0 : Math.round(p * 100);
      if (card.appliedBucket === bucket) return;
      card.appliedBucket = bucket;

      if (bucket >= 100) {
        resetCardStyles(card.el);
        return;
      }

      card.el.style.transformOrigin = card.originCorner;
      card.el.style.willChange = 'transform, opacity';

      if (bucket <= 0) {
        // Starts collapsed as a tiny dot at its origin corner
        card.el.style.opacity = '0';
        card.el.style.transform = 'scale3d(0.03, 0.03, 1)';
        return;
      }

      // Asymmetric diagonal stretch-explode: one axis shoots fast while the other
      // snaps slightly behind, creating a sharp corner-to-corner explosion into view!
      const fastT = clamp((p - 0.02) / 0.56, 0, 1);
      const trailT = clamp((p - 0.08) / 0.66, 0, 1);
      const fastScale = lerp(0.03, 1, easeOutCubic(fastT));
      const trailScale = lerp(0.03, 1, easeOutSnap(trailT));

      const sx = card.leadX ? fastScale : trailScale;
      const sy = card.leadX ? trailScale : fastScale;
      const opacity = clamp(p / 0.24, 0, 1);

      card.el.style.opacity = opacity.toFixed(3);
      card.el.style.transform = `scale3d(${sx.toFixed(4)}, ${sy.toFixed(4)}, 1)`;
    };

    // Runtime scroll & spring state
    let lastScrollY = window.scrollY || 0;
    let smoothedScrollY = lastScrollY;
    let smoothedScrollVel = 0;
    let scrollVelocity = 0;
    let currentTiltDeg = 0;
    let currentTiltVel = 0;
    let lastAppliedTilt = -1;
    let lastAppliedScroll = -1;
    let introTime = 0;
    let lastHudUpdate = 0;
    let lastAsciiTime = 0;
    let asciiTick = 0;
    let lastTime = performance.now();
    let rafId = 0;

    const tick = (now) => {
      rafId = requestAnimationFrame(tick);

      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      introTime += dt;

      const rawScrollY = window.scrollY || document.documentElement.scrollTop || 0;
      const maxScroll = Math.max(1, docHeight - vpH);
      const scrollProgress = clamp(rawScrollY / maxScroll, 0, 1);

      if (scrollProgressRef) {
        scrollProgressRef.current = scrollProgress;
      }

      // Crisp, finger-glued scroll tracking + silky critically-damped backward 3D tilt
      const instVel = (rawScrollY - lastScrollY) / Math.max(0.008, dt);
      lastScrollY = rawScrollY;
      scrollVelocity = lerp(scrollVelocity, instVel, 1 - Math.exp(-5.0 * dt));

      const sSpring = stepSpring(smoothedScrollY, smoothedScrollVel, rawScrollY, 28, dt);
      smoothedScrollY = sSpring.value;
      smoothedScrollVel = sSpring.velocity;
      if (Math.abs(smoothedScrollY - rawScrollY) < 0.15 && Math.abs(smoothedScrollVel) < 3) {
        smoothedScrollY = rawScrollY;
        smoothedScrollVel = 0;
      }

      const flat = isFlatModeRef.current || reducedMotion;
      const targetTiltDeg = computeTargetTiltDeg(
        scrollProgress,
        scrollVelocity,
        flat,
        isInputFocused
      );
      const tSpring = stepSpring(currentTiltDeg, currentTiltVel, targetTiltDeg, 4.8, dt);
      currentTiltDeg = Math.max(0, tSpring.value);
      currentTiltVel = tSpring.velocity;
      if (flat && currentTiltDeg < 0.04) {
        currentTiltDeg = 0;
        currentTiltVel = 0;
      }

      // Only write plane/strip/grid transforms when changed (zero idle style recalcs)
      const qTilt = Math.round(currentTiltDeg * 100) / 100;
      if (qTilt !== lastAppliedTilt) {
        lastAppliedTilt = qTilt;
        plane.style.transform = qTilt > 0.01 ? `rotateX(${qTilt.toFixed(2)}deg)` : 'none';
      }

      const qScroll = Math.round(smoothedScrollY * 10) / 10;
      if (qScroll !== lastAppliedScroll) {
        lastAppliedScroll = qScroll;
        strip.style.transform = `translate3d(0, ${(-qScroll).toFixed(1)}px, 0)`;
        if (grid) {
          // Wrap the lightweight 36px blueprint grid seamlessly via GPU translate3d
          const wrapY = -(qScroll % 36);
          grid.style.transform = `translate3d(0, ${wrapY.toFixed(1)}px, 0)`;
        }
      }

      if (topRailFill && !hasNativeScrollTimelineRef.current) {
        topRailFill.style.transform = `scaleX(${scrollProgress.toFixed(4)})`;
      }

      // Fast Zone 1 arrival explosion (~1.05s) so hero starts as a dot & snaps open immediately
      const introProgress = reducedMotion ? 1 : clamp(0.04 + (introTime / 1.05) * 0.96, 0, 1);
      const nearBottomBoost = rawScrollY >= maxScroll - 48;

      // Throttle ASCII text decode to ~15fps for crisp, low-overhead terminal feel
      const shouldStepAscii = now - lastAsciiTime >= 66;
      if (shouldStepAscii) {
        lastAsciiTime = now;
        asciiTick += 1;
      }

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
        const zEnd = smoothedScrollY + vpH * 0.48;
        let zp = clamp((zStart - zone.rect.y) / Math.max(120, zStart - zEnd), 0, 1);
        if (zone.index === 0) zp = Math.max(zp, introProgress);
        if (nearBottomBoost && zone.index >= zones.length - 1) zp = 1;
        zone.progress = zp;

        if (zp >= 0.94 && !lockedZones.has(zone.index)) {
          lockedZones.add(zone.index);
          triggerMicroHaptic(lastHapticRef);
        } else if (zp < 0.30 && lockedZones.has(zone.index) && zone.index !== 0) {
          lockedZones.delete(zone.index);
        }

        // True 3D sticky-deck card stacking inside the tilted plane
        if (flat || reducedMotion) {
          if (zone.lastStackKey !== 'flat') {
            zone.lastStackKey = 'flat';
            resetZoneStyles(zone.el);
          }
          continue;
        }

        const nextZone = zones[z + 1];
        const rawTopInVp = zone.rect.y - smoothedScrollY;
        const isLast = !nextZone;

        // Pin once zone scrolls past its pinTop (capped so it un-pins cleanly after next zone finishes covering)
        let counterY = 0;
        if (!isLast && rawTopInVp < zone.pinTop) {
          const maxHold = Math.max(0, nextZone.rect.y - zone.rect.y + vpH * 0.35);
          counterY = clamp(zone.pinTop - rawTopInVp, 0, maxHold);
        }

        // Smooth depth recession as the NEXT zone glides up over this pinned card
        let cover = 0;
        if (nextZone) {
          const nextTopInVp = nextZone.rect.y - smoothedScrollY;
          const coverStart = vpH * 0.96;
          const coverEnd = Math.max(zone.pinTop + 20, vpH * 0.24);
          cover = clamp((coverStart - nextTopInVp) / Math.max(140, coverStart - coverEnd), 0, 1);
        }

        const stackScale = lerp(1, 0.915, easeOutCubic(cover));
        const stackOpacity = lerp(1, 0.56, easeOutCubic(cover));
        const stackLift = lerp(0, -10, easeOutCubic(cover));

        const qCounter = Math.round(counterY * 10) / 10;
        const qScale = Math.round(stackScale * 1000) / 1000;
        const qOp = Math.round(stackOpacity * 100) / 100;
        const stackKey = `${qCounter}|${qScale}|${qOp}`;

        if (zone.lastStackKey !== stackKey) {
          zone.lastStackKey = stackKey;
          if (qCounter === 0 && qScale === 1 && qOp === 1) {
            resetZoneStyles(zone.el);
          } else {
            zone.el.style.transformOrigin = '50% 0%';
            zone.el.style.willChange = 'transform, opacity';
            zone.el.style.transform = `translate3d(0, ${(qCounter + stackLift).toFixed(1)}px, 0) scale3d(${qScale}, ${qScale}, 1)`;
            zone.el.style.opacity = qOp.toFixed(2);
          }
        }
      }

      for (let i = 0; i < cards.length; i++) {
        const card = cards[i];
        const topInVp = card.rect.y - smoothedScrollY;

        // Starts exploding from a corner dot near bottom of screen;
        // fully snapped & crisp before reaching the reading center!
        const startLine = vpH * 0.96;
        const endLine = vpH * 0.56;
        let p = clamp((startLine - topInVp) / Math.max(90, startLine - endLine), 0, 1);

        if (card.zoneIndex === 0) {
          const stagger = Math.min(0.28, card.cardOrder * 0.14);
          const heroP = clamp((introProgress - stagger) / (1 - stagger), 0, 1);
          p = Math.max(p, heroP);
        }

        if (nearBottomBoost && card.zoneIndex >= zones.length - 1) {
          p = 1;
        }

        if (reducedMotion || flat) {
          p = 1;
        }

        card.progress = p;

        if (card.zoneIndex === activeZone) {
          visibleBuildSum += p;
          visibleBuildCount += 1;
        }

        applyCardTransform(card, p, isFlatModeRef.current);

        // Processing ASCII decode while the card expands (stops & restores verbatim at >= 0.92)
        if (card.textNodes.length > 0) {
          const isNearViewport =
            card.rect.y + card.rect.h >= smoothedScrollY - 120 &&
            card.rect.y <= smoothedScrollY + vpH + 180;
          if (flat || reducedMotion || p >= 0.92 || !isNearViewport) {
            restoreCardText(card);
          } else if (p > 0.16 && shouldStepAscii) {
            const textP = clamp((p - 0.16) / 0.76, 0, 0.899);
            for (let t = 0; t < card.textNodes.length; t++) {
              const entry = card.textNodes[t];
              const scrambled = scrambleText(entry.original, textP, asciiTick, entry.seed);
              if (entry.node.nodeValue !== scrambled) {
                entry.node.nodeValue = scrambled;
              }
            }
            card.textRestored = false;
          }
        }
      }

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

      if (now - lastHudUpdate > 100) {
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
      zones.forEach((z) => {
        resetZoneStyles(z.el);
        z.el.style.position = '';
        z.el.style.zIndex = '';
      });
      cards.forEach((c) => {
        resetCardStyles(c.el);
        restoreCardText(c);
      });
    };
  }, [scrollProgressRef]);

  return (
    <div className="relative w-full">
      {/* 1. Native-height scroll spacer driving real mobile inertia scroll */}
      <div
        ref={spacerRef}
        aria-hidden="true"
        className="w-full pointer-events-none"
        style={{ minHeight: '500vh' }}
      />

      {/* 2. Ultra-thin top scroll-driven progress rail (Chrome ScrollTimeline API) */}
      <div
        className="fixed top-0 left-0 right-0 h-[2px] z-[60] pointer-events-none bg-white/[0.06]"
        aria-hidden="true"
      >
        <div
          ref={topRailFillRef}
          className="h-full w-full origin-left bg-gradient-to-r from-[#A2B29F] via-white to-[#BAE6FD]"
          style={{ transform: 'scaleX(0)' }}
        />
      </div>

      {/* 3. Fixed 3D Perspective Stage holding the tilted scrolling page plane & CSS blueprint grid */}
      <div
        ref={stageRef}
        className="mobile-swarm-stage fixed inset-0 z-10 overflow-hidden pointer-events-none"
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
            backfaceVisibility: 'hidden',
          }}
        >
          {/* Compact GPU-wrapped 36px blueprint grid tilting in 3D lockstep (tiny VRAM footprint) */}
          <div
            ref={gridRef}
            aria-hidden="true"
            className="absolute -inset-x-24 -top-24 -bottom-48 bg-facility-grid opacity-55 will-change-transform pointer-events-none"
            style={{ backfaceVisibility: 'hidden' }}
          />

          <div
            ref={stripRef}
            className="relative w-full flex flex-col gap-12 px-2 pt-2 pb-36 will-change-transform pointer-events-auto"
            style={{ touchAction: 'pan-y', backfaceVisibility: 'hidden' }}
          >
            {renderZones({
              zoneIds: ZONE_DOM_IDS,
            })}
          </div>
        </div>
      </div>

      {/* 4. Minimal bottom-left telemetry pill & 3D/2D toggle (keeps right corner free for BDX-01) */}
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
