import { isPast } from './dateUtils.js';

const EXPLICIT_ADMIN_STATUSES = new Set(['cancelled', 'past', 'closed', 'open']);

/**
 * Validate and normalize an external registration URL provided by the admin panel.
 * Only permits http/https URLs; returns '' for empty or unsafe values.
 */
export function sanitizeEventRegistrationUrl(value) {
  if (value == null) return '';
  const trimmed = String(value).trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return trimmed;
    }
  } catch {
    return '';
  }
  return '';
}

/**
 * Resolve event lifecycle status while respecting explicit admin overrides.
 * Explicit 'cancelled', 'past', 'closed', and 'open' are preserved; 'upcoming'
 * auto-transitions to 'past' once the event date (or endDate) has elapsed.
 */
export function resolveEventStatus(event) {
  const rawStatus = typeof event?.status === 'string' ? event.status.trim().toLowerCase() : '';
  if (EXPLICIT_ADMIN_STATUSES.has(rawStatus)) {
    return rawStatus;
  }
  if (isPast(event?.date, event?.endDate)) {
    return 'past';
  }
  return 'upcoming';
}

/**
 * Compute consistent registration & display state for an event across
 * the Operations Board cards, Event Detail page, and filters.
 */
export function getEventRegistrationState(event) {
  const resolvedStatus = resolveEventStatus(event);
  const regStatus =
    typeof event?.registrationStatus === 'string'
      ? event.registrationStatus.trim().toLowerCase()
      : '';
  const safeRegistrationUrl = sanitizeEventRegistrationUrl(event?.registrationUrl);

  const isCancelled = resolvedStatus === 'cancelled';
  const isConcluded = resolvedStatus === 'past' || isCancelled;
  const isClosed = resolvedStatus === 'closed' || regStatus === 'closed';
  const isWaitlist = !isConcluded && !isClosed && regStatus === 'waitlist';

  const isOpenStatus =
    regStatus === 'open' || (resolvedStatus === 'open' && regStatus !== 'waitlist');
  const isRegistrationOpen =
    !isConcluded && !isClosed && isOpenStatus && Boolean(safeRegistrationUrl);

  let badgeLabel = 'INTAKE PENDING';
  let detailBadgeLabel = 'SCHEDULED // INTAKE PENDING';

  if (isCancelled) {
    badgeLabel = 'CANCELLED';
    detailBadgeLabel = 'OPERATION CANCELLED';
  } else if (isConcluded) {
    badgeLabel = 'CONCLUDED';
    detailBadgeLabel = 'OPERATION CONCLUDED';
  } else if (isRegistrationOpen) {
    badgeLabel = 'REGISTRATION OPEN';
    detailBadgeLabel = 'CLEARANCE OPEN // ACTIVE';
  } else if (isWaitlist) {
    badgeLabel = 'WAITLIST';
    detailBadgeLabel = 'WAITLIST // CAPACITY FULL';
  } else if (isClosed) {
    badgeLabel = 'INTAKE CLOSED';
    detailBadgeLabel = 'REGISTRATION CLOSED';
  }

  return {
    resolvedStatus,
    isCancelled,
    isConcluded,
    isClosed,
    isWaitlist,
    safeRegistrationUrl,
    isRegistrationOpen,
    badgeLabel,
    detailBadgeLabel,
  };
}
