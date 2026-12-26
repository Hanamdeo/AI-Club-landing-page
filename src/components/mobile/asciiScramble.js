/**
 * ASCII processing / terminal decode scramble helper for mobile cards.
 * Operates strictly on leaf Text nodes, preserving exact string length,
 * spaces, and punctuation so cards never reflow or jump while decoding.
 */

const ACTIVE_GLYPHS = '0123456789abcdef*+=<>[]/\\|_~:#';
const STREAM_GLYPHS = '01_:/\\|-+<>[]{}=';

const SKIP_TAGS = new Set([
  'SCRIPT',
  'STYLE',
  'NOSCRIPT',
  'SVG',
  'PATH',
  'CIRCLE',
  'RECT',
  'LINE',
  'POLYLINE',
  'POLYGON',
  'INPUT',
  'TEXTAREA',
  'SELECT',
  'OPTION',
]);

function hashInt(n) {
  let x = (n | 0) ^ 0x9e3779b9;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  return (x ^ (x >>> 16)) >>> 0;
}

/**
 * Compute a scrambled ASCII processing string for a given decode progress [0..1].
 * - progress <= 0.04: dense processing ASCII stream
 * - 0.04 < progress < 0.90: left-to-right decode wave locking in real characters
 * - progress >= 0.90: exact original string restored verbatim
 */
export function scrambleText(original, progress, tick, seed = 1) {
  if (!original || progress >= 0.90) return original;

  const len = original.length;
  if (len === 0) return original;

  // Map progress into a smooth decode frontier sweeping past the end of the string
  const wave = Math.max(0, Math.min(1, (progress - 0.08) / 0.80));
  const lockedFloat = wave * len;
  const bandWidth = Math.max(2, Math.min(8, Math.ceil(len * 0.22)));

  let out = '';
  for (let i = 0; i < len; i++) {
    const ch = original[i];
    // Preserve whitespace and structural line breaks verbatim to prevent reflow
    if (ch === ' ' || ch === '\n' || ch === '\t' || ch === '\r') {
      out += ch;
      continue;
    }

    if (i < lockedFloat) {
      // Already decoded & locked into real character
      out += ch;
    } else if (i < lockedFloat + bandWidth) {
      // Active processing cursor band — fast ASCII glyph cycling
      const idx = hashInt(seed * 31 + i * 17 + tick * 13) % ACTIVE_GLYPHS.length;
      out += ACTIVE_GLYPHS[idx];
    } else {
      // Ahead of wave — calmer binary/ASCII processing stream
      const slowTick = tick >> 1;
      const idx = hashInt(seed * 53 + i * 29 + slowTick * 7) % STREAM_GLYPHS.length;
      out += STREAM_GLYPHS[idx];
    }
  }
  return out;
}

/**
 * Check whether an element or any ancestor inside `boundary` should be excluded
 * from ASCII text scrambling (inputs, icons, SVGs, options, etc.).
 */
function shouldSkipTextNode(node, boundary) {
  let el = node.parentElement;
  while (el && el !== boundary) {
    if (SKIP_TAGS.has(el.tagName)) return true;
    if (el.getAttribute?.('aria-hidden') === 'true') return true;
    if (el.getAttribute?.('data-no-scramble') !== null) return true;
    el = el.parentElement;
  }
  return false;
}

/**
 * Collect unique, non-empty leaf Text nodes belonging to `rootEl`.
 */
export function collectScrambleNodes(rootEl, maxNodes = 48) {
  if (!rootEl || typeof document === 'undefined') return [];
  const results = [];
  const walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT);
  let current = walker.nextNode();
  while (current && results.length < maxNodes) {
    const raw = current.nodeValue;
    if (raw && raw.trim().length > 0 && !shouldSkipTextNode(current, rootEl)) {
      results.push({
        node: current,
        original: raw,
        seed: hashInt(raw.length * 97 + raw.charCodeAt(0) * 13 + results.length * 41) & 0xffff,
      });
    }
    current = walker.nextNode();
  }
  return results;
}
