import crypto from 'node:crypto';
import { getStore } from '@netlify/blobs';

export const config = { path: '/api/*' };

const USERS = 'folio-users';
const SESSIONS = 'folio-sessions';
const PAYMENTS = 'folio-payments';
const COOKIE = 'folio_session';
const SESSION_TTL = 60 * 60 * 24 * 30;
const MAX_BODY = 8 * 1024;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const REF_RE = /^REV-[A-F0-9]{8}$/;

/* One price, one payment, no subscription. Change the cents and every surface
   (paywall, /api/billing, health) follows. */
const PRICE_CENTS = 999;
const CURRENCY = 'EUR';
const PRICE_LABEL = '\u20ac9.99';

const REVOLUT = {
  link: (process.env.FOLIO_REVOLUT_LINK || 'https://revolut.me/vinced08').trim(),
  bank: 'Revolut',
  holder: (process.env.FOLIO_REVOLUT_HOLDER || 'Vince d').trim(),
  iban: (process.env.FOLIO_REVOLUT_IBAN || 'NL78REVO4930565251').replace(/\s+/g, '').toUpperCase()
};

/* Accounts listed here are Pro without paying - the site owner, mostly. */
const OWNER_EMAILS = String(process.env.FOLIO_OWNER_EMAILS || '')
  .split(',')
  .map(value => value.trim().toLowerCase())
  .filter(Boolean);

const ADMIN_TOKEN = String(process.env.FOLIO_ADMIN_TOKEN || '').trim();

/* Optional: set RESEND_API_KEY (and a verified FOLIO_MAIL_FROM) to mail the
   buyer the moment Pro is approved. Without the key the flow still works -
   the editor polls /api/auth/me and unlocks itself. */
const RESEND_KEY = String(process.env.RESEND_API_KEY || '').trim();
const MAIL_FROM = String(process.env.FOLIO_MAIL_FROM || 'Folio <onboarding@resend.dev>').trim();
const MAIL_TO = String(process.env.FOLIO_MAIL_TO || '').trim();

const JSON_HEADERS = {
  'content-type': 'application/json; charset=utf-8',
  'cache-control': 'no-store'
};

const json = (body, status = 200, extra = {}) =>
  new Response(JSON.stringify(body), { status, headers: { ...JSON_HEADERS, ...extra } });

const users = () => getStore({ name: USERS, consistency: 'strong' });
const sessions = () => getStore({ name: SESSIONS, consistency: 'strong' });
const payments = () => getStore({ name: PAYMENTS, consistency: 'strong' });

const planOf = user => (user && user.plan === 'pro' ? 'pro' : 'free');

const publicUser = user => ({
  id: user.id,
  name: user.name,
  email: user.email,
  createdAt: user.createdAt,
  plan: planOf(user),
  role: user.role === 'admin' ? 'admin' : 'user'
});

const publicPayment = payment => ({
  reference: payment.reference,
  provider: payment.provider,
  userEmail: payment.email || '',
  userId: payment.userId || 0,
  amountCents: payment.amountCents,
  currency: payment.currency,
  amountLabel: payment.amountLabel,
  status: payment.status,
  payerName: payment.payerName || '',
  note: payment.note || '',
  createdAt: payment.createdAt,
  updatedAt: payment.updatedAt,
  paidAt: payment.paidAt || null
});

const pricePayload = () => ({
  amountCents: PRICE_CENTS,
  currency: CURRENCY,
  label: PRICE_LABEL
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

function nowIso() {
  return new Date().toISOString();
}

async function userPayments(user) {
  const refs = Array.isArray(user.payments) ? user.payments.slice(-20).reverse() : [];
  if (!refs.length) return [];
  const rows = await Promise.all(refs.map(ref => payments().get(ref, { type: 'json' }).catch(() => null)));
  return rows.filter(Boolean).map(publicPayment);
}

async function savePayment(user, payment) {
  await payments().setJSON(payment.reference, payment);
  const refs = Array.isArray(user.payments) ? user.payments.slice() : [];
  if (!refs.includes(payment.reference)) refs.push(payment.reference);
  const next = { ...user, payments: refs.slice(-60) };
  await users().setJSON(user.email, next);
  return next;
}

async function grantPro(user, payment) {
  const next = { ...user, plan: 'pro', planStartedAt: nowIso(), planSource: payment ? 'revolut' : 'owner' };
  await users().setJSON(next.email, next);
  return next;
}

const adminUser = user => ({
  ...publicUser(user),
  payments: Array.isArray(user.payments) ? user.payments.length : 0,
  planSource: user.planSource || ''
});

/* Resend only delivers to arbitrary recipients from a verified domain, so the
   result is reported back to the admin instead of being swallowed. */
async function sendProMail(user, payment) {
  if (!RESEND_KEY) return { sent: false, reason: 'no-key' };
  const amount = (payment && payment.amountLabel) || PRICE_LABEL;
  const reference = (payment && payment.reference) || '';
  const html = `<div style="font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;max-width:520px;margin:0 auto;padding:28px;color:#101828">
  <p style="letter-spacing:.16em;text-transform:uppercase;font-size:12px;color:#8a6d3b;margin:0 0 18px">Folio</p>
  <h1 style="font-size:22px;margin:0 0 12px">Pro is active</h1>
  <p style="margin:0 0 14px;line-height:1.6">Hi ${String(user.name || '').split(/\s+/)[0] || 'there'} — your ${amount} payment${reference ? ` (${reference})` : ''} is confirmed. All ten templates, every accent colour and watermark-free PDFs are unlocked on <b>${user.email}</b>.</p>
  <p style="margin:0 0 14px;line-height:1.6">One payment, lifetime access, nothing to renew.</p>
  <p style="margin:0 0 22px"><a href="https://folio-cv-builder.netlify.app/app.html" style="display:inline-block;background:#c8a15a;color:#0d1b33;padding:12px 22px;border-radius:8px;text-decoration:none;font-weight:600">Open the editor</a></p>
  <p style="margin:0;font-size:13px;color:#667085;line-height:1.6">Keep this mail as your receipt: ${reference ? `reference <b>${reference}</b>, ` : ''}${amount}, paid once. One payment, lifetime access — there is nothing to cancel.</p>
</div>`;
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { authorization: `Bearer ${RESEND_KEY}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        from: MAIL_FROM,
        to: user.email,
        subject: 'Folio Pro is active',
        html
      })
    });
    if (res.ok) return { sent: true };
    let reason = `http-${res.status}`;
    try {
      const body = await res.json();
      if (body && body.message) reason = String(body.message).slice(0, 160);
    } catch (err) { /* keep the status code */ }
    return { sent: false, reason };
  } catch (err) {
    /* A dead mail provider must never block an approval. */
    return { sent: false, reason: 'network' };
  }
}

export default async (req) => {
  const url = new URL(req.url);
  const path = url.pathname.replace(/\/+$/, '') || '/';

  if (!sameOrigin(req)) return json({ error: 'Cross-site request blocked.' }, 403);

  if (path === '/api/health' && req.method === 'GET') {
    return json({
      ok: true,
      service: 'folio',
      free: true,
      accounts: true,
      paid: false,
      proBundle: 'static',
      mail: Boolean(RESEND_KEY)
    });
  }

  if (path === '/api/auth/me' && req.method === 'GET') {
    const found = await currentUser(req);
    if (!found) return json({ error: 'Not signed in.' }, 401);
    let user = found.user;
    if (OWNER_EMAILS.includes(user.email) && planOf(user) !== 'pro') {
      user = await grantPro(user, null);
    }
    return json({ user: publicUser(user) });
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
      createdAt: nowIso(),
      plan: OWNER_EMAILS.includes(email) ? 'pro' : 'free',
      payments: [],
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
    let user = await users().get(email, { type: 'json' });
    if (!user || !sameHash(hashPassword(password, user.salt), user.hash)) {
      return json({ error: 'Wrong email or password.', field: 'password' }, 401);
    }
    if (OWNER_EMAILS.includes(email) && planOf(user) !== 'pro') {
      user = await grantPro(user, null);
    }
    const token = await createSession(email);
    return json({ user: publicUser(user) }, 200, { 'set-cookie': sessionCookie(token) });
  }

  if (path === '/api/auth/logout' && req.method === 'POST') {
    const token = parseCookies(req.headers.get('cookie'))[COOKIE];
    if (token) await sessions().delete(tokenKey(token)).catch(() => {});
    return json({ ok: true }, 200, { 'set-cookie': clearCookie });
  }

  /* Folio is free: the paid tier is retired, so the checkout reports that
     instead of quoting a price nobody can pay. */
  if (path === '/api/billing' && req.method === 'GET') {
    const found = await currentUser(req);
    if (!found) return json({ error: 'Not signed in.' }, 401);
    return json({
      ok: true,
      free: true,
      user: publicUser(found.user),
      payments: await userPayments(found.user)
    });
  }

  if (path.startsWith('/api/billing/revolut/') && req.method === 'POST') {
    return json({ error: 'Folio is free — there is nothing to buy.' }, 410);
  }

  if (path === '/api/billing/revolut/start' && req.method === 'POST') {
    const found = await currentUser(req);
    if (!found) return json({ error: 'Not signed in.' }, 401);
    if (planOf(found.user) === 'pro') {
      return json({ error: "You're already on Pro.", code: 'already_pro' }, 409);
    }
    const rows = await userPayments(found.user);
    const submitted = rows.find(row => row.status === 'submitted');
    if (submitted) {
      return json({
        error: 'You already submitted a Revolut payment - it is waiting for approval.',
        code: 'awaiting_approval',
        reference: submitted.reference
      }, 409);
    }
    const reference = 'REV-' + crypto.randomBytes(4).toString('hex').toUpperCase();
    const now = nowIso();
    const payment = {
      reference,
      provider: 'revolut',
      amountCents: PRICE_CENTS,
      currency: CURRENCY,
      amountLabel: PRICE_LABEL,
      status: 'pending',
      email: found.user.email,
      userId: found.user.id,
      createdAt: now,
      updatedAt: now
    };
    await savePayment(found.user, payment);
    return json({
      ok: true,
      provider: 'revolut',
      url: REVOLUT.link,
      link: REVOLUT.link,
      bank: REVOLUT.bank,
      holder: REVOLUT.holder,
      iban: REVOLUT.iban,
      reference,
      payment: publicPayment(payment),
      amountLabel: PRICE_LABEL,
      ...pricePayload()
    });
  }

  if (path === '/api/billing/revolut/confirm' && req.method === 'POST') {
    const found = await currentUser(req);
    if (!found) return json({ error: 'Not signed in.' }, 401);
    const parsed = await readJson(req);
    if (parsed.error) return json({ error: parsed.error }, parsed.status);
    const reference = String(parsed.data.reference || '').trim().toUpperCase();
    const payerName = String(parsed.data.payerName || '').trim().slice(0, 80);
    const note = String(parsed.data.note || '').trim().slice(0, 300);
    if (!REF_RE.test(reference)) {
      return json({ error: "That doesn't look like a Revolut reference (expected REV-XXXXXXXX)." }, 400);
    }
    if (planOf(found.user) === 'pro') {
      return json({ error: "You're already on Pro.", code: 'already_pro' }, 409);
    }
    const payment = await payments().get(reference, { type: 'json' });
    if (!payment || payment.userId !== found.user.id) {
      return json({ error: 'Payment reference not found for this account. Start a new Revolut payment first.' }, 404);
    }
    if (payment.status === 'paid') return json({ error: 'This payment reference was already used.' }, 409);
    if (payment.status === 'submitted') {
      return json({ error: 'This payment is already submitted and waiting for approval.', code: 'awaiting_approval' }, 409);
    }
    if (payment.status !== 'pending') {
      return json({ error: `This payment is ${payment.status} - start a new Revolut payment.` }, 400);
    }
    const now = nowIso();
    const updated = { ...payment, status: 'submitted', payerName, note, updatedAt: now };
    await payments().setJSON(reference, updated);
    return json({
      ok: true,
      pendingApproval: true,
      awaitingApproval: true,
      payment: publicPayment(updated),
      user: publicUser(found.user),
      message: 'Payment submitted - an admin verifies it and activates Pro.'
    });
  }

  if (path === '/api/billing/revolut/cancel' && req.method === 'POST') {
    const found = await currentUser(req);
    if (!found) return json({ error: 'Not signed in.' }, 401);
    const parsed = await readJson(req);
    if (parsed.error) return json({ error: parsed.error }, parsed.status);
    const reference = String(parsed.data.reference || '').trim().toUpperCase();
    if (!REF_RE.test(reference)) return json({ error: 'Missing Revolut payment reference.' }, 400);
    const payment = await payments().get(reference, { type: 'json' });
    if (!payment || payment.userId !== found.user.id) return json({ error: 'Payment reference not found.' }, 404);
    if (payment.status === 'paid') return json({ error: 'A paid reference cannot be cancelled.' }, 409);
    const updated = { ...payment, status: 'canceled', updatedAt: nowIso() };
    await payments().setJSON(reference, updated);
    return json({ ok: true, payment: publicPayment(updated) });
  }

  /* Admin: manual approval of Revolut transfers. Token goes in the header,
     never the query string, so it stays out of access logs. */
  const adminToken = req.headers.get('x-folio-admin') || '';
  const adminOk = ADMIN_TOKEN && adminToken && crypto.timingSafeEqual(
    Buffer.from(adminToken.padEnd(64).slice(0, 64)),
    Buffer.from(ADMIN_TOKEN.padEnd(64).slice(0, 64))
  );

  if (path === '/api/admin/payments' && req.method === 'GET') {
    if (!adminOk) return json({ error: 'Not authorised.' }, 403);
    const listed = await payments().list({ prefix: 'REV-' });
    const rows = await Promise.all(
      listed.blobs.map(entry => payments().get(entry.key, { type: 'json' }).catch(() => null))
    );
    return json({
      ok: true,
      price: pricePayload(),
      payments: rows
        .filter(Boolean)
        .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
        .slice(0, 200)
        .map(publicPayment)
    });
  }

  if (path === '/api/admin/mail-test' && req.method === 'POST') {
    if (!adminOk) return json({ error: 'Not authorised.' }, 403);
    if (!RESEND_KEY) return json({ ok: false, mail: { sent: false, reason: 'RESEND_API_KEY is not set.' } }, 400);
    const parsed = await readJson(req);
    if (parsed.error) return json({ error: parsed.error }, parsed.status);
    const to = normalizeEmail(parsed.data.to) || MAIL_TO;
    if (!EMAIL_RE.test(to)) {
      return json({ error: 'No test inbox configured. Set FOLIO_MAIL_TO in Netlify, or send a "to" address in the request.' }, 400);
    }
    const mail = await sendProMail({ email: to, name: 'Folio admin' }, { amountLabel: PRICE_LABEL, reference: 'REV-TEST0000' });
    return json({ ok: mail.sent, to, from: MAIL_FROM, mail }, mail.sent ? 200 : 502);
  }

  if (path === '/api/admin/users' && req.method === 'GET') {
    if (!adminOk) return json({ error: 'Not authorised.' }, 403);
    const listed = await users().list({});
    const keys = (listed.blobs || []).map(entry => entry.key).slice(0, 500);
    const rows = await Promise.all(keys.map(key => users().get(key, { type: 'json' }).catch(() => null)));
    return json({
      ok: true,
      users: rows
        .filter(Boolean)
        .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
        .map(adminUser)
    });
  }

  if (path === '/api/admin/user' && req.method === 'POST') {
    if (!adminOk) return json({ error: 'Not authorised.' }, 403);
    const parsed = await readJson(req);
    if (parsed.error) return json({ error: parsed.error }, parsed.status);
    const email = normalizeEmail(parsed.data.email);
    if (!EMAIL_RE.test(email)) return json({ error: 'A valid account email is required.' }, 400);
    const user = await users().get(email, { type: 'json' });
    if (!user) return json({ error: 'No account with that email.' }, 404);

    if (parsed.data.delete === true) {
      const refs = Array.isArray(user.payments) ? user.payments : [];
      await Promise.all(refs.map(ref => payments().delete(ref).catch(() => null)));
      await users().delete(email);
      return json({ ok: true, deleted: email });
    }

    if (parsed.data.plan === 'pro' || parsed.data.plan === 'free') {
      const plan = parsed.data.plan;
      const next = plan === 'pro'
        ? { ...user, plan: 'pro', planStartedAt: nowIso(), planSource: 'admin' }
        : { ...user, plan: 'free', planEndedAt: nowIso() };
      await users().setJSON(email, next);
      return json({ ok: true, user: adminUser(next) });
    }

    if (parsed.data.role === 'admin' || parsed.data.role === 'user') {
      const next = { ...user, role: parsed.data.role };
      await users().setJSON(email, next);
      return json({ ok: true, user: adminUser(next) });
    }

    return json({ error: 'Nothing to change - send plan, role or delete.' }, 400);
  }

  if (path === '/api/admin/approve' && req.method === 'POST') {
    if (!adminOk) return json({ error: 'Not authorised.' }, 403);
    const parsed = await readJson(req);
    if (parsed.error) return json({ error: parsed.error }, parsed.status);
    const reference = String(parsed.data.reference || '').trim().toUpperCase();
    const payment = await payments().get(reference, { type: 'json' });
    if (!payment) return json({ error: 'Unknown payment reference.' }, 404);
    if (payment.status === 'paid') return json({ error: 'Already approved.' }, 409);
    const user = await users().get(payment.email, { type: 'json' });
    if (!user) return json({ error: 'Account for this payment no longer exists.' }, 404);
    const now = nowIso();
    const updated = { ...payment, status: 'paid', paidAt: now, updatedAt: now };
    await payments().setJSON(reference, updated);
    const upgraded = await grantPro(user, updated);
    const mail = await sendProMail(upgraded, updated);
    return json({ ok: true, payment: publicPayment(updated), mail });
  }

  if (path === '/api/admin/reject' && req.method === 'POST') {
    if (!adminOk) return json({ error: 'Not authorised.' }, 403);
    const parsed = await readJson(req);
    if (parsed.error) return json({ error: parsed.error }, parsed.status);
    const reference = String(parsed.data.reference || '').trim().toUpperCase();
    const payment = await payments().get(reference, { type: 'json' });
    if (!payment) return json({ error: 'Unknown payment reference.' }, 404);
    if (payment.status === 'paid') return json({ error: 'A paid reference cannot be rejected.' }, 409);
    const updated = { ...payment, status: 'canceled', updatedAt: nowIso() };
    await payments().setJSON(reference, updated);
    return json({ ok: true, payment: publicPayment(updated) });
  }

  return json({ error: 'Not found.' }, 404);
};
