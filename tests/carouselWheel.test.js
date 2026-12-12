import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createWheelNavState,
  processCarouselWheelEvent,
} from '../src/lib/carouselWheel.js';

test('scroll up triggers prev (moves panels right) and scroll down triggers next (moves panels left)', () => {
  const upState = createWheelNavState();
  const up = processCarouselWheelEvent(upState, { deltaY: -100, deltaMode: 0 }, 1000);
  assert.deepEqual(up, { action: 'prev', shouldPreventDefault: true });

  const downState = createWheelNavState();
  const down = processCarouselWheelEvent(downState, { deltaY: 100, deltaMode: 0 }, 1000);
  assert.deepEqual(down, { action: 'next', shouldPreventDefault: true });
});

test('ignores ctrl+wheel pinch zoom and zero-delta events without blocking default', () => {
  const state = createWheelNavState();
  assert.deepEqual(
    processCarouselWheelEvent(state, { deltaY: -100, ctrlKey: true }, 1000),
    { action: null, shouldPreventDefault: false }
  );
  assert.deepEqual(
    processCarouselWheelEvent(state, { deltaX: 0, deltaY: 0 }, 1000),
    { action: null, shouldPreventDefault: false }
  );
});

test('accumulates continuous trackpad deltas and suppresses inertia during cooldown', () => {
  const state = createWheelNavState();

  assert.equal(processCarouselWheelEvent(state, { deltaY: 20 }, 100).action, null);
  assert.equal(processCarouselWheelEvent(state, { deltaY: 25 }, 116).action, null);
  assert.equal(processCarouselWheelEvent(state, { deltaY: 35 }, 132).action, 'next');

  // Events during 260ms cooldown still prevent page scroll without double-triggering
  const duringCooldown = processCarouselWheelEvent(state, { deltaY: 50 }, 200);
  assert.deepEqual(duringCooldown, { action: null, shouldPreventDefault: true });

  // Small trailing inertia after cooldown does not fire another step
  assert.equal(processCarouselWheelEvent(state, { deltaY: 20 }, 400).action, null);
  assert.equal(processCarouselWheelEvent(state, { deltaY: 15 }, 416).action, null);
});

test('resets accumulator immediately when scroll direction reverses', () => {
  const state = createWheelNavState();

  assert.equal(processCarouselWheelEvent(state, { deltaY: 25 }, 100).action, null);
  assert.equal(processCarouselWheelEvent(state, { deltaY: -25 }, 116).action, null);
  assert.equal(processCarouselWheelEvent(state, { deltaY: -55 }, 132).action, 'prev');
});

test('scales line-mode deltas (deltaMode === 1) for discrete wheel steps', () => {
  const state = createWheelNavState();
  const result = processCarouselWheelEvent(state, { deltaY: -3, deltaMode: 1 }, 50);
  assert.deepEqual(result, { action: 'prev', shouldPreventDefault: true });
});
