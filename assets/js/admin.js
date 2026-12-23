/* ============================================================
   FOLIO — ADMIN PANEL
   Loads /api/admin/overview, approves Revolut payments and
   manages accounts. Every action goes through role-gated APIs.
   ============================================================ */
(() => {
  'use strict';

  const $ = sel => document.querySelector(sel);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const THEME_KEY = 'folio.theme.v1';
  const AUTO_REFRESH_MS = 15000;
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  const els = {
    loading: $('#admLoading'),
    gate: $('#admGate'),
    gateTitle: $('#admGateTitle'),
    gateText: $('#admGateText'),
    loginForm: $('#admLoginForm'),
    retry: $('#admRetry'),
    loginEmail: $('#admEmail'),
    loginPassword: $('#admPassword'),
    loginError: $('#admLoginError'),
    loginBtn: $('#admLoginBtn'),
    app: $('#admApp'),
    who: $('#admWho'),
    logout: $('#admLogout'),
    theme: $('#admTheme'),
    stats: $('#admStats'),
    statUsers: $('#statUsers'),
    statCheckTile: $('#statCheckTile'),
    statCheck: $('#statCheck'),
    statPro: $('#statPro'),
    statFree: $('#statFree'),
    statRevenue: $('#statRevenue'),
    statAwaiting: $('#statAwaiting'),
    paymentsBody: $('#admPaymentsBody'),
    paymentsEmpty: $('#admPaymentsEmpty'),
    checkBody: $('#admCheckBody'),
    checkEmpty: $('#admCheckEmpty'),
    checkResult: $('#admCheckResult'),
    checkResultRef: $('#admCheckResultRef'),
    checkFeedback: $('#admCheckFeedback'),
    checkRewritten: $('#admCheckRewritten'),
    checkResultError: $('#admCheckResultError'),
    checkDeliverBtn: $('#admCheckDeliverBtn'),
    checkCancelBtn: $('#admCheckCancelBtn'),
    usersBody: $('#admUsersBody'),
    usersEmpty: $('#admUsersEmpty'),
    filter: $('#admFilter'),
    refresh: $('#admRefresh'),
    auto: $('#admAuto'),
    updated: $('#admUpdated'),
    toast: $('#admToast'),
    tokenForm: $('#admTokenForm'),
    tokenInput: $('#admToken'),
    tokenError: $('#admTokenError'),
    tokenBtn: $('#admTokenBtn'),
    usersCard: $('#admUsersCard'),
    paymentsCard: $('#admPaymentsCard'),
    mailCard: $('#admMailCard'),
    mailState: $('#admMailState'),
    mailResult: $('#admMailResult'),
    mailTest: $('#admMailTest')
  };

  const TOKEN_KEY = 'folio.admin.token';
  /* 'server' = self-hosted server.py (session + admin role).
     'token'  = static Netlify deploy, where the panel talks to the
                Netlify Function with FOLIO_ADMIN_TOKEN in a header. */
  let mode = 'server';
  let adminToken = '';
  let me = null;
  let overview = null;
  let checkOrders = [];
  let checkResultRef = '';
  let query = '';
  let busy = false;
  let toastTimer = null;
  let autoTimer = null;

  /* ---------- API ---------- */

  async function api(path, options = {}){
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), options.timeoutMs || 15000);
    const opts = {
      method: options.method || 'GET',
      credentials: 'same-origin',
      cache: 'no-store',
      headers: { 'Accept': 'application/json' },
      signal: controller.signal
    };
    if (options.body !== undefined){
      opts.headers['Content-Type'] = 'application/json';
      opts.body = JSON.stringify(options.body);
    }
    if (adminToken) opts.headers['x-folio-admin'] = adminToken;
    try {
      const res = await fetch(path, opts);
      let data = null;
      try { data = await res.json(); } catch (err){ data = null; }
      if (!data || typeof data !== 'object') data = { error: 'Unexpected server response. Try again.' };
      return { ok: res.ok, status: res.status, data };
    } catch (err){
      return { ok: false, status: 0, data: { error: 'Could not reach the Folio server. Check your connection and try again.' } };
    } finally {
      clearTimeout(timer);
    }
  }

  /* ---------- Formatting ---------- */

  function money(cents, currency){
    const amount = (Number(cents) || 0) / 100;
    try {
      return new Intl.NumberFormat('en-IE', { style: 'currency', currency: currency || 'EUR' }).format(amount);
    } catch (err){
      return '€' + amount.toFixed(2);
    }
  }

  function fmtDate(iso){
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  }

  const STATUS_LABEL = {
    pending: 'Pending',
    submitted: 'Awaiting approval',
    paid: 'Paid',
    canceled: 'Canceled'
  };

  const CHECK_STATUS_LABEL = {
    pending: 'Awaiting payment',
    submitted: 'Payment reported',
    approved: 'Approved — intake',
    delivered: 'Delivered',
    rejected: 'Rejected',
    canceled: 'Canceled'
  };

  function checkBadge(status){
    const key = String(status || 'pending').toLowerCase();
    const cls = ['pending', 'submitted', 'approved', 'delivered', 'rejected', 'canceled'].includes(key) ? key : 'pending';
    return `<span class="adm-badge adm-badge-${cls}">${esc(CHECK_STATUS_LABEL[key] || status || 'Unknown')}</span>`;
  }

  function statusBadge(status){
    const key = String(status || 'pending').toLowerCase();
    const cls = ['pending', 'submitted', 'paid', 'canceled'].includes(key) ? key : 'pending';
    return `<span class="adm-badge adm-badge-${cls}">${esc(STATUS_LABEL[key] || status || 'Unknown')}</span>`;
  }

  /* ---------- Toast ---------- */

  function toast(message, isError){
    if (!els.toast) return;
    clearTimeout(toastTimer);
    els.toast.textContent = message || '';
    els.toast.classList.toggle('is-error', !!isError);
    els.toast.hidden = !message;
    if (message){
      toastTimer = setTimeout(() => { els.toast.hidden = true; }, isError ? 5200 : 3600);
    }
  }

  /* ---------- Theme ---------- */

  function applyTheme(theme, persist){
    const next = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', next);
    if (persist){
      try { localStorage.setItem(THEME_KEY, next); } catch (err){ /* storage blocked */ }
    }
  }

  function initTheme(){
    let stored = 'light';
    try {
      const saved = localStorage.getItem(THEME_KEY);
      if (saved === 'dark' || saved === 'light') stored = saved;
    } catch (err){ /* storage blocked — default light */ }
    applyTheme(stored, false);
    if (els.theme){
      els.theme.addEventListener('click', () => {
        const now = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
        applyTheme(now, true);
      });
    }
  }

  /* ---------- Gate & session ---------- */

  function showOnly(which){
    els.loading.hidden = which !== 'loading';
    els.gate.hidden = which !== 'gate';
    els.app.hidden = which !== 'app';
  }

  function showGate(title, text, opts = {}){
    els.gateTitle.textContent = title;
    els.gateText.textContent = text;
    if (mode === 'token'){
      els.loginForm.hidden = true;
      els.tokenForm.hidden = false;
    } else {
      els.loginForm.hidden = opts.login === false;
      els.tokenForm.hidden = true;
    }
    if (els.retry) els.retry.hidden = opts.retry !== true;
    els.loginError.hidden = true;
    els.loginError.textContent = '';
    showOnly('gate');
  }

  function syncHeader(){
    if (mode === 'token'){
      els.who.textContent = adminToken ? 'Admin token' : '';
      els.who.hidden = !adminToken;
      els.logout.hidden = !adminToken;
      return;
    }
    if (me && me.role === 'admin'){
      els.who.textContent = `${me.name} · ${me.email}`;
      els.who.hidden = false;
      els.logout.hidden = false;
    } else if (me){
      els.who.textContent = `${me.name} · ${me.email}`;
      els.who.hidden = false;
      els.logout.hidden = false;
    } else {
      els.who.hidden = true;
      els.who.textContent = '';
      els.logout.hidden = true;
    }
  }

  function readToken(){
    try { return localStorage.getItem(TOKEN_KEY) || ''; } catch (err){ return ''; }
  }

  function writeToken(value){
    try {
      if (value) localStorage.setItem(TOKEN_KEY, value);
      else localStorage.removeItem(TOKEN_KEY);
    } catch (err){ /* storage blocked - the token lives for this page only */ }
  }

  async function boot(){
    showOnly('loading');
    const health = await api('/api/health');
    const functions = health.ok && health.data && health.data.runtime === 'netlify'
      || (health.ok && health.data && health.data.accounts === true && health.data.runtime === undefined && health.data.revolutAutoConfirm === undefined);
    /* Folio is free, so there is no checkout to review and no approval mail
       to send. Hide the dormant paid panel in both runtimes. */
    const freeProduct = health.ok && health.data && health.data.free === true;
    if (freeProduct){
      els.paymentsCard.hidden = true;
      els.mailCard.hidden = true;
      if (els.statPro) els.statPro.closest('.adm-stat').hidden = true;
      if (els.statFree) els.statFree.closest('.adm-stat').hidden = true;
      if (els.statRevenue) els.statRevenue.closest('.adm-stat').hidden = true;
      if (els.statAwaiting) els.statAwaiting.closest('.adm-stat').hidden = true;
      if (els.stats) els.stats.classList.add('adm-stats-free');
      if (els.statCheckTile) els.statCheckTile.hidden = false;
    }
    if (!functions){
      mode = 'server';
      els.tokenForm.hidden = true;
      await checkSession();
      return;
    }
    mode = 'token';
    els.loginForm.hidden = true;
    els.mailState.textContent = (health.data && health.data.mail === true)
      ? 'Provider: configured. Send a test to confirm delivery.'
      : 'Provider: no RESEND_API_KEY set — approvals still work, the buyer just is not mailed.';
    adminToken = readToken();
    if (!adminToken){
      syncHeader();
      showGate('Admin token required', 'This site runs on Netlify Functions. Paste the FOLIO_ADMIN_TOKEN value set in Netlify to review accounts.', { login: false });
      return;
    }
    syncHeader();
    showOnly('app');
    await loadOverview();
  }

  async function checkSession(){
    showOnly('loading');
    const res = await api('/api/auth/me');
    if (!res.ok){
      me = null;
      syncHeader();
      if (res.status === 401){
        showGate('Admin sign in', 'Sign in with an admin account to review payments and manage users.', { login: true });
      } else {
        showGate('Connection problem', res.data.error || 'Could not check your session. Try again in a moment.', { login: false, retry: true });
      }
      return;
    }
    me = res.data.user || null;
    syncHeader();
    if (!me){
      showGate('Admin sign in', 'Sign in with an admin account to review payments and manage users.', { login: true });
      return;
    }
    if (me.role !== 'admin'){
      showGate('Admin access required', `Signed in as ${me.email}. This account is not an admin — sign out and use an admin account.`, { login: false });
      return;
    }
    showOnly('app');
    await loadOverview();
  }

  async function loadOverview(silent){
    if (busy) return false;
    busy = true;
    if (!silent && els.refresh) els.refresh.disabled = true;
    let res;
    if (mode === 'token'){
      const [payRes, userRes, checkRes] = await Promise.all([
        api('/api/admin/payments'),
        api('/api/admin/users'),
        api('/api/admin/check-orders')
      ]);
      res = payRes.ok
        ? { ok: true, status: 200, data: { payments: payRes.data.payments || [], users: userRes.ok ? (userRes.data.users || []) : [] } }
        : payRes;
      checkOrders = checkRes.ok && Array.isArray(checkRes.data.orders) ? checkRes.data.orders : [];
      if (payRes.ok && !userRes.ok) toast('Accounts could not be loaded — payments are current.', true);
    } else {
      const [ovRes, checkRes] = await Promise.all([
        api('/api/admin/overview'),
        api('/api/admin/check-orders')
      ]);
      res = ovRes;
      checkOrders = checkRes.ok && Array.isArray(checkRes.data.orders) ? checkRes.data.orders : [];
    }
    busy = false;
    if (els.refresh) els.refresh.disabled = false;
    if (res.ok && mode === 'token'){
      const rows = Array.isArray(res.data.payments) ? res.data.payments : [];
      const accounts = Array.isArray(res.data.users) ? res.data.users : [];
      overview = {
        payments: rows,
        users: accounts,
        stats: {
          users: accounts.length,
          pro: accounts.filter(u => u.plan === 'pro').length,
          free: accounts.filter(u => u.plan !== 'pro').length,
          revenueCents: rows.filter(r => r.status === 'paid').reduce((sum, r) => sum + (Number(r.amountCents) || 0), 0),
          awaitingPayments: rows.filter(r => r.status === 'submitted').length
        }
      };
      render();
      return true;
    }
    if (!res.ok){
      if (res.status === 401 || res.status === 403){
        if (mode === 'token'){
          adminToken = '';
          writeToken('');
          syncHeader();
          showGate('Admin token rejected', 'That token was not accepted. Paste the FOLIO_ADMIN_TOKEN value from Netlify and try again.', { login: false });
          return false;
        }
        me = null;
        syncHeader();
        showGate(res.status === 403 ? 'Admin access required' : 'Admin sign in', res.data.error || 'Your session ended. Sign in again.', { login: res.status === 401 });
        return false;
      }
      toast(res.data.error || 'Could not load the admin overview.', true);
      if (!overview) showGate('Could not load admin data', res.data.error || 'The server did not return the overview. Refresh to try again.', { login: false, retry: true });
      return false;
    }
    overview = res.data;
    render();
    if (me && overview && Array.isArray(overview.users)){
      const fresh = overview.users.find(u => u.id === me.id);
      if (fresh){
        me = { ...me, name: fresh.name, email: fresh.email, plan: fresh.plan, role: fresh.role };
        syncHeader();
      }
    }
    return true;
  }

  /* ---------- Rendering ---------- */

  function renderStats(){
    const stats = (overview && overview.stats) || {};
    els.statUsers.textContent = String(Number(stats.users) || 0);
    els.statPro.textContent = String(Number(stats.pro) || 0);
    els.statFree.textContent = String(Number(stats.free) || 0);
    els.statRevenue.textContent = money(stats.revenueCents, 'EUR');
    els.statAwaiting.textContent = String(Number(stats.awaitingPayments) || 0);
    els.statAwaiting.parentElement.classList.toggle('adm-stat-warn', (Number(stats.awaitingPayments) || 0) > 0);
  }

  function matchesPayment(p){
    if (!query) return true;
    const hay = [p.reference, p.userName, p.userEmail, p.payerName, p.note, p.status].join(' ').toLowerCase();
    return hay.includes(query);
  }

  function matchesUser(u){
    if (!query) return true;
    const hay = [u.name, u.email, u.plan, u.role].join(' ').toLowerCase();
    return hay.includes(query);
  }

  function paymentRow(p){
    const isPending = p.status === 'pending' || p.status === 'submitted';
    const actions = isPending
      ? `<div class="adm-actions">
          <button type="button" class="btn btn-gold" data-act="approve" data-id="${p.id}" data-ref="${esc(p.reference)}">Approve → Pro</button>
          <button type="button" class="btn btn-danger adm-reject" data-act="reject" data-id="${p.id}" data-ref="${esc(p.reference)}">Reject</button>
        </div>`
      : `<span class="adm-muted">No action needed</span>`;
    const payer = [p.payerName ? `Payer: ${p.payerName}` : '', p.note ? `Note: ${p.note}` : ''].filter(Boolean).join(' · ');
    const created = fmtDate(p.createdAt);
    const paid = fmtDate(p.paidAt);
    return `<tr>
      <td><span class="adm-mono adm-strong">${esc(p.reference)}</span><span class="adm-note">${p.id ? '#' + p.id + ' · ' : ''}${esc(p.provider || 'revolut')}</span></td>
      <td><span class="adm-strong">${esc(p.userName || p.payerName || '—')}</span><span class="adm-note">${esc(p.userEmail || '')}${Number.isInteger(p.userId) && p.userId > 0 ? ' · user #' + p.userId : ''}</span></td>
      <td><span class="adm-strong">${esc(money(p.amountCents, p.currency))}</span></td>
      <td>${statusBadge(p.status)}</td>
      <td>${payer ? `<span class="adm-note" style="margin-top:0;color:var(--ink-2);">${esc(payer)}</span>` : '<span class="adm-muted">—</span>'}</td>
      <td><span class="adm-dates">${created ? `Started ${esc(created)}` : '—'}${paid ? `<br>Paid ${esc(paid)}` : ''}</span></td>
      <td class="adm-right">${actions}</td>
    </tr>`;
  }

  function checkOrderAmount(o){
    if (o.amountLabel) return o.amountLabel;
    return money(o.amountCents, o.currency || 'EUR');
  }

  function checkRow(o){
    const ref = esc(o.reference || '');
    const email = o.userEmail || '';
    const status = o.status || 'pending';
    let actions = '';
    if (status === 'submitted'){
      actions = `<button type="button" class="btn btn-gold" data-cact="approve" data-ref="${ref}">Approve payment</button>
        <button type="button" class="btn btn-danger adm-reject" data-cact="reject" data-ref="${ref}">Reject</button>`;
    } else if (status === 'approved'){
      actions = `<button type="button" class="btn btn-gold" data-cact="result" data-ref="${ref}">${o.intakeAt ? 'Deliver result' : 'Write result'}</button>
        <button type="button" class="btn btn-danger adm-reject" data-cact="reject" data-ref="${ref}">Reject</button>`;
    } else if (status === 'delivered'){
      actions = `<button type="button" class="btn btn-ghost" data-cact="result" data-ref="${ref}">Edit result</button>`;
    } else if (status === 'pending'){
      actions = `<button type="button" class="btn btn-danger adm-reject" data-cact="reject" data-ref="${ref}">Reject</button>`;
    } else {
      actions = `<span class="adm-muted">No action needed</span>`;
    }

    const cvLen = (o.cvText || '').length;
    const cvBlock = cvLen
      ? `<details class="adm-details"><summary>CV (${cvLen} chars)</summary><pre>${esc(o.cvText)}</pre></details>`
      : '<span class="adm-muted">Not submitted yet</span>';
    const vacLen = (o.vacancyText || '').length;
    const noteLen = (o.intakeNote || '').length;
    const extra = [
      vacLen ? `<details class="adm-details"><summary>Vacancy (${vacLen} chars)</summary><pre>${esc(o.vacancyText)}</pre></details>` : '',
      noteLen ? `<span class="adm-subline"><b>Note:</b> ${esc(o.intakeNote)}</span>` : ''
    ].filter(Boolean).join('');

    const payBits = [
      o.payerName ? `Payer: ${o.payerName}` : '',
      o.payNote ? `Note: ${o.payNote}` : ''
    ].filter(Boolean).join(' · ');

    const resultBits = [];
    if ((o.feedback || '').length) resultBits.push(`feedback ${o.feedback.length} chars`);
    if ((o.rewritten || '').length) resultBits.push(`rewritten CV ${o.rewritten.length} chars`);
    const resultLine = status === 'delivered' && resultBits.length ? `<span class="adm-note">Result: ${esc(resultBits.join(' · '))}</span>` : '';

    return `<tr>
      <td><span class="adm-mono adm-strong">${ref}</span><span class="adm-note">${esc(o.packageId || '')}</span></td>
      <td><span class="adm-strong">${esc(o.userName || '—')}</span><span class="adm-note">${esc(email || '')}${Number.isInteger(o.userId) && o.userId > 0 ? ' · user #' + o.userId : ''}</span></td>
      <td><span class="adm-strong">${esc(o.packageLabel || o.packageId || '')}</span><span class="adm-note">${esc(checkOrderAmount(o))}</span></td>
      <td>${checkBadge(status)}</td>
      <td>${payBits ? `<span class="adm-subline">${esc(payBits)}</span>` : '<span class="adm-muted">—</span>'}</td>
      <td>${cvBlock}${extra}</td>
      <td><span class="adm-dates">Started ${esc(fmtDate(o.createdAt) || '—')}${o.confirmedAt ? `<br>Reported ${esc(fmtDate(o.confirmedAt))}` : ''}${o.approvedAt ? `<br>Approved ${esc(fmtDate(o.approvedAt))}` : ''}${o.intakeAt ? `<br>CV in ${esc(fmtDate(o.intakeAt))}` : ''}${o.deliveredAt ? `<br>Delivered ${esc(fmtDate(o.deliveredAt))}` : ''}</span></td>
      <td class="adm-right"><div class="adm-actions">${actions}</div>${resultLine}</td>
    </tr>`;
  }

  function matchesCheck(o){
    if (!query) return true;
    const hay = [o.reference, o.userName, o.userEmail, o.packageId, o.packageLabel, o.status, o.payerName, o.payNote, o.cvText, o.vacancyText, o.intakeNote].join(' ').toLowerCase();
    return hay.includes(query);
  }

  function userRow(u){
    const isSelf = me && u.id === me.id;
    const isPro = u.plan === 'pro';
    const isAdmin = u.role === 'admin';
    const planBtn = `<button type="button" class="btn ${isPro ? 'btn-ghost' : 'btn-gold'}" data-act="plan" data-id="${u.id}" data-plan="${isPro ? 'free' : 'pro'}" data-email="${esc(u.email)}">${isPro ? 'Set Free' : 'Grant Pro'}</button>`;
    const roleBtn = `<button type="button" class="btn btn-ghost" data-act="role" data-id="${u.id}" data-role="${isAdmin ? 'user' : 'admin'}" data-email="${esc(u.email)}"${isSelf ? ' disabled title="You can\'t change your own role"' : ''}>${isAdmin ? 'Revoke admin' : 'Make admin'}</button>`;
    const delBtn = `<button type="button" class="btn btn-danger adm-reject" data-act="delete" data-id="${u.id}" data-email="${esc(u.email)}"${isSelf ? ' disabled title="You can\'t delete your own account"' : ''}>Delete</button>`;
    return `<tr>
      <td class="adm-muted">${u.id}</td>
      <td><span class="adm-strong">${esc(u.name)}</span>${isSelf ? ' <span class="adm-badge">You</span>' : ''}</td>
      <td><span class="adm-mono">${esc(u.email)}</span></td>
      <td>${isPro ? '<span class="adm-badge adm-badge-pro">Pro</span>' : '<span class="adm-badge">Free</span>'}</td>
      <td>${isAdmin ? '<span class="adm-badge adm-badge-admin">Admin</span>' : '<span class="adm-badge">User</span>'}</td>
      <td><span class="adm-dates">${esc(fmtDate(u.createdAt) || '—')}</span></td>
      <td class="adm-right"><div class="adm-actions">${planBtn}${roleBtn}${delBtn}</div></td>
    </tr>`;
  }

  /* Netlify accounts are keyed by email, so token-mode actions carry the
     address instead of the SQLite row id the server build uses. */
  function userRowToken(u){
    const isPro = u.plan === 'pro';
    const isAdmin = u.role === 'admin';
    const planBtn = `<button type="button" class="btn ${isPro ? 'btn-ghost' : 'btn-gold'}" data-act="uplan" data-email="${esc(u.email)}" data-plan="${isPro ? 'free' : 'pro'}">${isPro ? 'Set Free' : 'Grant Pro'}</button>`;
    const delBtn = `<button type="button" class="btn btn-danger adm-reject" data-act="udelete" data-email="${esc(u.email)}">Delete</button>`;
    return `<tr>
      <td class="adm-muted">—</td>
      <td><span class="adm-strong">${esc(u.name || '—')}</span>${u.payments ? `<span class="adm-note">${u.payments} payment${u.payments === 1 ? '' : 's'}</span>` : ''}</td>
      <td><span class="adm-mono">${esc(u.email)}</span></td>
      <td>${isPro ? '<span class="adm-badge adm-badge-pro">Pro</span>' : '<span class="adm-badge">Free</span>'}</td>
      <td>${isAdmin ? '<span class="adm-badge adm-badge-admin">Admin</span>' : '<span class="adm-badge">User</span>'}</td>
      <td><span class="adm-dates">${esc(fmtDate(u.createdAt) || '—')}</span></td>
      <td class="adm-right"><div class="adm-actions">${planBtn}${delBtn}</div></td>
    </tr>`;
  }

  function render(){
    if (!overview) return;
    renderStats();

    renderCheckOrders();

    const payments = Array.isArray(overview.payments) ? overview.payments : [];
    const users = Array.isArray(overview.users) ? overview.users : [];
    const shownPayments = payments.filter(matchesPayment);
    const shownUsers = users.filter(matchesUser);

    els.paymentsBody.innerHTML = shownPayments.map(paymentRow).join('');
    els.paymentsEmpty.hidden = shownPayments.length > 0;
    els.paymentsEmpty.textContent = payments.length ? 'No payments match this filter.' : 'No payments yet.';

    els.usersBody.innerHTML = shownUsers.map(mode === 'token' ? userRowToken : userRow).join('');
    els.usersEmpty.hidden = shownUsers.length > 0;
    els.usersEmpty.textContent = users.length ? 'No accounts match this filter.' : 'No accounts yet.';

    const now = new Date();
    els.updated.textContent = `Updated ${now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}${query ? ` · filter: “${query}”` : ''} · ${payments.length} payment${payments.length === 1 ? '' : 's'}, ${checkOrders.length} CV-check order${checkOrders.length === 1 ? '' : 's'}${mode === 'token' ? '' : `, ${users.length} account${users.length === 1 ? '' : 's'}`}`;
  }

  function renderCheckOrders(){
    if (!els.checkBody) return;
    const shown = checkOrders.filter(matchesCheck);
    if (els.statCheck) els.statCheck.textContent = String(checkOrders.length);
    els.checkBody.innerHTML = shown.map(checkRow).join('');
    els.checkEmpty.hidden = shown.length > 0;
    els.checkEmpty.textContent = checkOrders.length ? 'No CV-check orders match this filter.' : 'No CV-check orders yet.';
    if (checkResultRef && !checkOrders.some(o => o.reference === checkResultRef && (o.status === 'approved' || o.status === 'delivered'))){
      closeCheckResult();
    }
  }

  function openCheckResult(reference){
    const order = checkOrders.find(o => o.reference === reference);
    if (!order) return;
    if (order.status !== 'approved' && order.status !== 'delivered'){
      toast('Approve the payment before writing a result.', true);
      return;
    }
    checkResultRef = reference;
    els.checkResultRef.textContent = reference;
    els.checkFeedback.value = order.feedback || '';
    els.checkRewritten.value = order.rewritten || '';
    els.checkResultError.hidden = true;
    els.checkResultError.textContent = '';
    els.checkResult.hidden = false;
    els.checkResult.scrollIntoView({ behavior: 'smooth', block: 'center' });
    els.checkFeedback.focus();
  }

  function closeCheckResult(){
    checkResultRef = '';
    if (!els.checkResult) return;
    els.checkResult.hidden = true;
    els.checkFeedback.value = '';
    els.checkRewritten.value = '';
    els.checkResultError.hidden = true;
  }

  /* ---------- Actions ---------- */

  async function runAction(btn, request, okFallback){
    if (busy) return;
    busy = true;
    const allButtons = [...els.app.querySelectorAll('button')];
    if (btn) btn.disabled = true;
    const res = await request();
    busy = false;
    if (allButtons.length) allButtons.forEach(b => { if (!b.dataset.keepDisabled) b.disabled = false; });
    if (!res.ok){
      if (res.status === 401 || res.status === 403){
        if (mode === 'token'){
          adminToken = '';
          writeToken('');
          syncHeader();
          showGate('Admin token rejected', 'That token was not accepted. Paste the FOLIO_ADMIN_TOKEN value from Netlify and try again.', { login: false });
          return false;
        }
        me = null;
        syncHeader();
        showGate(res.status === 403 ? 'Admin access required' : 'Admin sign in', res.data.error || 'Your session ended. Sign in again.', { login: res.status === 401 });
        return false;
      }
      toast(res.data.error || 'The action failed. Try again.', true);
      await loadOverview(true);
      return false;
    }
    toast(res.data.message || okFallback || 'Done.');
    await loadOverview(true);
    return true;
  }

  els.app.addEventListener('click', async e => {
    const btn = e.target.closest('[data-act]');
    if (!btn || btn.disabled || busy) return;
    const act = btn.dataset.act;
    const id = Number(btn.dataset.id);
    const ref = btn.dataset.ref || '';

    /* Netlify Functions key payments by reference, not by row id. */
    if (mode === 'token'){
      if (act === 'uplan'){
        const email = btn.dataset.email || '';
        const plan = btn.dataset.plan === 'pro' ? 'pro' : 'free';
        if (!email) return;
        if (plan === 'free' && !confirm(`Set ${email} to Free?\n\nPro templates, accents and clean PDF exports lock immediately on that account.`)) return;
        await runAction(
          btn,
          () => api('/api/admin/user', { method: 'POST', body: { email, plan } }),
          plan === 'pro' ? 'Pro granted.' : 'Set to Free.'
        );
        return;
      }
      if (act === 'udelete'){
        const email = btn.dataset.email || '';
        if (!email) return;
        if (!confirm(`Delete the account ${email}?\n\nThis removes the user, their sessions stop working and their payment records are deleted. This cannot be undone.`)) return;
        await runAction(
          btn,
          () => api('/api/admin/user', { method: 'POST', body: { email, delete: true } }),
          'Account deleted.'
        );
        return;
      }
      if (act === 'approve' || act === 'reject'){
        if (!ref) return;
        const verb = act === 'approve' ? 'Approve' : 'Reject';
        if (!confirm(`${verb} payment ${ref}?\n\n${act === 'approve' ? 'The account moves to Folio Pro immediately.' : 'The request is canceled. The user can start a new Revolut payment.'}`)) return;
        await runAction(
          btn,
          () => api('/api/admin/' + act, { method: 'POST', body: { reference: ref } }),
          act === 'approve' ? 'Payment approved.' : 'Payment rejected.'
        );
      }
      return;
    }

    if (!Number.isInteger(id) || id <= 0) return;

    if (act === 'approve'){
      const ref = btn.dataset.ref || `#${id}`;
      if (!confirm(`Approve payment ${ref}?\n\nThe account moves to Folio Pro immediately.`)) return;
      await runAction(btn, () => api(`/api/admin/payments/${id}/approve`, { method: 'POST', body: {} }), 'Payment approved.');
      return;
    }
    if (act === 'reject'){
      const ref = btn.dataset.ref || `#${id}`;
      if (!confirm(`Reject payment ${ref}?\n\nThe request is canceled. The user can start a new Revolut payment.`)) return;
      await runAction(btn, () => api(`/api/admin/payments/${id}/reject`, { method: 'POST', body: {} }), 'Payment rejected.');
      return;
    }
    if (act === 'plan'){
      const plan = btn.dataset.plan === 'pro' ? 'pro' : 'free';
      const email = btn.dataset.email || `user #${id}`;
      if (plan === 'free' && !confirm(`Set ${email} to Free?\n\nPro templates, accents and clean PDF exports lock immediately on that account.`)) return;
      await runAction(btn, () => api(`/api/admin/users/${id}/plan`, { method: 'POST', body: { plan } }), plan === 'pro' ? 'Pro granted.' : 'Set to Free.');
      return;
    }
    if (act === 'role'){
      const role = btn.dataset.role === 'admin' ? 'admin' : 'user';
      const email = btn.dataset.email || `user #${id}`;
      if (role === 'user' && !confirm(`Remove admin access from ${email}?`)) return;
      await runAction(btn, () => api(`/api/admin/users/${id}/role`, { method: 'POST', body: { role } }), 'Role updated.');
      return;
    }
    if (act === 'delete'){
      const email = btn.dataset.email || `user #${id}`;
      if (!confirm(`Delete the account ${email}?\n\nThis removes the user, their sessions and their payment history. This cannot be undone.`)) return;
      await runAction(btn, () => api(`/api/admin/users/${id}/delete`, { method: 'POST', body: { confirm: true } }), 'Account deleted.');
      return;
    }
  });

  /* CV-check orders: approve the reported Revolut payment or reject the order. */
  els.app.addEventListener('click', async e => {
    const btn = e.target.closest('[data-cact]');
    if (!btn || btn.disabled || busy) return;
    const act = btn.dataset.cact;
    const ref = btn.dataset.ref || '';
    if (!ref) return;
    const order = checkOrders.find(o => o.reference === ref);
    const who = order ? (order.userEmail || order.userName || 'customer') : 'customer';
    const pkg = order ? `${order.packageLabel || order.packageId || ''} ${checkOrderAmount(order)}` : '';

    if (act === 'result'){
      openCheckResult(ref);
      return;
    }
    if (act === 'approve'){
      if (!confirm(`Approve CV-check ${ref} (${pkg}) for ${who}?\n\nThe customer can then submit their CV and you can deliver the result.`)) return;
      await runAction(btn, () => api('/api/admin/check-orders/approve', { method: 'POST', body: { reference: ref } }), 'Payment approved — intake unlocked.');
      return;
    }
    if (act === 'reject'){
      if (!confirm(`Reject CV-check ${ref} (${pkg}) for ${who}?\n\nThe order closes and the customer can start a new one.`)) return;
      if (checkResultRef === ref) closeCheckResult();
      await runAction(btn, () => api('/api/admin/check-orders/reject', { method: 'POST', body: { reference: ref } }), 'CV-check order rejected.');
    }
  });

  if (els.checkDeliverBtn){
    els.checkDeliverBtn.addEventListener('click', async () => {
      if (busy || !checkResultRef) return;
      const reference = checkResultRef;
      const feedback = els.checkFeedback.value.trim();
      const rewritten = els.checkRewritten.value.trim();
      if (!feedback && !rewritten){
        els.checkResultError.textContent = 'Add feedback or a rewritten CV before delivering.';
        els.checkResultError.hidden = false;
        els.checkFeedback.focus();
        return;
      }
      els.checkResultError.hidden = true;
      els.checkResultError.textContent = '';
      const ok = await runAction(
        els.checkDeliverBtn,
        () => api('/api/admin/check-orders/deliver', { method: 'POST', body: { reference, feedback, rewritten } }),
        'Result delivered to the customer.'
      );
      if (ok) closeCheckResult();
    });
  }
  if (els.checkCancelBtn){
    els.checkCancelBtn.addEventListener('click', () => closeCheckResult());
  }

  /* ---------- Login / logout ---------- */

  function setLoginError(message){
    els.loginError.textContent = message || '';
    els.loginError.hidden = !message;
  }

  els.loginForm.addEventListener('submit', async e => {
    e.preventDefault();
    setLoginError('');
    const email = els.loginEmail.value.trim().toLowerCase();
    const password = els.loginPassword.value;
    if (!EMAIL_RE.test(email)){ setLoginError('Enter a valid email address.'); els.loginEmail.focus(); return; }
    if (!password){ setLoginError('Enter your password.'); els.loginPassword.focus(); return; }
    els.loginBtn.disabled = true;
    els.loginBtn.textContent = 'Signing in…';
    const res = await api('/api/auth/login', { method: 'POST', body: { email, password } });
    els.loginBtn.disabled = false;
    els.loginBtn.textContent = 'Sign in';
    if (!res.ok || !res.data.user){
      setLoginError(res.data.error || 'Could not sign in. Check your email and password.');
      els.loginPassword.select();
      return;
    }
    els.loginPassword.value = '';
    await checkSession();
  });

  if (els.retry){
    els.retry.addEventListener('click', () => { boot(); });
  }

  if (els.tokenForm){
    els.tokenForm.addEventListener('submit', async e => {
      e.preventDefault();
      const value = els.tokenInput.value.trim();
      if (!value){
        els.tokenError.textContent = 'Paste the admin token first.';
        els.tokenError.hidden = false;
        els.tokenInput.focus();
        return;
      }
      adminToken = value;
      writeToken(value);
      els.tokenInput.value = '';
      els.tokenError.hidden = true;
      els.tokenBtn.disabled = true;
      els.tokenBtn.textContent = 'Checking?';
      syncHeader();
      showOnly('app');
      const ok = await loadOverview();
      els.tokenBtn.disabled = false;
      els.tokenBtn.textContent = 'Unlock panel';
      if (!ok && mode === 'token'){
        adminToken = '';
        writeToken('');
        syncHeader();
      }
    });
  }

  els.logout.addEventListener('click', async () => {
    if (mode === 'token'){
      adminToken = '';
      writeToken('');
      checkOrders = [];
      closeCheckResult();
      overview = null;
      syncHeader();
      showGate('Admin token required', 'The token was cleared from this browser. Paste it again to review accounts.', { login: false });
      return;
    }
    els.logout.disabled = true;
    await api('/api/auth/logout', { method: 'POST', body: {} });
    els.logout.disabled = false;
    checkOrders = [];
    closeCheckResult();
    me = null;
    overview = null;
    query = '';
    els.filter.value = '';
    syncHeader();
    showGate('Admin sign in', 'You are signed out. Sign in with an admin account to continue.', { login: true });
    els.loginEmail.focus();
  });

  /* ---------- Filter / refresh / auto-refresh ---------- */

  els.filter.addEventListener('input', () => {
    query = els.filter.value.trim().toLowerCase();
    render();
  });

  els.refresh.addEventListener('click', () => {
    loadOverview(false);
  });

  /* The approval mail is optional infrastructure, so the panel offers a
     one-click probe instead of making the admin approve a real payment to
     find out whether Resend is wired. */
  /* The panel is token-gated, but a screenshot is not. Mask the inbox. */
  function maskMail(address){
    const value = String(address || '');
    const at = value.indexOf('@');
    if (at < 1) return value || 'the configured inbox';
    const name = value.slice(0, at);
    const domain = value.slice(at);
    if (name.length <= 2) return name[0] + '***' + domain;
    return name[0] + '***' + name[name.length - 1] + domain;
  }

  els.mailTest.addEventListener('click', async () => {
    if (busy) return;
    busy = true;
    els.mailTest.disabled = true;
    els.mailResult.hidden = false;
    els.mailResult.textContent = 'Sending…';
    const res = await api('/api/admin/mail-test', { method: 'POST', body: {} });
    busy = false;
    els.mailTest.disabled = false;
    if (res.ok && res.data.mail && res.data.mail.sent){
      els.mailResult.textContent = `Sent to ${maskMail(res.data.to)} from ${res.data.from}.`;
      els.mailState.textContent = 'Provider: configured and delivering.';
      toast('Test mail sent.');
      return;
    }
    const reason = (res.data.mail && res.data.mail.reason) || res.data.error || 'The provider refused the message.';
    els.mailResult.textContent = `Not delivered — ${reason}`;
    els.mailState.textContent = 'Provider: configured, delivery blocked.';
    toast('Test mail failed.', true);
  });

  function startAutoRefresh(){
    clearInterval(autoTimer);
    autoTimer = setInterval(() => {
      if (!els.auto.checked || busy || !overview) return;
      if (document.visibilityState !== 'visible') return;
      const active = document.activeElement;
      if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.tagName === 'SELECT')) return;
      loadOverview(true);
    }, AUTO_REFRESH_MS);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && overview && els.auto.checked && !busy) loadOverview(true);
  });

  /* ---------- Boot ---------- */

  initTheme();
  startAutoRefresh();
  boot();
})();
