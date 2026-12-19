import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { EVENTS } from '@/data/events';
import { PROJECTS } from '@/data/projects';
import { TEAM_MEMBERS } from '@/data/team';
import { DISCUSSIONS } from '@/data/discussions';
import { RESEARCH_TRACKS, COMPUTE_SPECS } from '@/data/research';
import { AI_NEWS } from '@/data/aiNews';
import { ANNOUNCEMENTS } from '@/data/announcements';
import { BLOG_POSTS } from '@/data/blog';
import { CLUB_INFO } from '@/data/clubInfo';
import { GALLERY_ITEMS } from '@/data/gallery';

export const dynamic = 'force-dynamic';

const COOKIE_NAME = 'aiclub_admin';
const COOKIE_MAX_AGE = 60 * 60 * 12;
const AUTH_FILE = path.join(process.cwd(), '.local-admin.json');
const CONTENT_FILE = path.join(process.cwd(), '.local-content.json');
const isLocalDev = process.env.NODE_ENV === 'development';

const COLLECTIONS = {
  events: { label: 'Events', file: 'events.js', variable: 'EVENTS', value: EVENTS },
  projects: { label: 'Projects', file: 'projects.js', variable: 'PROJECTS', value: PROJECTS },
  team: { label: 'Team', file: 'team.js', variable: 'TEAM_MEMBERS', value: TEAM_MEMBERS },
  discussions: { label: 'Discussions', file: 'discussions.js', variable: 'DISCUSSIONS', value: DISCUSSIONS },
  research: { label: 'Research tracks', file: 'research.js', variable: 'RESEARCH_TRACKS', value: RESEARCH_TRACKS },
  compute: { label: 'Compute specs', file: 'research.js', variable: 'COMPUTE_SPECS', value: COMPUTE_SPECS },
  news: { label: 'AI radar', file: 'aiNews.js', variable: 'AI_NEWS', value: AI_NEWS },
  announcements: { label: 'Announcements', file: 'announcements.js', variable: 'ANNOUNCEMENTS', value: ANNOUNCEMENTS },
  blog: { label: 'Blog posts', file: 'blog.js', variable: 'BLOG_POSTS', value: BLOG_POSTS },
  about: { label: 'About & club info', file: 'clubInfo.js', variable: 'CLUB_INFO', value: CLUB_INFO },
  gallery: { label: 'Event gallery', file: 'gallery.js', variable: 'GALLERY_ITEMS', value: GALLERY_ITEMS },
};

async function readJson(file) {
  try {
    return JSON.parse(await readFile(file, 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}

async function writeJsonAtomically(file, value) {
  const temporary = `${file}.${randomBytes(6).toString('hex')}.tmp`;
  await writeFile(temporary, `${JSON.stringify(value, null, 2)}\n`, { encoding: 'utf8', flag: 'wx' });
  await rename(temporary, file);
}

function sign(payload, secret) {
  return createHmac('sha256', secret).update(payload).digest('hex');
}

function createSession(secret) {
  const payload = `${Date.now() + COOKIE_MAX_AGE * 1000}.${randomBytes(24).toString('hex')}`;
  return `${payload}.${sign(payload, secret)}`;
}

function sessionIsValid(token, secret) {
  if (!token || !secret) return false;
  const split = token.lastIndexOf('.');
  if (split < 0) return false;
  const payload = token.slice(0, split);
  const supplied = Buffer.from(token.slice(split + 1), 'hex');
  const expected = Buffer.from(sign(payload, secret), 'hex');
  const expires = Number(payload.slice(0, payload.indexOf('.')));
  return supplied.length === expected.length && timingSafeEqual(supplied, expected) && Number.isFinite(expires) && expires > Date.now();
}

async function authenticated() {
  const auth = await readJson(AUTH_FILE);
  const token = cookies().get(COOKIE_NAME)?.value;
  return { auth, ok: Boolean(auth && sessionIsValid(token, auth.sessionSecret)) };
}

function setSession(response, auth) {
  response.cookies.set(COOKIE_NAME, createSession(auth.sessionSecret), {
    httpOnly: true,
    sameSite: 'strict',
    secure: false,
    path: '/',
    maxAge: COOKIE_MAX_AGE,
  });
  return response;
}

function clearSession(response) {
  response.cookies.set(COOKIE_NAME, '', { httpOnly: true, sameSite: 'strict', path: '/', maxAge: 0 });
  return response;
}

function findValueEnd(source, start) {
  const opening = source[start];
  const closingFor = { '[': ']', '{': '}', '(': ')' };
  const stack = [closingFor[opening]];
  let quote = null;
  let escaped = false;
  let lineComment = false;
  let blockComment = false;

  for (let index = start + 1; index < source.length; index += 1) {
    const char = source[index];
    const next = source[index + 1];
    if (lineComment) {
      if (char === '\n') lineComment = false;
      continue;
    }
    if (blockComment) {
      if (char === '*' && next === '/') { blockComment = false; index += 1; }
      continue;
    }
    if (quote) {
      if (escaped) { escaped = false; continue; }
      if (char === '\\') { escaped = true; continue; }
      if (char === quote) quote = null;
      continue;
    }
    if (char === '/' && next === '/') { lineComment = true; index += 1; continue; }
    if (char === '/' && next === '*') { blockComment = true; index += 1; continue; }
    if (char === '"' || char === "'" || char === '`') { quote = char; continue; }
    if (closingFor[char]) stack.push(closingFor[char]);
    else if (char === stack[stack.length - 1]) {
      stack.pop();
      if (stack.length === 0) {
        let end = index + 1;
        while (/\s/.test(source[end] || '')) end += 1;
        if (source[end] === ';') end += 1;
        return end;
      }
    }
  }
  throw new Error('Could not locate the end of the content export.');
}

async function saveSourceCollection(key, value) {
  const entry = COLLECTIONS[key];
  if (!entry) throw new Error('Unknown content section.');
  const file = path.join(process.cwd(), 'src', 'data', entry.file);
  const source = await readFile(file, 'utf8');
  const declaration = new RegExp(`export\\s+const\\s+${entry.variable}\\s*=\\s*`);
  const match = declaration.exec(source);
  if (!match) throw new Error(`Could not find ${entry.variable} in its content file.`);
  let start = match.index + match[0].length;
  while (/\s/.test(source[start] || '')) start += 1;
  const end = findValueEnd(source, start);
  const updated = `${source.slice(0, start)}${JSON.stringify(value, null, 2)}${source.slice(end)}`;
  const temporary = `${file}.${randomBytes(6).toString('hex')}.tmp`;
  await writeFile(temporary, updated, { encoding: 'utf8', flag: 'wx' });
  await rename(temporary, file);
}

export async function GET() {
  if (!isLocalDev) return NextResponse.json({ error: 'The admin is enabled on the local development server only.' }, { status: 404 });
  const { auth, ok } = await authenticated();
  if (!auth) return NextResponse.json({ configured: false, authenticated: false });
  if (!ok) return NextResponse.json({ configured: true, authenticated: false });
  const saved = await readJson(CONTENT_FILE);
  const collections = Object.fromEntries(Object.entries(COLLECTIONS).map(([key, entry]) => [key, saved?.[key] ?? entry.value]));
  return NextResponse.json({ configured: true, authenticated: true, collections, names: Object.fromEntries(Object.entries(COLLECTIONS).map(([key, entry]) => [key, entry.label])) });
}

export async function POST(request) {
  if (!isLocalDev) return NextResponse.json({ error: 'The admin is enabled on the local development server only.' }, { status: 404 });
  const body = await request.json().catch(() => ({}));

  if (body.action === 'setup') {
    if (await readJson(AUTH_FILE)) return NextResponse.json({ error: 'Admin password is already set.' }, { status: 409 });
    if (typeof body.password !== 'string' || body.password.length < 12 || body.password.length > 200) {
      return NextResponse.json({ error: 'Choose a password with at least 12 characters.' }, { status: 400 });
    }
    const salt = randomBytes(16).toString('hex');
    const auth = {
      salt,
      passwordHash: scryptSync(body.password, salt, 64).toString('hex'),
      sessionSecret: randomBytes(32).toString('hex'),
    };
    await writeJsonAtomically(AUTH_FILE, auth);
    return setSession(NextResponse.json({ ok: true }), auth);
  }

  if (body.action === 'login') {
    const auth = await readJson(AUTH_FILE);
    if (!auth) return NextResponse.json({ error: 'Set up the admin password first.' }, { status: 409 });
    const attempted = scryptSync(String(body.password || ''), auth.salt, 64);
    const expected = Buffer.from(auth.passwordHash, 'hex');
    if (attempted.length !== expected.length || !timingSafeEqual(attempted, expected)) {
      return NextResponse.json({ error: 'That password did not match.' }, { status: 401 });
    }
    return setSession(NextResponse.json({ ok: true }), auth);
  }

  if (body.action === 'logout') return clearSession(NextResponse.json({ ok: true }));
  return NextResponse.json({ error: 'Unknown admin action.' }, { status: 400 });
}

export async function PUT(request) {
  if (!isLocalDev) return NextResponse.json({ error: 'The admin is enabled on the local development server only.' }, { status: 404 });
  const { ok } = await authenticated();
  if (!ok) return NextResponse.json({ error: 'Sign in to save changes.' }, { status: 401 });
  const body = await request.json().catch(() => ({}));
  const entry = COLLECTIONS[body.collection];
  if (!entry) return NextResponse.json({ error: 'Unknown content section.' }, { status: 400 });
  const value = body.value;
  if (entry.variable !== 'CLUB_INFO' && entry.variable !== 'COMPUTE_SPECS' && !Array.isArray(value)) {
    return NextResponse.json({ error: 'This section must contain a list of records.' }, { status: 400 });
  }
  if (!value || typeof value !== 'object' || JSON.stringify(value).length > 2_000_000) {
    return NextResponse.json({ error: 'Provide valid JSON under 2 MB.' }, { status: 400 });
  }
  if (Array.isArray(value)) {
    const identifiers = value.map((item) => item?.id || item?.slug).filter(Boolean);
    if (new Set(identifiers).size !== identifiers.length) return NextResponse.json({ error: 'Each record needs a unique ID or slug.' }, { status: 400 });
  }
  try {
    await saveSourceCollection(body.collection, value);
    const saved = (await readJson(CONTENT_FILE)) || Object.fromEntries(Object.entries(COLLECTIONS).map(([key, item]) => [key, item.value]));
    saved[body.collection] = value;
    await writeJsonAtomically(CONTENT_FILE, saved);
    return NextResponse.json({ ok: true, value });
  } catch (error) {
    return NextResponse.json({ error: error.message || 'Could not save this section.' }, { status: 500 });
  }
}
