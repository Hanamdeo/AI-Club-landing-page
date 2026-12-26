'use client';

import { useEffect } from 'react';
import { clamp, lerp, easeOutCubic } from './mobileMath';

const STACK_CONTAINER_SELECTOR = 'main div, main section';
const SKIP_TAG_SET = new Set(['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON', 'LABEL', 'IMG', 'SVG', 'HEADER', 'FOOTER', 'NAV']);

function isInsideExcludedChrome(el) {
  let node = el;
  while (node && node !== document.body) {
    const tag = node.tagName;
    if (tag === 'HEADER' || tag === 'FOOTER' || tag === 'NAV' || tag === 'FORM') {
      return true;
    }
    const cls = typeof node.className === 'string' ? node.className : '';
    if (cls.includes('fixed') || cls.includes('overflow-x-auto') || cls.includes('modal')) {
      return true;
    }
    if (node.getAttribute?.('role') === 'dialog' || node.getAttribute?.('role') === 'tablist') {
      return true;
    }
    node = node.parentElement;
  }
  return false;
}

function isCandidateCard(el, parentWidth) {
  if (!el || SKIP_TAG_SET.has(el.tagName)) return false;
  if (el.getAttribute?.('aria-hidden') === 'true') return false;

  const rect = el.getBoundingClientRect();
  if (rect.width < Math.max(180, parentWidth * 0.68) || rect.height < 88) return false;
  // Avoid wrapping gigantic full-page sections as single cards
  if (rect.height > window.innerHeight * 2.4) return false;

  const cls = typeof el.className === 'string' ? el.className : '';
  const hasRoundedBox = /rounded-(xl|2xl|3xl)/.test(cls);
  const hasCardBgOrBorder =
    /bg-\[#|bg-black|bg-gradient|glass-card|glass-panel|solo-leveling-card/.test(cls) ||
    /border/.test(cls);

  if (hasRoundedBox && hasCardBgOrBorder) return true;

  // Support editorial portrait cards (e.g., CadreOrganicCard on /team)
  if (el.querySelector?.('img') && rect.height >= 180 && /flex-col/.test(cls)) {
    return true;
  }

  return false;
}

function discoverStackGroups(mainEl) {
  const containers = mainEl.querySelectorAll(STACK_CONTAINER_SELECTOR);
  const usedCards = new Set();
  const groups = [];

  for (let i = 0; i < containers.length; i++) {
    const container = containers[i];
    if (isInsideExcludedChrome(container)) continue;

    const cCls = typeof container.className === 'string' ? container.className : '';
    const isVerticalStack =
      /\bspace-y-/.test(cCls) ||
      (/\bgrid\b/.test(cCls) && /\bgrid-cols-1\b/.test(cCls)) ||
      (/\bflex\b/.test(cCls) && /\bflex-col\b/.test(cCls));

    if (!isVerticalStack) continue;

    const cRect = container.getBoundingClientRect();
    if (cRect.width < 200) continue;

    const children = Array.from(container.children).filter(
      (child) => !usedCards.has(child) && isCandidateCard(child, cRect.width)
    );

    if (children.length < 2) continue;

    // Confirm children truly flow in a single vertical column (not side-by-side)
    let isSingleColumn = true;
    for (let k = 1; k < children.length; k++) {
      const prevR = children[k - 1].getBoundingClientRect();
      const curR = children[k].getBoundingClientRect();
      if (Math.abs(curR.top - prevR.top) < 16) {
        isSingleColumn = false;
        break;
      }
    }
    if (!isSingleColumn) continue;

    children.forEach((child) => usedCards.add(child));
    groups.push({ container, cards: children });
  }

  return groups;
}

/**
 * MobileCardStack
 *
 * Applies buttery, GPU-composited sticky card stacking across every mobile subpage
 * (/about, /events, /projects, /research, /gallery, /team, /blog, /news, /join, etc.).
 * - Zero idle CPU: updates strictly inside scroll/resize rAF ticks
 * - Safe tall-card pinning: tall cards scroll completely before pinning at their bottom edge
 * - White vertical side gradient borders matching the mobile Library page
 * - Strictly mobile-only & automatically skipped on / (home) and /manali (admin)
 */
export default function MobileCardStack({ pathname }) {
  useEffect(() => {
    const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;
    const mqReduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (!isMobile) return undefined;

    const mainEl = document.querySelector('main');
    if (!mainEl) return undefined;

    document.body.classList.add('has-mobile-stack');

    let groups = [];
    let managedCards = [];
    let rafId = 0;
    let measureRaf = 0;
    let reducedMotion = mqReduced.matches;

    const onReducedChange = (e) => {
      reducedMotion = e.matches;
      scheduleScrollUpdate();
    };
    mqReduced.addEventListener('change', onReducedChange);

    const clearCardStyles = (el) => {
      if (!el) return;
      el.classList.remove('mobile-stack-card', 'mobile-stack-card--solid');
      el.style.position = '';
      el.style.top = '';
      el.style.zIndex = '';
      el.style.transform = '';
      el.style.opacity = '';
      el.style.transformOrigin = '';
      el.style.willChange = '';
    };

    const clearGroupStyles = (group) => {
      group.container.classList.remove('mobile-stack-group');
      group.cards.forEach((c) => clearCardStyles(c.el));
    };

    const setupGroups = () => {
      // Tear down previous annotations cleanly
      groups.forEach(clearGroupStyles);
      groups = [];
      managedCards = [];

      const vpH = window.visualViewport?.height || window.innerHeight;
      const found = discoverStackGroups(mainEl);

      found.forEach(({ container, cards }) => {
        container.classList.add('mobile-stack-group');
        const entries = cards.map((el, idx) => {
          const rect = el.getBoundingClientRect();
          const maxReadableH = vpH - 112;
          const cascade = Math.min(idx, 4) * 10;
          const pinTop =
            rect.height <= maxReadableH
              ? Math.round(82 + cascade)
              : Math.round(vpH - rect.height - 20);

          const cls = typeof el.className === 'string' ? el.className : '';
          const needsBacking = !/bg-\[#|bg-black|bg-gradient|glass-card|glass-panel/.test(cls);

          el.classList.add('mobile-stack-card');
          if (needsBacking) el.classList.add('mobile-stack-card--solid');
          el.style.position = 'sticky';
          el.style.top = `${pinTop}px`;
          el.style.zIndex = String(2 + idx);
          el.style.transformOrigin = '50% 0%';

          return {
            el,
            pinTop,
            height: rect.height,
            lastKey: '',
          };
        });

        groups.push({ container, cards: entries });
        managedCards.push(...entries);
      });

      updateStackVisuals();
    };

    const updateStackVisuals = () => {
      rafId = 0;
      const vpH = window.visualViewport?.height || window.innerHeight;

      for (let g = 0; g < groups.length; g++) {
        const list = groups[g].cards;
        for (let i = 0; i < list.length; i++) {
          const item = list[i];
          const next = list[i + 1];

          if (!next || reducedMotion) {
            if (item.lastKey !== 'rest') {
              item.lastKey = 'rest';
              item.el.style.transform = '';
              item.el.style.opacity = '';
            }
            continue;
          }

          const nextTop = next.el.getBoundingClientRect().top;
          const startOverlap = Math.min(vpH * 0.92, item.pinTop + Math.min(item.height, vpH * 0.65));
          const endOverlap = Math.max(next.pinTop, item.pinTop + 16);
          const span = Math.max(120, startOverlap - endOverlap);
          const raw = clamp((startOverlap - nextTop) / span, 0, 1);
          const ease = easeOutCubic(raw);

          const scale = lerp(1, 0.94, ease);
          const op = lerp(1, 0.60, ease);
          const lift = lerp(0, -6, ease);

          const qScale = Math.round(scale * 1000) / 1000;
          const qOp = Math.round(op * 100) / 100;
          const key = `${qScale}|${qOp}`;

          if (item.lastKey !== key) {
            item.lastKey = key;
            if (raw <= 0.005) {
              item.el.style.transform = '';
              item.el.style.opacity = '';
              item.el.style.willChange = '';
            } else {
              item.el.style.willChange = 'transform, opacity';
              item.el.style.transform = `translate3d(0, ${lift.toFixed(1)}px, 0) scale3d(${qScale}, ${qScale}, 1)`;
              item.el.style.opacity = qOp.toFixed(2);
            }
          }
        }
      }
    };

    const scheduleScrollUpdate = () => {
      if (rafId) return;
      rafId = requestAnimationFrame(updateStackVisuals);
    };

    const scheduleSetup = () => {
      if (measureRaf) return;
      measureRaf = requestAnimationFrame(() => {
        measureRaf = 0;
        if (window.innerWidth >= 768) {
          groups.forEach(clearGroupStyles);
          groups = [];
          managedCards = [];
          document.body.classList.remove('has-mobile-stack');
          return;
        }
        document.body.classList.add('has-mobile-stack');
        setupGroups();
      });
    };

    // Wait one frame for client-hydrated data/filters to finish initial paint
    const initTimer = window.setTimeout(setupGroups, 80);

    window.addEventListener('scroll', scheduleScrollUpdate, { passive: true });
    window.addEventListener('resize', scheduleSetup, { passive: true });
    window.visualViewport?.addEventListener('resize', scheduleSetup);

    const observer = new MutationObserver((mutations) => {
      // Only rescan when DOM children change (filters, tabs, pagination), ignoring style-only ticks
      const structural = mutations.some((m) => m.type === 'childList' && (m.addedNodes.length > 0 || m.removedNodes.length > 0));
      if (structural) {
        scheduleSetup();
      }
    });
    observer.observe(mainEl, { childList: true, subtree: true });

    return () => {
      window.clearTimeout(initTimer);
      if (rafId) cancelAnimationFrame(rafId);
      if (measureRaf) cancelAnimationFrame(measureRaf);
      window.removeEventListener('scroll', scheduleScrollUpdate);
      window.removeEventListener('resize', scheduleSetup);
      window.visualViewport?.removeEventListener('resize', scheduleSetup);
      mqReduced.removeEventListener('change', onReducedChange);
      observer.disconnect();
      groups.forEach(clearGroupStyles);
      document.body.classList.remove('has-mobile-stack');
    };
  }, [pathname]);

  return null;
}
