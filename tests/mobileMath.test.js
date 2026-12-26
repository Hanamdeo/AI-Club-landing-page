import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PERSPECTIVE_PX,
  ORIGIN_Y_RATIO,
  projectPoint,
  projectRectQuad,
  sampleQuadPerimeter,
  computeTargetTiltDeg,
} from '../src/components/mobile/mobileMath.js';

test('projectPoint returns exact untransformed coordinates when tilt is 0', () => {
  const p = projectPoint(120, 480, 200, 0, 390, 844);
  assert.ok(p);
  assert.equal(Math.round(p.x), 120);
  assert.equal(Math.round(p.y), 280);
  assert.equal(p.scale, 1);
});

test('projectPoint tilts top away (smaller scale) and bottom closer (larger scale) under positive rotateX', () => {
  const vpW = 390;
  const vpH = 844;
  const tiltRad = (20 * Math.PI) / 180;
  const oy = vpH * ORIGIN_Y_RATIO;

  const top = projectPoint(vpW * 0.5 + 100, oy - 220, 0, tiltRad, vpW, vpH);
  const bot = projectPoint(vpW * 0.5 + 100, oy + 220, 0, tiltRad, vpW, vpH);

  assert.ok(top && bot);
  assert.ok(top.scale < 1, `expected top scale < 1, got ${top.scale}`);
  assert.ok(bot.scale > 1, `expected bot scale > 1, got ${bot.scale}`);
  assert.ok(top.x - vpW * 0.5 < 100, 'top right edge should narrow toward vanishing point');
  assert.ok(bot.x - vpW * 0.5 > 100, 'bottom right edge should widen toward camera');
  assert.ok(top.z < 0 && bot.z > 0);
});

test('projectRectQuad returns valid clockwise quad and clamps near-camera bottom edge', () => {
  const rect = { x: 20, y: 100, w: 350, h: 1800 };
  const quad = projectRectQuad(rect, 0, (24 * Math.PI) / 180, 390, 844, 0, PERSPECTIVE_PX, ORIGIN_Y_RATIO);
  assert.ok(quad);
  assert.ok(quad.tl.x < quad.tr.x);
  assert.ok(quad.bl.x < quad.br.x);
  assert.ok(quad.bl.y > quad.tl.y);
});

test('sampleQuadPerimeter wraps cleanly and interpolates corners', () => {
  const quad = {
    tl: { x: 0, y: 0, scale: 1 },
    tr: { x: 100, y: 0, scale: 1 },
    br: { x: 100, y: 200, scale: 1 },
    bl: { x: 0, y: 200, scale: 1 },
  };
  const midTop = sampleQuadPerimeter(quad, 0.125);
  assert.equal(Math.round(midTop.x), 50);
  assert.equal(Math.round(midTop.y), 0);

  const midBottom = sampleQuadPerimeter(quad, 0.625);
  assert.equal(Math.round(midBottom.x), 50);
  assert.equal(Math.round(midBottom.y), 200);
});

test('computeTargetTiltDeg starts flat at top, leans back on scroll, and flattens for flat mode or input focus', () => {
  assert.equal(computeTargetTiltDeg(0, 0, false, false), 0);
  assert.ok(computeTargetTiltDeg(0.5, 0, false, false) > 12);
  assert.ok(computeTargetTiltDeg(1.0, 0, false, false) > computeTargetTiltDeg(0.3, 0, false, false));
  assert.ok(computeTargetTiltDeg(0.5, 1600, false, false) > computeTargetTiltDeg(0.5, 0, false, false));
  assert.equal(computeTargetTiltDeg(0.8, 1200, true, false), 0);
  assert.equal(computeTargetTiltDeg(0.8, 0, false, true), 2);
});
