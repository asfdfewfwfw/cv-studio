import crypto from 'node:crypto';
import { getStore } from '@netlify/blobs';

export const config = { path: '/api/*' };

const USERS = 'folio-users';
const SESSIONS = 'folio-sessions';
const COOKIE = 'folio_session';
const SESSION_TTL = 60 * 60 * 24 * 30;
const MAX_BODY = 8 * 1024;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const JSON_HEADERS = {
  'content-type': 'application/json; charset=utf-8',
  'cache-control': 'no-store'
};

const json = (body, status = 200, extra = {}) =>
  new Response(JSON.stringify(body), { status, headers: { ...JSON_HEADERS, ...extra } });

const users = () => getStore({ name: USERS, consistency: 'strong' });
const sessions = () => getStore({ name: SESSIONS, consistency: 'strong' });

const publicUser = user => ({
  id: user.id,
  name: user.name,
  email: user.email,
  createdAt: user.createdAt,
  plan: 'pro',
  role: user.role === 'admin' ? 'admin' : 'user'
});

const normalizeEmail = value => String(value || '').trim().toLowerCase();

function parseCookies(header) {
  const out = {};
  String(header || '').split(';').forEach(part => {
    const idx = part.indexOf('=');
    if (idx < 0) return;
    const key = part.slice(0, idx).trim();
    if (key) out[key] = decodeURIComponent(part.slice(idx + 1).trim());
  });
  return out;
}

function hashPassword(password, salt) {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

function sameHash(a, b) {
  const left = Buffer.from(String(a || ''), 'hex');
  const right = Buffer.from(String(b || ''), 'hex');
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}

const tokenKey = token => crypto.createHash('sha256').update(token).digest('hex');

async function readJson(req) {
  const length = Number(req.headers.get('content-length') || 0);
  if (length > MAX_BODY) return { error: 'Request body is too large.', status: 413 };
  const text = await req.text();
  if (text.length > MAX_BODY) return { error: 'Request body is too large.', status: 413 };
  try {
    const data = JSON.parse(text || '{}');
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('bad');
    return { data };
  } catch (err) {
    return { error: 'Expected a JSON object.', status: 400 };
  }
}

async function createSession(email) {
  const token = crypto.randomBytes(32).toString('base64url');
  const now = Date.now();
  await sessions().setJSON(tokenKey(token), {
    email,
    createdAt: new Date(now).toISOString(),
    expiresAt: now + SESSION_TTL * 1000
  });
  return token;
}

function sessionCookie(token) {
  return `${COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Secure; Max-Age=${SESSION_TTL}`;
}

const clearCookie = `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Secure; Max-Age=0`;

async function currentUser(req) {
  const token = parseCookies(req.headers.get('cookie'))[COOKIE];
  if (!token) return null;
  const session = await sessions().get(tokenKey(token), { type: 'json' });
  if (!session || !session.email || Number(session.expiresAt || 0) < Date.now()) return null;
  const user = await users().get(session.email, { type: 'json' });
  if (!user) return null;
  return { user, session, token };
}

function sameOrigin(req) {
  if (req.method === 'GET') return true;
  const origin = req.headers.get('origin');
  if (!origin) return true;
  try {
    return new URL(origin).host === new URL(req.url).host;
  } catch (err) {
    return false;
  }
}

/* Per-instance throttle: enough to stop a single client hammering the form. */
const attempts = new Map();
function throttled(key, limit, windowMs) {
  const now = Date.now();
  const entry = attempts.get(key);
  if (!entry || entry.reset < now) {
    attempts.set(key, { count: 1, reset: now + windowMs });
    return false;
  }
  entry.count += 1;
  return entry.count > limit;
}

function clientIp(req) {
  return req.headers.get('x-nf-client-connection-ip') ||
    (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() ||
    'unknown';
}

export default async (req) => {
  const url = new URL(req.url);
  const path = url.pathname.replace(/\/+$/, '') || '/';

  if (!sameOrigin(req)) return json({ error: 'Cross-site request blocked.' }, 403);

  if (path === '/api/health' && req.method === 'GET') {
    return json({ ok: true, service: 'folio', free: true, accounts: true });
  }

  if (path === '/api/auth/me' && req.method === 'GET') {
    const found = await currentUser(req);
    if (!found) return json({ error: 'Not signed in.' }, 401);
    return json({ user: publicUser(found.user) });
  }

  if (path === '/api/auth/register' && req.method === 'POST') {
    if (throttled(`register:${clientIp(req)}`, 8, 60 * 60 * 1000)) {
      return json({ error: 'Too many accounts from this connection. Try again later.' }, 429);
    }
    const parsed = await readJson(req);
    if (parsed.error) return json({ error: parsed.error }, parsed.status);
    const body = parsed.data;
    const name = String(body.name || '').trim();
    const email = normalizeEmail(body.email);
    const password = String(body.password || '');
    if (name.length < 2) return json({ error: 'Please enter your name (at least 2 characters).', field: 'name' }, 400);
    if (name.length > 60) return json({ error: 'Name is too long (max 60 characters).', field: 'name' }, 400);
    if (!EMAIL_RE.test(email)) return json({ error: 'That email address does not look right. Check for typos.', field: 'email' }, 400);
    if (email.length > 254) return json({ error: 'That email address is too long.', field: 'email' }, 400);
    if (password.length < 8) return json({ error: 'Your password needs at least 8 characters.', field: 'password' }, 400);
    if (password.length > 200) return json({ error: 'Password is too long.', field: 'password' }, 400);

    const store = users();
    const existing = await store.get(email, { type: 'json' });
    if (existing) return json({ error: 'An account with this email already exists. Log in instead.', field: 'email' }, 409);

    const salt = crypto.randomBytes(16).toString('hex');
    const user = {
      id: crypto.randomUUID(),
      name,
      email,
      salt,
      hash: hashPassword(password, salt),
      createdAt: new Date().toISOString(),
      role: 'user'
    };
    await store.setJSON(email, user);
    const token = await createSession(email);
    return json({ user: publicUser(user) }, 201, { 'set-cookie': sessionCookie(token) });
  }

  if (path === '/api/auth/login' && req.method === 'POST') {
    const parsed = await readJson(req);
    if (parsed.error) return json({ error: parsed.error }, parsed.status);
    const body = parsed.data;
    const email = normalizeEmail(body.email);
    const password = String(body.password || '');
    if (!EMAIL_RE.test(email)) return json({ error: 'Enter the email address you registered with.', field: 'email' }, 400);
    if (!password) return json({ error: 'Enter your password.', field: 'password' }, 400);
    if (throttled(`login:${clientIp(req)}:${email}`, 8, 5 * 60 * 1000)) {
      return json({ error: 'Too many attempts. Wait five minutes and try again.' }, 429);
    }
    const user = await users().get(email, { type: 'json' });
    if (!user || !sameHash(hashPassword(password, user.salt), user.hash)) {
      return json({ error: 'Wrong email or password.', field: 'password' }, 401);
    }
    const token = await createSession(email);
    return json({ user: publicUser(user) }, 200, { 'set-cookie': sessionCookie(token) });
  }

  if (path === '/api/auth/logout' && req.method === 'POST') {
    const token = parseCookies(req.headers.get('cookie'))[COOKIE];
    if (token) await sessions().delete(tokenKey(token)).catch(() => {});
    return json({ ok: true }, 200, { 'set-cookie': clearCookie });
  }

  return json({ error: 'Not found.' }, 404);
};
