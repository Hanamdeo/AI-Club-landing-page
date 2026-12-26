/**
 * Exact 3D perspective projection helpers for the Mobile Swarm Experience.
 *
 * The projection math mirrors CSS:
 *   perspective: PERSPECTIVE_PX;
 *   perspective-origin: 50% (ORIGIN_Y_RATIO * 100)%;
 *   transform-origin: 50% (ORIGIN_Y_RATIO * 100)%;
 *   transform: rotateX(tiltDeg) translate3d(0, -scrollY, 0);
 *
 * Right-handed CSS coordinate convention:
 *   +X right, +Y down, +Z toward viewer.
 *   Positive rotateX(theta) tilts the TOP of the plane backwards (-Z, away)
 *   and brings the BOTTOM of the plane slightly forward (+Z, closer).
 */

export const PERSPECTIVE_PX = 680;
export const ORIGIN_Y_RATIO = 0.42;
export const MAX_SCROLL_TILT_DEG = 34;
export const MAX_VELOCITY_KICK_DEG = 10;

export function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / Math.max(0.0001, edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function easeOutCubic(t) {
  const c = clamp(t, 0, 1);
  return 1 - Math.pow(1 - c, 3);
}

export function easeInOutCubic(t) {
  const c = clamp(t, 0, 1);
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

/**
 * Critically-damped spring integrator (analytic approximation) for ultra-smooth,
 * zero-overshoot motion of the 3D tilt plane, scroll mirror, and cursor swarm.
 */
export function stepSpring(value, velocity, target, omega, dt) {
  const f = 1 + 2 * dt * omega;
  const oo = omega * omega;
  const hoo = dt * oo;
  const hhoo = dt * hoo;
  const detInv = 1 / (f + hhoo);
  const detX = f * value + dt * velocity + hhoo * target;
  const detV = velocity + hoo * (target - value);
  return {
    value: detX * detInv,
    velocity: detV * detInv,
  };
}

/**
 * Deterministic seeded PRNG (Mulberry32) for consistent swarm layouts.
 */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Project a single point (docX, docY) from the untransformed document strip
 * into 2D screen coordinates matching the tilted CSS 3D plane.
 *
 * Returns null if the point is behind or dangerously close to the camera plane.
 */
export function projectPoint(
  docX,
  docY,
  scrollY,
  tiltRad,
  vpWidth,
  vpHeight,
  zOffset = 0,
  perspective = PERSPECTIVE_PX,
  originYRatio = ORIGIN_Y_RATIO
) {
  const ox = vpWidth * 0.5;
  const oy = vpHeight * originYRatio;

  const px = docX - ox;
  const py = docY - scrollY - oy;

  const cosT = Math.cos(tiltRad);
  const sinT = Math.sin(tiltRad);

  // Rotate around X axis by +tiltRad (matches CSS rotateX(+deg))
  const yRot = py * cosT - zOffset * sinT;
  const zRot = py * sinT + zOffset * cosT;

  const denom = perspective - zRot;
  if (denom <= 60) {
    return null;
  }

  const s = perspective / denom;
  return {
    x: ox + px * s,
    y: oy + yRot * s,
    scale: s,
    z: zRot,
  };
}

/**
 * Project an axis-aligned document rectangle into a 4-corner perspective quad.
 * Corners ordered clockwise: [topLeft, topRight, bottomRight, bottomLeft].
 */
export function projectRectQuad(
  rect,
  scrollY,
  tiltRad,
  vpWidth,
  vpHeight,
  zOffset = 0,
  perspective = PERSPECTIVE_PX,
  originYRatio = ORIGIN_Y_RATIO
) {
  const x0 = rect.x;
  const y0 = rect.y;
  const x1 = rect.x + rect.w;
  const y1 = rect.y + rect.h;

  // Clip bottom slightly so quads running close to camera never explode
  const cosT = Math.cos(tiltRad);
  const sinT = Math.sin(tiltRad);
  const oy = vpHeight * originYRatio;

  let maxDocY = y1;
  if (sinT > 0.001) {
    const safePy = (perspective - 120 - zOffset * cosT) / sinT;
    maxDocY = Math.min(y1, scrollY + oy + safePy);
  }
  const safeY0 = Math.min(y0, maxDocY - 1);
  if (safeY0 >= maxDocY) return null;

  const tl = projectPoint(x0, safeY0, scrollY, tiltRad, vpWidth, vpHeight, zOffset, perspective, originYRatio);
  const tr = projectPoint(x1, safeY0, scrollY, tiltRad, vpWidth, vpHeight, zOffset, perspective, originYRatio);
  const br = projectPoint(x1, maxDocY, scrollY, tiltRad, vpWidth, vpHeight, zOffset, perspective, originYRatio);
  const bl = projectPoint(x0, maxDocY, scrollY, tiltRad, vpWidth, vpHeight, zOffset, perspective, originYRatio);

  if (!tl || !tr || !br || !bl) return null;

  return { tl, tr, br, bl };
}

/**
 * Interpolate a point along the perimeter of a 4-corner quad (u in [0, 1]).
 */
export function sampleQuadPerimeter(quad, u) {
  const t = ((u % 1) + 1) % 1;
  const seg = t * 4;
  if (seg < 1) {
    return {
      x: lerp(quad.tl.x, quad.tr.x, seg),
      y: lerp(quad.tl.y, quad.tr.y, seg),
      scale: lerp(quad.tl.scale, quad.tr.scale, seg),
    };
  }
  if (seg < 2) {
    const k = seg - 1;
    return {
      x: lerp(quad.tr.x, quad.br.x, k),
      y: lerp(quad.tr.y, quad.br.y, k),
      scale: lerp(quad.tr.scale, quad.br.scale, k),
    };
  }
  if (seg < 3) {
    const k = seg - 2;
    return {
      x: lerp(quad.br.x, quad.bl.x, k),
      y: lerp(quad.br.y, quad.bl.y, k),
      scale: lerp(quad.br.scale, quad.bl.scale, k),
    };
  }
  const k = seg - 3;
  return {
    x: lerp(quad.bl.x, quad.tl.x, k),
    y: lerp(quad.bl.y, quad.tl.y, k),
    scale: lerp(quad.bl.scale, quad.tl.scale, k),
  };
}

/**
 * Compute an element's untransformed coordinates relative to an ancestor container
 * using offsetLeft/offsetTop traversal (zero transform/perspective distortion).
 */
export function measureOffsetRelativeTo(el, container) {
  let x = 0;
  let y = 0;
  let node = el;
  while (node && node !== container) {
    x += node.offsetLeft || 0;
    y += node.offsetTop || 0;
    node = node.offsetParent;
  }
  if (node !== container) {
    // Fallback if offsetParent chain skips container (rare, e.g. display: contents)
    return null;
  }
  return {
    x,
    y,
    w: el.offsetWidth || 0,
    h: el.offsetHeight || 0,
  };
}

/**
 * Compute a smooth target backward tilt angle (in degrees) based on
 * normalized scroll progress [0..1], scroll velocity (px/s), and form focus state.
 */
export function computeTargetTiltDeg(scrollProgress, scrollVelocityPxPerSec, isFlatMode, isInputFocused) {
  if (isFlatMode) return 0;
  if (isInputFocused) return 2;

  // Starts completely flat at the top hero (0°), then leans gracefully backwards
  // into a deeper 3D drafting monolith as you scroll down the library page.
  const baseCurve = smoothstep(0.0, 0.22, scrollProgress);
  const deepLean = smoothstep(0.22, 1.0, scrollProgress) * 9.5;
  const baseTilt = baseCurve * (MAX_SCROLL_TILT_DEG - 9.5) + deepLean;

  // Gentle velocity-reactive lean kick when scrolling quickly
  const velNorm = clamp(scrollVelocityPxPerSec / 1800, -0.45, 1.0);
  const velKick = velNorm * MAX_VELOCITY_KICK_DEG;

  return clamp(baseTilt + velKick, 0, 42);
}
