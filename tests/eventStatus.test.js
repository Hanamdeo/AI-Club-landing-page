import test from 'node:test';
import assert from 'node:assert/strict';
import {
  resolveEventStatus,
  getEventRegistrationState,
  sanitizeEventRegistrationUrl,
} from '../src/lib/eventStatus.js';

test('sanitizeEventRegistrationUrl accepts http/https and rejects unsafe or empty values', () => {
  assert.equal(sanitizeEventRegistrationUrl(' https://forms.gle/abc '), 'https://forms.gle/abc');
  assert.equal(sanitizeEventRegistrationUrl('http://example.com/reg'), 'http://example.com/reg');
  assert.equal(sanitizeEventRegistrationUrl('javascript:alert(1)'), '');
  assert.equal(sanitizeEventRegistrationUrl('not-a-url'), '');
  assert.equal(sanitizeEventRegistrationUrl(''), '');
});

test('resolveEventStatus respects explicit admin overrides', () => {
  assert.equal(resolveEventStatus({ status: 'past', date: '2099-01-01' }), 'past');
  assert.equal(resolveEventStatus({ status: 'cancelled', date: '2099-01-01' }), 'cancelled');
  assert.equal(resolveEventStatus({ status: 'closed', date: '2099-01-01' }), 'closed');
  assert.equal(resolveEventStatus({ status: 'open', date: '2020-01-01' }), 'open');
});

test('resolveEventStatus auto-transitions expired upcoming events using endDate', () => {
  assert.equal(resolveEventStatus({ status: 'upcoming', date: '2020-01-01' }), 'past');
  assert.equal(
    resolveEventStatus({ status: 'upcoming', date: '2020-01-01', endDate: '2099-01-01' }),
    'upcoming'
  );
});

test('getEventRegistrationState shows button only when open with valid URL', () => {
  const openEvent = getEventRegistrationState({
    status: 'upcoming',
    date: '2099-05-01',
    registrationStatus: 'open',
    registrationUrl: 'https://forms.gle/hackai',
  });
  assert.equal(openEvent.isRegistrationOpen, true);
  assert.equal(openEvent.safeRegistrationUrl, 'https://forms.gle/hackai');
  assert.equal(openEvent.badgeLabel, 'REGISTRATION OPEN');

  const adminOpenOverride = getEventRegistrationState({
    status: 'open',
    date: '2020-01-01',
    registrationStatus: 'open',
    registrationUrl: 'https://forms.gle/reopened',
  });
  assert.equal(adminOpenOverride.isRegistrationOpen, true);

  const closedReg = getEventRegistrationState({
    status: 'upcoming',
    date: '2099-05-01',
    registrationStatus: 'closed',
    registrationUrl: 'https://forms.gle/hackai',
  });
  assert.equal(closedReg.isRegistrationOpen, false);
  assert.equal(closedReg.badgeLabel, 'INTAKE CLOSED');

  const waitlistReg = getEventRegistrationState({
    status: 'upcoming',
    date: '2099-05-01',
    registrationStatus: 'waitlist',
    registrationUrl: 'https://forms.gle/hackai',
  });
  assert.equal(waitlistReg.isRegistrationOpen, false);
  assert.equal(waitlistReg.badgeLabel, 'WAITLIST');

  const pastOverride = getEventRegistrationState({
    status: 'past',
    date: '2099-05-01',
    registrationStatus: 'open',
    registrationUrl: 'https://forms.gle/hackai',
  });
  assert.equal(pastOverride.isRegistrationOpen, false);
  assert.equal(pastOverride.isConcluded, true);
  assert.equal(pastOverride.badgeLabel, 'CONCLUDED');

  const missingUrl = getEventRegistrationState({
    status: 'upcoming',
    date: '2099-05-01',
    registrationStatus: 'open',
    registrationUrl: '',
  });
  assert.equal(missingUrl.isRegistrationOpen, false);
});
