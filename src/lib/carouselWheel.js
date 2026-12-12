/**
 * carouselWheel.js
 * Pure wheel-delta normalization and step state machine for hover-based
 * 3D carousel traversal.
 *
 * Direction mapping:
 * - Scroll UP   (deltaY < 0) -> 'prev' (cards visually shift right)
 * - Scroll DOWN (deltaY > 0) -> 'next' (cards visually shift left)
 */

const LINE_DELTA_PX = 36;
const PAGE_DELTA_PX = 400;
const CONTINUOUS_THRESHOLD_PX = 75;
const DISCRETE_STEP_MIN_PX = 30;
const GESTURE_RESET_IDLE_MS = 120;
const DISCRETE_COOLDOWN_MS = 180;
const CONTINUOUS_COOLDOWN_MS = 260;

/**
 * Create mutable wheel accumulator state for a carousel instance.
 */
export function createWheelNavState() {
  return {
    accumulator: 0,
    lastEventTime: null,
    cooldownUntil: 0,
    lastDirection: 0,
  };
}

/**
 * Normalize a WheelEvent-like payload and decide whether the carousel should step.
 *
 * @param {ReturnType<typeof createWheelNavState>} state
 * @param {{ deltaX?: number, deltaY?: number, deltaMode?: number, ctrlKey?: boolean }} event
 * @param {number} now High-resolution timestamp in milliseconds
 * @returns {{ action: 'prev' | 'next' | null, shouldPreventDefault: boolean }}
 */
export function processCarouselWheelEvent(state, event, now) {
  if (!event || event.ctrlKey) {
    return { action: null, shouldPreventDefault: false };
  }

  const scale =
    event.deltaMode === 1
      ? LINE_DELTA_PX
      : event.deltaMode === 2
      ? PAGE_DELTA_PX
      : 1;

  const dx = (event.deltaX || 0) * scale;
  const dy = (event.deltaY || 0) * scale;
  const delta = Math.abs(dy) >= Math.abs(dx) ? dy : dx;

  if (delta === 0) {
    return { action: null, shouldPreventDefault: false };
  }

  const direction = delta > 0 ? 1 : -1;
  const isIdle =
    state.lastEventTime === null ||
    now - state.lastEventTime > GESTURE_RESET_IDLE_MS;
  state.lastEventTime = now;

  if (isIdle || direction !== state.lastDirection) {
    state.accumulator = 0;
    state.lastDirection = direction;
  }

  if (now < state.cooldownUntil) {
    state.accumulator = 0;
    return { action: null, shouldPreventDefault: true };
  }

  const isDiscreteStep = isIdle && Math.abs(delta) >= DISCRETE_STEP_MIN_PX;
  state.accumulator += delta;

  if (!isDiscreteStep && Math.abs(state.accumulator) < CONTINUOUS_THRESHOLD_PX) {
    return { action: null, shouldPreventDefault: true };
  }

  state.accumulator = 0;
  state.cooldownUntil =
    now + (isDiscreteStep ? DISCRETE_COOLDOWN_MS : CONTINUOUS_COOLDOWN_MS);

  return {
    action: direction < 0 ? 'prev' : 'next',
    shouldPreventDefault: true,
  };
}
