import test from 'node:test';
import assert from 'node:assert/strict';
import { TEAM_MEMBERS } from '../src/data/team.js';
import {
  slugify,
  parseImageFilename,
  matchMemberPhotos,
  buildPublicObjectUrl,
  buildSupabaseHeaders,
  getSupabaseStorageConfig,
  fetchTeamPhotos,
} from '../src/lib/teamPhotos.js';

test('TEAM_MEMBERS has no hardcoded image URLs and every member has id & initials', () => {
  const seenIds = new Set();
  for (const member of TEAM_MEMBERS) {
    assert.ok(member.id, 'Member must have an id');
    assert.ok(member.initials, `Member ${member.id} must have initials`);
    assert.equal(member.image, undefined, `Member ${member.id} must not hardcode image`);
    assert.equal(seenIds.has(member.id), false, `Duplicate member id: ${member.id}`);
    seenIds.add(member.id);
  }
});

test('parseImageFilename parses supported image extensions and ignores non-images', () => {
  assert.deepEqual(parseImageFilename('samarth-agrawal.jpg'), {
    stem: 'samarth-agrawal',
    ext: '.jpg',
    priority: 3,
  });
  assert.deepEqual(parseImageFilename('Dr. Vikram Seth.WEBP'), {
    stem: 'dr-vikram-seth',
    ext: '.webp',
    priority: 1,
  });
  assert.equal(parseImageFilename('.emptyFolderPlaceholder'), null);
  assert.equal(parseImageFilename('readme.md'), null);
  assert.equal(parseImageFilename('folder'), null);
});

test('matchMemberPhotos maps bucket objects by member id or slugified name with format priority', () => {
  const objects = [
    { name: 'avatars', id: null },
    { name: '.emptyFolderPlaceholder', id: '0' },
    { name: 'samarth-agrawal.jpg', id: '1', updated_at: '2026-12-01T00:00:00Z' },
    { name: 'samarth-agrawal.webp', id: '2', updated_at: '2026-12-02T00:00:00Z' },
    { name: 'Dr. Vikram Seth.png', id: '3', updated_at: '2026-12-03T00:00:00Z' },
    { name: 'Aakash Birla.jpg', id: '4', updated_at: '2026-12-04T00:00:00Z' },
    { name: 'unmatched-person.jpg', id: '5', updated_at: '2026-12-05T00:00:00Z' },
  ];

  const config = {
    url: 'https://demo.supabase.co',
    bucket: 'team-photos',
    prefix: '',
  };

  const photos = matchMemberPhotos(objects, TEAM_MEMBERS, (obj) =>
    buildPublicObjectUrl(config, obj.name, obj.updated_at)
  );

  assert.equal(
    photos['samarth-agrawal'],
    'https://demo.supabase.co/storage/v1/object/public/team-photos/samarth-agrawal.webp?v=2026-12-02T00%3A00%3A00Z'
  );
  assert.equal(
    photos['dr-vikram-seth'],
    'https://demo.supabase.co/storage/v1/object/public/team-photos/Dr.%20Vikram%20Seth.png?v=2026-12-03T00%3A00%3A00Z'
  );
  assert.equal(
    photos['akash-birla'],
    'https://demo.supabase.co/storage/v1/object/public/team-photos/Aakash%20Birla.jpg?v=2026-12-04T00%3A00%3A00Z'
  );
  assert.equal(photos['unmatched-person'], undefined);
  assert.equal(slugify('Prakriti Krishna Pal'), 'prakriti-krishna-pal');
});

test('fetchTeamPhotos returns empty map when Supabase env is not configured', async () => {
  const result = await fetchTeamPhotos({ members: TEAM_MEMBERS, env: {} });
  assert.deepEqual(result, {
    configured: false,
    isPublic: true,
    bucket: 'team-photos',
    photos: {},
    matchedCount: 0,
  });
});

test('fetchTeamPhotos lists public bucket and builds public URLs with prefix', async () => {
  const calls = [];
  const mockFetch = async (url, init) => {
    calls.push({ url, init });
    return new Response(
      JSON.stringify([
        { name: 'yash-yadav.png', id: 'obj-1', updated_at: '2026-12-10T10:00:00Z' },
      ]),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  };

  const result = await fetchTeamPhotos({
    members: TEAM_MEMBERS,
    env: {
      SUPABASE_URL: 'https://proj.supabase.co/',
      SUPABASE_SERVICE_ROLE_KEY: 'test-key',
      SUPABASE_TEAM_BUCKET: 'club-assets',
      SUPABASE_TEAM_PREFIX: '/team/',
      SUPABASE_BUCKET_PUBLIC: 'true',
    },
    fetchImpl: mockFetch,
  });

  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://proj.supabase.co/storage/v1/object/list/club-assets');
  assert.equal(result.configured, true);
  assert.equal(result.matchedCount, 1);
  assert.equal(
    result.photos['yash-yadav'],
    'https://proj.supabase.co/storage/v1/object/public/club-assets/team/yash-yadav.png?v=2026-12-10T10%3A00%3A00Z'
  );
});

test('fetchTeamPhotos signs URLs in batch when bucket is private', async () => {
  const calls = [];
  const mockFetch = async (url, init) => {
    calls.push({ url, body: JSON.parse(init.body) });
    if (url.includes('/object/list/')) {
      return new Response(
        JSON.stringify([{ name: 'harshita-gupta.webp', id: 'obj-2' }]),
        { status: 200 }
      );
    }
    if (url.includes('/object/sign/')) {
      return new Response(
        JSON.stringify([
          {
            error: null,
            path: 'members/harshita-gupta.webp',
            signedURL: '/object/sign/team-photos/members/harshita-gupta.webp?token=abc',
          },
        ]),
        { status: 200 }
      );
    }
    throw new Error(`Unexpected fetch URL: ${url}`);
  };

  const result = await fetchTeamPhotos({
    members: TEAM_MEMBERS,
    env: {
      SUPABASE_URL: 'https://proj.supabase.co',
      SUPABASE_SERVICE_ROLE_KEY: 'test-key',
      SUPABASE_TEAM_BUCKET: 'team-photos',
      SUPABASE_TEAM_PREFIX: 'members',
      SUPABASE_BUCKET_PUBLIC: 'false',
    },
    fetchImpl: mockFetch,
  });

  assert.equal(calls.length, 2);
  assert.deepEqual(calls[1].body.paths, ['members/harshita-gupta.webp']);
  assert.equal(result.isPublic, false);
  assert.equal(
    result.photos['harshita-gupta'],
    'https://proj.supabase.co/storage/v1/object/sign/team-photos/members/harshita-gupta.webp?token=abc'
  );
});

test('buildSupabaseHeaders omits Authorization Bearer for sb_secret_ keys and ignores anon keys', () => {
  const secretHeaders = buildSupabaseHeaders('sb_secret_abc123_xyz');
  assert.deepEqual(secretHeaders, { apikey: 'sb_secret_abc123_xyz' });

  const jwtHeaders = buildSupabaseHeaders('header.payload.signature');
  assert.deepEqual(jwtHeaders, {
    apikey: 'header.payload.signature',
    Authorization: 'Bearer header.payload.signature',
  });

  const anonOnly = getSupabaseStorageConfig({
    SUPABASE_URL: 'https://proj.supabase.co',
    SUPABASE_ANON_KEY: 'anon-key',
  });
  assert.equal(anonOnly.configured, false);

  const withSecret = getSupabaseStorageConfig({
    SUPABASE_URL: 'https://proj.supabase.co/rest/v1/',
    SUPABASE_SECRET_KEY: 'sb_secret_abc123_xyz',
  });
  assert.equal(withSecret.configured, true);
  assert.equal(withSecret.url, 'https://proj.supabase.co');
  assert.equal(withSecret.apiKey, 'sb_secret_abc123_xyz');

  const quoted = getSupabaseStorageConfig({
    SUPABASE_URL: '"proj.supabase.co/rest/v1/"',
    SUPABASE_SECRET_KEY: '"sb_secret_abc123_xyz"',
    SUPABASE_TEAM_BUCKET: '"team photos"',
    SUPABASE_BUCKET_PUBLIC: '"true"',
  });
  assert.equal(quoted.url, 'https://proj.supabase.co');
  assert.equal(quoted.apiKey, 'sb_secret_abc123_xyz');
  assert.equal(quoted.bucket, 'team photos');
  assert.equal(quoted.isPublic, true);
});

test('matchMemberPhotos handles spaceless names, role suffixes, and unique unmatched first names', () => {
  const objects = [
    { name: 'Krishsoni.JPG', id: '1' },
    { name: 'Harshita_Gupta_Secretory.jpg', id: '2' },
    { name: 'Vedika_Sabharwal(Jr. Coordinator).jpg', id: '3' },
    { name: 'Vidagdh (Research) .jpeg', id: '4' },
    { name: 'samarth patidar .jpg', id: '5' },
    { name: 'Samarth.png', id: '6' },
  ];

  const config = {
    url: 'https://demo.supabase.co',
    bucket: 'team photos',
    prefix: '',
  };

  const photos = matchMemberPhotos(objects, TEAM_MEMBERS, (obj) =>
    buildPublicObjectUrl(config, obj.name)
  );

  assert.equal(
    photos['krish-soni'],
    'https://demo.supabase.co/storage/v1/object/public/team%20photos/Krishsoni.JPG'
  );
  assert.equal(
    photos['harshita-gupta'],
    'https://demo.supabase.co/storage/v1/object/public/team%20photos/Harshita_Gupta_Secretory.jpg'
  );
  assert.equal(
    photos['vedika-sabharwal'],
    'https://demo.supabase.co/storage/v1/object/public/team%20photos/Vedika_Sabharwal(Jr.%20Coordinator).jpg'
  );
  assert.equal(
    photos['vidagdh-singh-tomar'],
    'https://demo.supabase.co/storage/v1/object/public/team%20photos/Vidagdh%20(Research)%20.jpeg'
  );
  assert.equal(
    photos['samarth-patidar'],
    'https://demo.supabase.co/storage/v1/object/public/team%20photos/samarth%20patidar%20.jpg'
  );
  assert.equal(
    photos['samarth-agrawal'],
    'https://demo.supabase.co/storage/v1/object/public/team%20photos/Samarth.png'
  );
});


