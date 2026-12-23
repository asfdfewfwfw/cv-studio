import crypto from 'node:crypto';
import { getStore } from '@netlify/blobs';

export const config = { path: '/api/*' };

const USERS = 'folio-users';
const SESSIONS = 'folio-sessions';
const PAYMENTS = 'folio-payments';
const CHECK_ORDERS = 'folio-check-orders';
const COOKIE = 'folio_session';
const SESSION_TTL = 60 * 60 * 24 * 30;
const MAX_BODY = 64 * 1024;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const REF_RE = /^REV-[A-F0-9]{8}$/;

/* Human CV-check packages sold on check.html. Paid by hand through the
   Revolut reference flow below; the builder itself stays free. */
const CHECK_PACKAGES = {
  check:   { id: 'check',   label: 'Check',        amountCents: 1500, amountLabel: '\u20ac15', turnaround: 'Binnen 24 uur' },
  rewrite: { id: 'rewrite', label: 'Herschrijven', amountCents: 2900, amountLabel: '\u20ac29', turnaround: 'Binnen 24 uur' },
  rush:    { id: 'rush',    label: 'Spoed',        amountCents: 3900, amountLabel: '\u20ac39', turnaround: 'Zelfde dag v\u00f3\u00f3r 22:00' }
};
const CHECK_LIMITS = {
  payerName: 80,
  payNote: 300,
  cvText: 12000,
  vacancyText: 4000,
  intakeNote: 1500,
  feedback: 12000,
  rewritten: 20000
};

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
const checkOrders = () => getStore({ name: CHECK_ORDERS, consistency: 'strong' });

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

const checkPackage = value => CHECK_PACKAGES[String(value || '').trim().toLowerCase()] || null;

const packagesPayload = () => Object.values(CHECK_PACKAGES).map(pkg => ({
  id: pkg.id,
  label: pkg.label,
  amountCents: pkg.amountCents,
  amountLabel: pkg.amountLabel,
  currency: 'EUR',
  turnaround: pkg.turnaround
}));

const revolutPayload = () => ({
  link: REVOLUT.link,
  bank: REVOLUT.bank,
  holder: REVOLUT.holder,
  iban: REVOLUT.iban
});

const publicCheckOrder = (order, admin = false) => {
  const out = {
    reference: order.reference,
    packageId: order.packageId,
    packageLabel: order.packageLabel || (CHECK_PACKAGES[order.packageId] || {}).label || order.packageId,
    amountCents: order.amountCents,
    amountLabel: order.amountLabel || (CHECK_PACKAGES[order.packageId] || {}).amountLabel || '',
    currency: order.currency || 'EUR',
    status: order.status,
    payerName: order.payerName || '',
    payNote: order.payNote || '',
    cvText: order.cvText || '',
    vacancyText: order.vacancyText || '',
    intakeNote: order.intakeNote || '',
    feedback: order.feedback || '',
    rewritten: order.rewritten || '',
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
    confirmedAt: order.confirmedAt || null,
    intakeAt: order.intakeAt || null,
    approvedAt: order.approvedAt || null,
    deliveredAt: order.deliveredAt || null
  };
  if (admin){
    out.userId = order.userId || 0;
    out.userEmail = order.email || '';
    out.userName = order.userName || '';
  }
  return out;
};

const cleanText = (value, max) => String(value ?? '').trim().slice(0, max);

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

async function userCheckOrders(user) {
  const refs = Array.isArray(user.checkOrders) ? user.checkOrders.slice(-30).reverse() : [];
  if (!refs.length) return [];
  const rows = await Promise.all(refs.map(ref => checkOrders().get(ref, { type: 'json' }).catch(() => null)));
  return rows.filter(Boolean);
}

async function recordCheckOrderRef(user, reference) {
  const refs = Array.isArray(user.checkOrders) ? user.checkOrders.slice() : [];
  if (!refs.includes(reference)) refs.push(reference);
  const next = { ...user, checkOrders: refs.slice(-60) };
  await users().setJSON(user.email, next);
  return next;
}

async function uniqueCheckReference() {
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const reference = 'REV-' + crypto.randomBytes(4).toString('hex').toUpperCase();
    const existing = await checkOrders().get(reference, { type: 'json' }).catch(() => null);
    if (!existing) return reference;
  }
  throw new Error('Could not allocate a check reference.');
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
      runtime: 'netlify',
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

  /* ---- CV-check orders (manual Revolut flow, on-site intake and result) ---- */

  if (path === '/api/check/packages' && req.method === 'GET') {
    return json({
      ok: true,
      packages: packagesPayload(),
      revolut: revolutPayload(),
      limits: { ...CHECK_LIMITS }
    });
  }

  if (path === '/api/check/orders' && req.method === 'GET') {
    const found = await currentUser(req);
    if (!found) return json({ error: 'Log in om je CV-check te bekijken.' }, 401);
    const rows = await userCheckOrders(found.user);
    return json({
      ok: true,
      packages: packagesPayload(),
      revolut: revolutPayload(),
      orders: rows.map(order => publicCheckOrder(order))
    });
  }

  if (path === '/api/check/start' && req.method === 'POST') {
    const found = await currentUser(req);
    if (!found) return json({ error: 'Log in of maak een gratis account om een CV-check te bestellen.' }, 401);
    const parsed = await readJson(req);
    if (parsed.error) return json({ error: parsed.error }, parsed.status);
    const pkg = checkPackage(parsed.data.package || parsed.data.packageId);
    if (!pkg) return json({ error: 'Kies een geldig pakket: check, rewrite of rush.' }, 400);

    const existing = await userCheckOrders(found.user);
    const active = existing.find(order => ['pending', 'submitted', 'approved'].includes(order.status));
    if (active){
      if (active.status === 'pending'){
        const updated = {
          ...active,
          packageId: pkg.id,
          packageLabel: pkg.label,
          amountCents: pkg.amountCents,
          amountLabel: pkg.amountLabel,
          currency: 'EUR',
          updatedAt: nowIso()
        };
        await checkOrders().setJSON(updated.reference, updated);
        return json({ ok: true, reused: true, order: publicCheckOrder(updated), revolut: revolutPayload() });
      }
      return json({
        error: 'Je hebt al een lopende CV-check. Bekijk de status hieronder of rond die eerst af.',
        code: 'open_order',
        reference: active.reference,
        order: publicCheckOrder(active)
      }, 409);
    }

    const reference = await uniqueCheckReference();
    const now = nowIso();
    const order = {
      reference,
      packageId: pkg.id,
      packageLabel: pkg.label,
      amountCents: pkg.amountCents,
      amountLabel: pkg.amountLabel,
      currency: 'EUR',
      status: 'pending',
      email: found.user.email,
      userId: found.user.id,
      userName: found.user.name || '',
      payerName: '',
      payNote: '',
      cvText: '',
      vacancyText: '',
      intakeNote: '',
      feedback: '',
      rewritten: '',
      createdAt: now,
      updatedAt: now,
      confirmedAt: null,
      intakeAt: null,
      approvedAt: null,
      deliveredAt: null
    };
    await checkOrders().setJSON(reference, order);
    await recordCheckOrderRef(found.user, reference);
    return json({ ok: true, order: publicCheckOrder(order), revolut: revolutPayload() }, 201);
  }

  if (path === '/api/check/confirm' && req.method === 'POST') {
    const found = await currentUser(req);
    if (!found) return json({ error: 'Log in om je betaling te bevestigen.' }, 401);
    const parsed = await readJson(req);
    if (parsed.error) return json({ error: parsed.error }, parsed.status);
    const reference = String(parsed.data.reference || '').trim().toUpperCase();
    if (!REF_RE.test(reference)) {
      return json({ error: 'Dat lijkt geen geldige referentiecode (verwacht REV-XXXXXXXX).' }, 400);
    }
    const order = await checkOrders().get(reference, { type: 'json' });
    if (!order || order.userId !== found.user.id) {
      return json({ error: 'Bestelling niet gevonden voor dit account.' }, 404);
    }
    if (order.status === 'submitted'){
      return json({ ok: true, already: true, order: publicCheckOrder(order), message: 'Je betaling is al gemeld en wacht op controle.' });
    }
    if (order.status !== 'pending'){
      return json({ error: 'Deze bestelling is al afgerond of gesloten. Start een nieuwe bestelling.' }, 409);
    }
    const now = nowIso();
    const updated = {
      ...order,
      status: 'submitted',
      payerName: cleanText(parsed.data.payerName, CHECK_LIMITS.payerName),
      payNote: cleanText(parsed.data.payNote ?? parsed.data.note, CHECK_LIMITS.payNote),
      confirmedAt: now,
      updatedAt: now
    };
    await checkOrders().setJSON(reference, updated);
    return json({
      ok: true,
      order: publicCheckOrder(updated),
      message: 'Betaling gemeld — ik controleer hem en start je CV-check.'
    });
  }

  if (path === '/api/check/submit' && req.method === 'POST') {
    const found = await currentUser(req);
    if (!found) return json({ error: 'Log in om je CV-gegevens in te sturen.' }, 401);
    const parsed = await readJson(req);
    if (parsed.error) return json({ error: parsed.error }, parsed.status);
    const reference = String(parsed.data.reference || '').trim().toUpperCase();
    if (!REF_RE.test(reference)) return json({ error: 'Ongeldige referentiecode.' }, 400);
    const order = await checkOrders().get(reference, { type: 'json' });
    if (!order || order.userId !== found.user.id) return json({ error: 'Bestelling niet gevonden.' }, 404);
    if (order.status !== 'approved'){
      if (order.status === 'pending') return json({ error: 'Bevestig eerst je betaling voordat je je CV instuurt.' }, 409);
      if (order.status === 'submitted') return json({ error: 'Je betaling wordt nog gecontroleerd. Zodra die is goedgekeurd, kun je je CV insturen en verschijnt het formulier hier.' }, 409);
      if (order.status === 'delivered') return json({ error: 'Je resultaat is al geleverd. Start een nieuwe bestelling voor een volgende check.' }, 409);
      return json({ error: 'Deze bestelling is gesloten. Start een nieuwe bestelling.' }, 409);
    }
    const cvText = String(parsed.data.cvText ?? '').trim();
    const vacancyText = String(parsed.data.vacancyText ?? '').trim();
    const intakeNote = String(parsed.data.intakeNote ?? '').trim();
    if (cvText.length < 30) {
      return json({ error: 'Plak je CV-tekst (minimaal 30 tekens), dan kan ik aan de slag.', field: 'cvText' }, 400);
    }
    if (cvText.length > CHECK_LIMITS.cvText) {
      return json({ error: `Je CV-tekst is te lang (max ${CHECK_LIMITS.cvText} tekens).`, field: 'cvText' }, 400);
    }
    if (vacancyText.length > CHECK_LIMITS.vacancyText) {
      return json({ error: `De vacaturetekst is te lang (max ${CHECK_LIMITS.vacancyText} tekens).`, field: 'vacancyText' }, 400);
    }
    if (intakeNote.length > CHECK_LIMITS.intakeNote) {
      return json({ error: `Je notitie is te lang (max ${CHECK_LIMITS.intakeNote} tekens).`, field: 'intakeNote' }, 400);
    }
    const now = nowIso();
    const updated = {
      ...order,
      cvText,
      vacancyText,
      intakeNote,
      intakeAt: now,
      updatedAt: now
    };
    await checkOrders().setJSON(reference, updated);
    return json({
      ok: true,
      order: publicCheckOrder(updated),
      message: 'CV-gegevens ontvangen. Je hoort het zodra de check klaar is.'
    });
  }

  if (path === '/api/check/cancel' && req.method === 'POST') {
    const found = await currentUser(req);
    if (!found) return json({ error: 'Log in om je bestelling te annuleren.' }, 401);
    const parsed = await readJson(req);
    if (parsed.error) return json({ error: parsed.error }, parsed.status);
    const reference = String(parsed.data.reference || '').trim().toUpperCase();
    if (!REF_RE.test(reference)) return json({ error: 'Ongeldige referentiecode.' }, 400);
    const order = await checkOrders().get(reference, { type: 'json' });
    if (!order || order.userId !== found.user.id) return json({ error: 'Bestelling niet gevonden.' }, 404);
    if (order.status !== 'pending') {
      return json({ error: 'Alleen een bestelling waarvoor nog niet is betaald kan worden geannuleerd.' }, 409);
    }
    const updated = { ...order, status: 'canceled', updatedAt: nowIso() };
    await checkOrders().setJSON(reference, updated);
    return json({ ok: true, order: publicCheckOrder(updated), message: 'Bestelling geannuleerd.' });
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
      const checkRefs = Array.isArray(user.checkOrders) ? user.checkOrders : [];
      await Promise.all([
        ...refs.map(ref => payments().delete(ref).catch(() => null)),
        ...checkRefs.map(ref => checkOrders().delete(ref).catch(() => null))
      ]);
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

  /* Admin: manual CV-check orders — approve the Revolut payment, reject it,
     or save the feedback/rewritten CV and deliver it to the customer's account. */
  if (path === '/api/admin/check-orders' && req.method === 'GET') {
    if (!adminOk) return json({ error: 'Not authorised.' }, 403);
    const listed = await checkOrders().list({ prefix: 'REV-' });
    const keys = (listed.blobs || []).map(entry => entry.key).slice(0, 500);
    const rows = await Promise.all(keys.map(key => checkOrders().get(key, { type: 'json' }).catch(() => null)));
    return json({
      ok: true,
      orders: rows
        .filter(Boolean)
        .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
        .slice(0, 200)
        .map(order => publicCheckOrder(order, true))
    });
  }

  if (path === '/api/admin/check-orders/approve' && req.method === 'POST') {
    if (!adminOk) return json({ error: 'Not authorised.' }, 403);
    const parsed = await readJson(req);
    if (parsed.error) return json({ error: parsed.error }, parsed.status);
    const reference = String(parsed.data.reference || '').trim().toUpperCase();
    if (!REF_RE.test(reference)) return json({ error: 'Missing or invalid order reference.' }, 400);
    const order = await checkOrders().get(reference, { type: 'json' });
    if (!order) return json({ error: 'Unknown CV-check order.' }, 404);
    if (order.status === 'approved') return json({ error: 'This order is already approved.' }, 409);
    if (order.status !== 'submitted') {
      return json({ error: `Only submitted orders can be approved (this one is ${order.status}).` }, 409);
    }
    const now = nowIso();
    const updated = { ...order, status: 'approved', approvedAt: now, updatedAt: now };
    await checkOrders().setJSON(reference, updated);
    return json({
      ok: true,
      order: publicCheckOrder(updated, true),
      message: `Order ${reference} approved — the CV-check is in progress.`
    });
  }

  if (path === '/api/admin/check-orders/reject' && req.method === 'POST') {
    if (!adminOk) return json({ error: 'Not authorised.' }, 403);
    const parsed = await readJson(req);
    if (parsed.error) return json({ error: parsed.error }, parsed.status);
    const reference = String(parsed.data.reference || '').trim().toUpperCase();
    if (!REF_RE.test(reference)) return json({ error: 'Missing or invalid order reference.' }, 400);
    const order = await checkOrders().get(reference, { type: 'json' });
    if (!order) return json({ error: 'Unknown CV-check order.' }, 404);
    if (!['pending', 'submitted', 'approved'].includes(order.status)) {
      return json({ error: `Only open orders can be rejected (this one is ${order.status}).` }, 409);
    }
    const updated = { ...order, status: 'rejected', updatedAt: nowIso() };
    await checkOrders().setJSON(reference, updated);
    return json({
      ok: true,
      order: publicCheckOrder(updated, true),
      message: `Order ${reference} rejected.`
    });
  }

  if (path === '/api/admin/check-orders/deliver' && req.method === 'POST') {
    if (!adminOk) return json({ error: 'Not authorised.' }, 403);
    const parsed = await readJson(req);
    if (parsed.error) return json({ error: parsed.error }, parsed.status);
    const reference = String(parsed.data.reference || '').trim().toUpperCase();
    if (!REF_RE.test(reference)) return json({ error: 'Missing or invalid order reference.' }, 400);
    const feedback = String(parsed.data.feedback ?? '').trim();
    const rewritten = String(parsed.data.rewritten ?? '').trim();
    if (!feedback && !rewritten) {
      return json({ error: 'Add feedback or a rewritten CV before delivering.' }, 400);
    }
    if (feedback.length > CHECK_LIMITS.feedback) {
      return json({ error: `Feedback is too long (max ${CHECK_LIMITS.feedback} characters).` }, 400);
    }
    if (rewritten.length > CHECK_LIMITS.rewritten) {
      return json({ error: `Rewritten CV is too long (max ${CHECK_LIMITS.rewritten} characters).` }, 400);
    }
    const order = await checkOrders().get(reference, { type: 'json' });
    if (!order) return json({ error: 'Unknown CV-check order.' }, 404);
    if (!['approved', 'delivered'].includes(order.status)) {
      return json({ error: `Only approved or delivered orders can take a result (this one is ${order.status}). Approve the payment first.` }, 409);
    }
    const now = nowIso();
    const updated = {
      ...order,
      feedback,
      rewritten,
      status: 'delivered',
      approvedAt: order.approvedAt || now,
      deliveredAt: order.deliveredAt || now,
      updatedAt: now
    };
    await checkOrders().setJSON(reference, updated);
    return json({
      ok: true,
      order: publicCheckOrder(updated, true),
      message: `Result saved for ${reference} — delivered to the customer.`
    });
  }

  return json({ error: 'Not found.' }, 404);
};
