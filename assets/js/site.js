/* ============================================================
   FOLIO — shared site layer
   Theme (light/dark), animated wordmark, nav + mobile menu,
   server-backed accounts (login/register/account menu), Fenn chatbot,
   scroll reveals, counters, countdowns and social proof.
   CV data stays in this browser; accounts and Pro live on the Folio server.
   ============================================================ */
(() => {
  'use strict';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const html = document.documentElement;

  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const storage = {
    get(key, fallback){
      try {
        const raw = localStorage.getItem(key);
        return raw === null ? fallback : JSON.parse(raw);
      } catch (err){ return fallback; }
    },
    set(key, value){
      try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch (err){ return false; }
    }
  };

  const prefersReduced = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ============================================================
     1. ICON SPRITE + BRAND ART
     ============================================================ */
  const SPRITE = `
  <symbol id="i-arrow-right" viewBox="0 0 24 24"><path d="M5 12h14"/><path d="m13 6 6 6-6 6"/></symbol>
  <symbol id="i-arrow-up-right" viewBox="0 0 24 24"><path d="M7 17 17 7"/><path d="M8 7h9v9"/></symbol>
  <symbol id="i-check" viewBox="0 0 24 24"><path d="m4.5 12.5 5 5 10-11"/></symbol>
  <symbol id="i-check-circle" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.5"/><path d="m8 12.3 2.7 2.7L16 9.5"/></symbol>
  <symbol id="i-x" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></symbol>
  <symbol id="i-menu" viewBox="0 0 24 24"><path d="M4 7h16M4 12h16M4 17h16"/></symbol>
  <symbol id="i-sun" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2.5 12h2M19.5 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></symbol>
  <symbol id="i-moon" viewBox="0 0 24 24"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 7 7 0 1 0 20 14.5Z"/></symbol>
  <symbol id="i-lock" viewBox="0 0 24 24"><rect x="4.5" y="11" width="15" height="10" rx="2"/><path d="M8 11V7.5a4 4 0 0 1 8 0V11"/></symbol>
  <symbol id="i-unlock" viewBox="0 0 24 24"><rect x="4.5" y="11" width="15" height="10" rx="2"/><path d="M8 11V7.5a4 4 0 0 1 7.5-1.5"/></symbol>
  <symbol id="i-crown" viewBox="0 0 24 24"><path d="M3 7l4.5 4L12 4l4.5 7L21 7l-2 12H5L3 7Z"/></symbol>
  <symbol id="i-user" viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 20a8 8 0 0 1 16 0"/></symbol>
  <symbol id="i-logout" viewBox="0 0 24 24"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/></symbol>
  <symbol id="i-chevron-down" viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></symbol>
  <symbol id="i-chevron-right" viewBox="0 0 24 24"><path d="m9 6 6 6-6 6"/></symbol>
  <symbol id="i-sparkles" viewBox="0 0 24 24"><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z"/><path d="M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16Z"/></symbol>
  <symbol id="i-zap" viewBox="0 0 24 24"><path d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z"/></symbol>
  <symbol id="i-shield" viewBox="0 0 24 24"><path d="M12 22s8-3.5 8-10V5l-8-3-8 3v7c0 6.5 8 10 8 10Z"/><path d="m9 11.5 2.2 2.2L15.5 9"/></symbol>
  <symbol id="i-eye" viewBox="0 0 24 24"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="3"/></symbol>
  <symbol id="i-eye-off" viewBox="0 0 24 24"><path d="m3 3 18 18"/><path d="M10.6 6.1A9.8 9.8 0 0 1 12 6c6 0 9.5 6 9.5 6a17 17 0 0 1-2.7 3.6"/><path d="M6.4 6.5C3.9 8.3 2.5 12 2.5 12S6 18 12 18c1.4 0 2.7-.3 3.8-.8"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></symbol>
  <symbol id="i-download" viewBox="0 0 24 24"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/></symbol>
  <symbol id="i-file" viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6"/><path d="M8 13h8M8 17h8M8 9h2"/></symbol>
  <symbol id="i-layers" viewBox="0 0 24 24"><path d="m12 2 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5"/><path d="m3 17 9 5 9-5"/></symbol>
  <symbol id="i-palette" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.5"/><circle cx="8" cy="9.5" r="1.2" fill="currentColor" stroke="none"/><circle cx="12" cy="7" r="1.2" fill="currentColor" stroke="none"/><circle cx="16" cy="9.5" r="1.2" fill="currentColor" stroke="none"/><path d="M12 21.5a2.6 2.6 0 0 1 0-5.2c1.2 0 1.8-.8 1.8-1.8"/></symbol>
  <symbol id="i-clock" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.5"/><path d="M12 6.5V12l3.5 2"/></symbol>
  <symbol id="i-star" viewBox="0 0 24 24"><path d="M12 2.6l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.5l-5.9 3.1 1.2-6.5L2.5 9.5l6.6-.9L12 2.6Z" fill="currentColor" stroke="none"/></symbol>
  <symbol id="i-quote" viewBox="0 0 24 24"><path d="M10 11H5V6h5v5c0 4-2 6-5 7"/><path d="M19 11h-5V6h5v5c0 4-2 6-5 7"/></symbol>
  <symbol id="i-chat" viewBox="0 0 24 24"><path d="M21 12a8.5 8.5 0 0 1-12.5 7.4L3 21l1.6-5.3A8.5 8.5 0 1 1 21 12Z"/></symbol>
  <symbol id="i-send" viewBox="0 0 24 24"><path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4 20-7Z"/></symbol>
  <symbol id="i-mail" viewBox="0 0 24 24"><rect x="2.5" y="4.5" width="19" height="15" rx="2"/><path d="m3 6 9 7 9-7"/></symbol>
  <symbol id="i-key" viewBox="0 0 24 24"><circle cx="7.5" cy="15.5" r="4.5"/><path d="m10.8 12.2 8.7-8.7M16 7l3 3M13.5 9.5l2 2"/></symbol>
  <symbol id="i-refresh" viewBox="0 0 24 24"><path d="M3 12a9 9 0 0 1 15.5-6.2L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-15.5 6.2L3 16"/><path d="M3 21v-5h5"/></symbol>
  <symbol id="i-smartphone" viewBox="0 0 24 24"><rect x="6" y="2.5" width="12" height="19" rx="2.5"/><path d="M11 18.5h2"/></symbol>
  <symbol id="i-globe" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.5"/><path d="M2.5 12h19M12 2.5c2.6 2.7 4 6 4 9.5s-1.4 6.8-4 9.5c-2.6-2.7-4-6-4-9.5s1.4-6.8 4-9.5Z"/></symbol>
  <symbol id="i-trash" viewBox="0 0 24 24"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="m19 6-1 14H6L5 6"/></symbol>
  <symbol id="i-plus" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></symbol>
  <symbol id="i-wand" viewBox="0 0 24 24"><path d="m15 4 5 5L7 22H2v-5L15 4Z"/><path d="m13 6 5 5"/><path d="M8 2v3M2.5 6.5h3M19 15v3M17.5 16.5h3"/></symbol>
  <symbol id="i-target" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="12" r="5.5"/><circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/></symbol>
  <symbol id="i-trending-up" viewBox="0 0 24 24"><path d="m3 17 6-6 4 4 8-8"/><path d="M14 7h7v7"/></symbol>
  <symbol id="i-alert" viewBox="0 0 24 24"><path d="M12 3 2.5 20h19L12 3Z"/><path d="M12 9v5"/><circle cx="12" cy="17" r=".7" fill="currentColor" stroke="none"/></symbol>
  <symbol id="i-briefcase" viewBox="0 0 24 24"><rect x="2.5" y="7" width="19" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M2.5 12.5h19"/></symbol>
  <symbol id="i-graduation" viewBox="0 0 24 24"><path d="m2 9 10-5 10 5-10 5L2 9Z"/><path d="M6 11.5V16c0 1.5 2.7 3 6 3s6-1.5 6-3v-4.5"/><path d="M22 9v6"/></symbol>
  <symbol id="i-heart" viewBox="0 0 24 24"><path d="M12 21s-8-4.7-8-11a4.6 4.6 0 0 1 8-3.1A4.6 4.6 0 0 1 20 10c0 6.3-8 11-8 11Z"/></symbol>
  <symbol id="i-receipt" viewBox="0 0 24 24"><path d="M5 3h14v18l-2.3-1.5L14.4 21 12 19.5 9.6 21l-2.3-1.5L5 21V3Z"/><path d="M9 8h6M9 12h6M9 16h3"/></symbol>
  <symbol id="i-credit-card" viewBox="0 0 24 24"><rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="M2.5 10h19"/><path d="M6.5 15h3"/></symbol>
  <symbol id="i-linkedin" viewBox="0 0 24 24"><rect x="2.5" y="9" width="4" height="12" rx=".6" fill="currentColor" stroke="none"/><circle cx="4.5" cy="4.5" r="2.2" fill="currentColor" stroke="none"/><path d="M10 21V9h4v1.8A5 5 0 0 1 22 15v6h-4v-5.5a2.2 2.2 0 0 0-4 0V21h-4Z" fill="currentColor" stroke="none"/></symbol>
  <symbol id="i-x-social" viewBox="0 0 24 24"><path d="M3 3h4.6l4.9 6.7L18 3h3l-7.1 9 7.6 9H17l-5.3-7L6 21H3l7.4-9.3L3 3Z" fill="currentColor" stroke="none"/></symbol>
  <symbol id="i-instagram" viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.2" cy="6.8" r="1" fill="currentColor" stroke="none"/></symbol>
  <symbol id="i-quote-mark" viewBox="0 0 24 24"><path d="M10 11H5V6h5v5c0 4-2 6-5 7"/><path d="M19 11h-5V6h5v5c0 4-2 6-5 7"/></symbol>
  <symbol id="fx-fox-mark" viewBox="0 0 64 64">
    <rect width="64" height="64" rx="16" fill="#0f1a2e"/>
    <path d="M9 10l15 11 8-4 8 4 15-11-3 23L32 54 12 33 9 10Z" fill="#d9b36c"/>
    <path d="M15 16l9 7-6 10-4-14Z" fill="#0f1a2e"/>
    <path d="M49 16l-9 7 6 10 4-14Z" fill="#0f1a2e"/>
    <path d="M23 32l9-2 9 2-9 14-9-14Z" fill="#f6ead2"/>
    <circle cx="25" cy="33.5" r="2.2" fill="#0f1a2e"/>
    <circle cx="39" cy="33.5" r="2.2" fill="#0f1a2e"/>
    <path d="M32 39l3.2 3.4-3.2 4-3.2-4L32 39Z" fill="#0f1a2e"/>
  </symbol>
  <symbol id="fx-fenn" viewBox="0 0 200 200">
    <defs>
      <linearGradient id="fx-fur" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#ecc47e"/><stop offset="1" stop-color="#bf8843"/>
      </linearGradient>
      <linearGradient id="fx-jacket" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#1a2c4b"/><stop offset="1" stop-color="#0c1526"/>
      </linearGradient>
    </defs>
    <path d="M26 200c0-36 24-56 52-63l22 12 22-12c28 7 52 27 52 63Z" fill="url(#fx-jacket)"/>
    <path d="M78 137l22 24 22-24 12 9-34 30-34-30 12-9Z" fill="#eef1f6"/>
    <path d="M100 161l10 8-10 27-10-27 10-8Z" fill="#d9b36c"/>
    <path d="M38 38l48 28-26 34-22-62Z" fill="url(#fx-fur)"/>
    <path d="M162 38l-48 28 26 34 22-62Z" fill="url(#fx-fur)"/>
    <path d="M50 51l25 15-14 21-11-36Z" fill="#14223c"/>
    <path d="M150 51l-25 15 14 21 11-36Z" fill="#14223c"/>
    <path d="M46 70c15-15 34-24 54-24s39 9 54 24l-18 52-36 36-36-36-18-52Z" fill="url(#fx-fur)"/>
    <path d="M58 103c13-8 27-12 42-12s29 4 42 12l-12 33-30 22-30-22-12-33Z" fill="#f8edd8"/>
    <ellipse cx="76" cy="92" rx="6" ry="7.6" fill="#12203a"/>
    <ellipse cx="124" cy="92" rx="6" ry="7.6" fill="#12203a"/>
    <circle cx="78.2" cy="89.4" r="1.9" fill="#fff"/><circle cx="126.2" cy="89.4" r="1.9" fill="#fff"/>
    <path d="M92 116l8-5 8 5-8 10-8-10Z" fill="#12203a"/>
    <path d="M100 126v7c0 3.2-5 4.4-8.4 1.4M100 133c0 3.2 5 4.4 8.4 1.4" stroke="#12203a" stroke-width="2.4" fill="none" stroke-linecap="round"/>
    <path d="M48 154l10 4-4 12-10-8 4-8ZM152 154l-10 4 4 12 10-8-4-8Z" fill="#f8edd8"/>
  </symbol>`;

  function mountSprite(){
    if (document.getElementById('fx-sprite')) return;
    const box = document.createElement('div');
    box.innerHTML = `<svg id="fx-sprite" xmlns="http://www.w3.org/2000/svg" style="position:absolute;width:0;height:0;overflow:hidden" aria-hidden="true" focusable="false"><defs></defs>${SPRITE}</svg>`;
    document.body.insertBefore(box.firstChild, document.body.firstChild);
  }

  function icon(name, cls = ''){
    return `<svg class="ico${cls ? ' ' + cls : ''}" aria-hidden="true"><use href="#i-${name}"></use></svg>`;
  }

  function foxMark(cls = ''){
    return `<svg class="fox-mark${cls ? ' ' + cls : ''}" aria-hidden="true"><use href="#fx-fox-mark"></use></svg>`;
  }

  function fenn(cls = ''){
    return `<svg class="fenn${cls ? ' ' + cls : ''}" viewBox="0 0 200 200" aria-hidden="true"><use href="#fx-fenn"></use></svg>`;
  }

  function initials(name){
    const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return 'F';
    return parts.slice(0, 2).map(w => w[0]).join('').toUpperCase();
  }

  window.FolioUI = { icon, foxMark, fenn, initials };

  /* ============================================================
     2. THEME (light / dark)
     ============================================================ */
  const THEME_KEY = 'folio.theme.v1';
  const THEME_MEDIA = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

  function readStoredTheme(){
    try {
      const val = localStorage.getItem(THEME_KEY);
      return val === 'dark' || val === 'light' ? val : null;
    } catch (err){ return null; }
  }
  function systemTheme(){
    return THEME_MEDIA && THEME_MEDIA.matches ? 'dark' : 'light';
  }
  function currentTheme(){
    return html.dataset.theme === 'dark' ? 'dark' : 'light';
  }
  function applyTheme(theme, persist){
    const next = theme === 'dark' ? 'dark' : 'light';
    html.dataset.theme = next;
    html.style.colorScheme = next;
    if (persist){
      try { localStorage.setItem(THEME_KEY, next); } catch (err){ /* storage blocked */ }
    }
    const meta = $('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', next === 'dark' ? '#080e1a' : '#f6f3ec');
    $$('[data-theme-toggle]').forEach(btn => {
      btn.setAttribute('aria-pressed', String(next === 'dark'));
      btn.setAttribute('aria-label', next === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
      btn.setAttribute('title', next === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
    });
    window.dispatchEvent(new CustomEvent('folio:themechange', { detail: { theme: next } }));
  }
  function toggleTheme(){
    applyTheme(currentTheme() === 'dark' ? 'light' : 'dark', true);
  }

  /* ============================================================
     3. TOASTS
     ============================================================ */
  function toast(message, type = 'info'){
    let host = $('#fxToasts');
    if (!host){
      host = document.createElement('div');
      host.id = 'fxToasts';
      host.className = 'fx-toasts';
      host.setAttribute('aria-live', 'polite');
      document.body.appendChild(host);
    }
    const el = document.createElement('div');
    el.className = `fx-toast fx-toast-${type}`;
    el.innerHTML = `${icon(type === 'error' ? 'alert' : type === 'success' ? 'check-circle' : 'sparkles')}<span>${esc(message)}</span>`;
    host.appendChild(el);
    requestAnimationFrame(() => el.classList.add('show'));
    setTimeout(() => {
      el.classList.remove('show');
      setTimeout(() => el.remove(), 280);
    }, 4000);
  }

  /* ============================================================
     4. WORDMARK ANIMATION + TITLE NUDGE
     ============================================================ */
  function initWordmark(){
    $$('[data-wordmark]').forEach(el => {
      const text = el.textContent.trim();
      if (!text) return;
      el.setAttribute('aria-label', text);
      el.innerHTML = [...text].map((ch, i) => `<span class="wm-letter" style="--i:${i}" aria-hidden="true">${esc(ch)}</span>`).join('') + '<span class="wm-dot" aria-hidden="true"></span>';
      el.classList.add('wordmark-ready');
    });
  }

  function initTitleNudge(){
    if (!document.body.classList.contains('site')) return;
    const base = document.title;
    const lines = [
      'Folio — Your CV deserves better',
      'Pro is 66% off — launch price ends soon',
      'Get shortlisted with Folio'
    ];
    let hiddenTimer = null;
    let visibleTimer = null;
    let i = 0;
    const startVisible = () => {
      clearInterval(visibleTimer);
      visibleTimer = setInterval(() => {
        if (document.hidden) return;
        document.title = lines[i % lines.length];
        i += 1;
      }, 4500);
    };
    document.addEventListener('visibilitychange', () => {
      if (document.hidden){
        clearInterval(visibleTimer);
        document.title = base;
        clearInterval(hiddenTimer);
        hiddenTimer = setInterval(() => {
          document.title = lines[i % lines.length];
          i += 1;
        }, 1800);
      } else {
        clearInterval(hiddenTimer);
        hiddenTimer = null;
        document.title = base;
        startVisible();
      }
    });
    startVisible();
  }

  /* ============================================================
     5. NAV, SCROLL PROGRESS, MOBILE MENU
     ============================================================ */
  function initNav(){
    const nav = $('.site-nav');
    const progress = $('#scrollProgress');
    const onScroll = () => {
      const y = window.scrollY || 0;
      if (nav) nav.classList.toggle('scrolled', y > 10);
      if (progress){
        const max = document.documentElement.scrollHeight - window.innerHeight;
        progress.style.transform = `scaleX(${max > 0 ? Math.min(1, y / max) : 0})`;
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    const burger = $('[data-nav-toggle]');
    if (!burger) return;
    let panel = $('#fxMobileMenu');
    if (!panel){
      panel = document.createElement('div');
      panel.id = 'fxMobileMenu';
      panel.className = 'fx-mobile';
      panel.hidden = true;
      document.body.appendChild(panel);
    }
    const setOpen = open => {
      panel.hidden = !open;
      burger.setAttribute('aria-expanded', String(open));
      document.body.classList.toggle('fx-menu-open', open);
      if (open){
        requestAnimationFrame(() => panel.classList.add('open'));
        renderMobileContent();
      } else {
        panel.classList.remove('open');
      }
    };
    const renderMobileContent = () => {
      const links = $$('.site-links a').map(a => `<a href="${esc(a.getAttribute('href'))}">${esc(a.textContent.trim())}</a>`).join('');
      const user = currentUser();
      const account = user
        ? `<div class="fx-mobile-user"><span class="fx-avatar">${esc(initials(user.name))}</span><span><b>${esc(user.name)}</b><small>${esc(user.email)}</small></span></div>
           <a class="btn btn-soft btn-lg" href="app.html">Open editor ${icon('arrow-right')}</a>
           <button type="button" class="btn btn-ghost btn-lg" data-auth-logout>${icon('logout')}Log out</button>`
        : `<button type="button" class="btn btn-soft btn-lg" data-auth-open="login">${icon('user')}Log in</button>
           <button type="button" class="btn btn-gold btn-lg" data-auth-open="register">Create free account</button>`;
      panel.innerHTML = `<nav class="fx-mobile-links" aria-label="Mobile menu">${links}</nav>
        <div class="fx-mobile-actions">${account}
          <button type="button" class="fx-mobile-theme" data-theme-toggle>${icon('sun')}<span>Light / dark mode</span>${icon('moon')}</button>
        </div>`;
      attachThemeBindings(panel);
    };
    burger.addEventListener('click', () => {
      const open = panel.hidden;
      setOpen(open);
      if (open) renderMobileContent();
    });
    panel.addEventListener('click', e => {
      if (e.target.closest('a')) setOpen(false);
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && !panel.hidden) setOpen(false);
    });
    window.addEventListener('resize', () => {
      if (window.innerWidth > 860 && !panel.hidden) setOpen(false);
    });
    document.addEventListener('auth:updated', () => { if (!panel.hidden) renderMobileContent(); });
  }

  function attachThemeBindings(root = document){
    $$('[data-theme-toggle]', root).forEach(btn => {
      if (btn.dataset.themeBound) return;
      btn.dataset.themeBound = '1';
      btn.addEventListener('click', toggleTheme);
    });
  }

  /* ============================================================
     6. ACCOUNTS (server-backed)
     ============================================================ */
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  let authUser = null;

  /* Backend-less builds (GitHub Pages, Netlify, plain file server) have no
     accounts: everything is unlocked locally. Probe once and hide auth UI
     instead of letting the register form hit a missing /api and fail. */
  const staticSite = { checked: false, value: false, promise: null };

  function applyStaticMode(){
    html.dataset.mode = 'static';
    $$('[data-auth-slot]').forEach(slot => { slot.innerHTML = ''; });
    $$('[data-auth-open]').forEach(el => {
      const item = el.closest('li');
      (item || el).hidden = true;
    });
  }

  function isStaticSite(){
    return staticSite.value;
  }

  function detectStaticSite(){
    if (staticSite.promise) return staticSite.promise;
    staticSite.checked = true;
    staticSite.promise = (async () => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4000);
      try {
        const res = await fetch('/api/health', {
          cache: 'no-store',
          credentials: 'same-origin',
          headers: { 'Accept': 'application/json' },
          signal: controller.signal
        });
        const type = res.headers.get('content-type') || '';
        staticSite.value = !(res.ok && type.includes('application/json'));
      } catch (err){
        staticSite.value = true;
      } finally {
        clearTimeout(timer);
      }
      if (staticSite.value) applyStaticMode();
      return staticSite.value;
    })();
    return staticSite.promise;
  }

  async function apiRequest(path, options = {}){
    if (isStaticSite()){
      return { ok: false, status: 0, data: { error: 'This build has no server — everything is unlocked locally.' } };
    }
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
    let res;
    try {
      res = await fetch(path, opts);
    } catch (err){
      return { ok: false, status: 0, data: { error: 'Could not reach the Folio server. Check your connection and try again.' } };
    } finally {
      clearTimeout(timer);
    }
    let data = null;
    try { data = await res.json(); } catch (err){ data = null; }
    if (!data || typeof data !== 'object') data = { error: 'Unexpected server response. Try again.' };
    return { ok: res.ok, status: res.status, data };
  }

  function currentUser(){
    return authUser;
  }

  function normalizeUser(raw){
    if (!raw || typeof raw !== 'object' || raw.id == null) return null;
    return {
      id: raw.id,
      name: String(raw.name || ''),
      email: String(raw.email || ''),
      createdAt: String(raw.createdAt || ''),
      plan: raw.plan === 'pro' ? 'pro' : 'free',
      role: raw.role === 'admin' ? 'admin' : 'user'
    };
  }

  function notifyAuth(){
    updateAuthUI();
    document.dispatchEvent(new CustomEvent('auth:updated', { detail: { user: authUser } }));
    window.dispatchEvent(new CustomEvent('folio:authchange', { detail: { user: authUser } }));
  }

  function applyUser(raw, forceNotify){
    const next = normalizeUser(raw);
    const before = JSON.stringify(authUser);
    authUser = next;
    if (forceNotify || JSON.stringify(authUser) !== before) notifyAuth();
    return authUser;
  }

  async function refreshAuth(forceNotify){
    if (await detectStaticSite()){
      applyUser(null, forceNotify === true);
      return null;
    }
    const res = await apiRequest('/api/auth/me');
    if (res.ok && res.data && res.data.user){
      return applyUser(res.data.user, forceNotify === true);
    }
    if (res.status === 401){
      applyUser(null, forceNotify === true);
      return null;
    }
    if (forceNotify === true && authUser) notifyAuth();
    return authUser;
  }

  async function registerUser(payload){
    const name = String(payload && payload.name || '').trim();
    const email = String(payload && payload.email || '').trim().toLowerCase();
    const password = String(payload && payload.password || '');
    if (name.length < 2) return { ok: false, error: 'Please enter your name (at least 2 characters).', field: 'name' };
    if (name.length > 60) return { ok: false, error: 'Name is too long (max 60 characters).', field: 'name' };
    if (!EMAIL_RE.test(email)) return { ok: false, error: 'That email address doesn\u2019t look right. Check for typos.', field: 'email' };
    if (password.length < 8) return { ok: false, error: 'Your password needs at least 8 characters.', field: 'password' };
    if (password.length > 200) return { ok: false, error: 'Password is too long.', field: 'password' };
    const res = await apiRequest('/api/auth/register', { method: 'POST', body: { name, email, password } });
    if (!res.ok || !res.data.user){
      return { ok: false, error: res.data.error || 'Could not create your account. Try again.', field: res.data.field || 'email' };
    }
    applyUser(res.data.user, true);
    return { ok: true, user: authUser };
  }

  async function loginUser(payload){
    const email = String(payload && payload.email || '').trim().toLowerCase();
    const password = String(payload && payload.password || '');
    if (!EMAIL_RE.test(email)) return { ok: false, error: 'Enter the email address you registered with.', field: 'email' };
    if (!password) return { ok: false, error: 'Enter your password.', field: 'password' };
    const res = await apiRequest('/api/auth/login', { method: 'POST', body: { email, password } });
    if (!res.ok || !res.data.user){
      return { ok: false, error: res.data.error || 'Wrong email or password.', field: res.data.field || 'password' };
    }
    applyUser(res.data.user, true);
    return { ok: true, user: authUser };
  }

  async function logoutUser(){
    await apiRequest('/api/auth/logout', { method: 'POST', body: {} });
    applyUser(null, true);
    return true;
  }

  function renderAuthSlots(){
    if (isStaticSite()){
      applyStaticMode();
      return;
    }
    $$('[data-auth-slot]').forEach(slot => {
      const user = currentUser();
      if (!user){
        slot.innerHTML = `<button type="button" class="fx-login-btn" data-auth-open="login">${icon('user')}<span>Log in</span></button>`;
        return;
      }
      const proActive = user.plan === 'pro';
      slot.innerHTML = `<div class="fx-account">
        <button type="button" class="fx-account-btn" data-account-toggle aria-haspopup="true" aria-expanded="false" title="Account menu">
          <span class="fx-avatar" aria-hidden="true">${esc(initials(user.name))}</span>
          <span class="fx-account-name">${esc(user.name.split(/\s+/)[0])}</span>
          ${icon('chevron-down', 'fx-account-chev')}
        </button>
        <div class="fx-account-menu" hidden>
          <div class="fx-account-head">
            <span class="fx-avatar" aria-hidden="true">${esc(initials(user.name))}</span>
            <span><b>${esc(user.name)}</b><small>${esc(user.email)}</small></span>
          </div>
          <span class="fx-account-plan${proActive ? ' is-pro' : ''}">${icon(proActive ? 'crown' : 'user')}${proActive ? 'Folio Pro — active' : 'Free plan'}</span>
          <a href="app.html">${icon('file')}Open editor</a>
          <a href="app.html?upgrade=1">${icon('crown')}${proActive ? 'Manage Pro' : 'Upgrade to Pro'}</a>
          ${user.role === 'admin' ? `<a href="admin.html">${icon('shield')}Admin panel</a>` : ''}
          <a href="pricing.html">${icon('layers')}Plans &amp; pricing</a>
          <button type="button" data-auth-logout>${icon('logout')}Log out</button>
        </div>
      </div>`;
    });
  }
  function updateAuthUI(){
    renderAuthSlots();
    document.dispatchEvent(new CustomEvent('auth:slots'));
  }

  window.FolioAuth = {
    currentUser,
    refresh: () => refreshAuth(false),
    register: registerUser,
    login: loginUser,
    logout: logoutUser,
    open: mode => openAuth(mode),
    close: () => closeAuth(),
    ready: Promise.resolve(null)
  };

  /* ---------- Auth modal ---------- */
  let authModal = null;
  let authMode = 'login';
  let authLastFocus = null;

  function buildAuthModal(){
    authModal = document.createElement('div');
    authModal.className = 'fx-modal';
    authModal.id = 'fxAuthModal';
    authModal.setAttribute('aria-hidden', 'true');
    authModal.innerHTML = `
      <div class="fx-modal-backdrop" data-auth-close></div>
      <div class="fx-auth-card" role="dialog" aria-modal="true" aria-labelledby="fxAuthTitle">
        <button type="button" class="fx-modal-x" data-auth-close aria-label="Close">${icon('x')}</button>
        <aside class="fx-auth-aside">
          <div class="fx-auth-mascot">${fenn('fenn-lg')}</div>
          <h3>Meet Fenn,<br>your unfair advantage.</h3>
          <ul>
            <li>${icon('check')}Sign in on any device — Pro follows your account</li>
            <li>${icon('check')}3 free templates + all 10 with Pro</li>
            <li>${icon('check')}Your CV stays in this browser — never uploaded</li>
          </ul>
          <blockquote>&ldquo;Made my account, rebuilt my CV in 12 minutes, had an interview invite by Friday.&rdquo;<cite>— Noor, product designer</cite></blockquote>
        </aside>
        <section class="fx-auth-main">
          <div class="fx-auth-tabs" role="tablist" aria-label="Account">
            <button type="button" role="tab" data-auth-tab="login">Log in</button>
            <button type="button" role="tab" data-auth-tab="register">Create account</button>
          </div>
          <h2 id="fxAuthTitle">Welcome back</h2>
          <p class="fx-auth-sub" id="fxAuthSub">Log in to manage your Pro plan and unlock all templates.</p>
          <form id="fxAuthForm" novalidate>
            <div class="fx-field" id="fxNameField" hidden>
              <label for="fxAuthName">Full name</label>
              <input id="fxAuthName" name="name" type="text" autocomplete="name" placeholder="Alex Morgan" maxlength="60">
            </div>
            <div class="fx-field">
              <label for="fxAuthEmail">Email address</label>
              <input id="fxAuthEmail" name="email" type="email" autocomplete="email" placeholder="you@example.com" maxlength="254" required>
            </div>
            <div class="fx-field">
              <label for="fxAuthPassword">Password</label>
              <div class="fx-pass-row">
                <input id="fxAuthPassword" name="password" type="password" autocomplete="current-password" placeholder="At least 8 characters" maxlength="200" required>
                <button type="button" class="fx-pass-toggle" id="fxPassToggle" aria-label="Show password" aria-pressed="false">${icon('eye')}</button>
              </div>
              <span class="fx-hint" id="fxPassHint" hidden>Use 8+ characters. Stored as a salted hash on the server.</span>
            </div>
            <p class="fx-form-err" id="fxAuthError" role="alert" hidden></p>
            <button type="submit" class="btn btn-gold btn-lg btn-block" id="fxAuthSubmit">Log in</button>
          </form>
          <div class="fx-auth-or"><span>or</span></div>
          <button type="button" class="btn btn-soft btn-block" data-auth-close>Continue as guest</button>
          <p class="fx-auth-foot" id="fxAuthFoot">New to Folio? <button type="button" class="fx-link" data-auth-switch="register">Create a free account</button></p>
          <p class="fx-auth-privacy">${icon('shield')}Server-backed accounts. Passwords hashed, HttpOnly session cookies, no CV upload, no spam, no tracking.</p>
        </section>
      </div>`;
    document.body.appendChild(authModal);

    authModal.addEventListener('click', e => {
      if (e.target.closest('[data-auth-close]')){ closeAuth(); return; }
      const tab = e.target.closest('[data-auth-tab]');
      if (tab){ setAuthMode(tab.dataset.authTab); return; }
      const sw = e.target.closest('[data-auth-switch]');
      if (sw){ setAuthMode(sw.dataset.authSwitch); return; }
      if (e.target.closest('#fxPassToggle')){
        const input = $('#fxAuthPassword');
        const show = input.type === 'password';
        input.type = show ? 'text' : 'password';
        const btn = $('#fxPassToggle');
        btn.innerHTML = icon(show ? 'eye-off' : 'eye');
        btn.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
        btn.setAttribute('aria-pressed', String(show));
        return;
      }
    });

    $('#fxAuthForm').addEventListener('submit', async e => {
      e.preventDefault();
      const submit = $('#fxAuthSubmit');
      if (submit.dataset.busy === '1') return;
      submit.dataset.busy = '1';
      submit.disabled = true;
      const register = authMode === 'register';
      const idleLabel = register ? 'Create free account' : 'Log in';
      submit.textContent = register ? 'Creating account\u2026' : 'Logging in\u2026';
      hideAuthError();
      const name = $('#fxAuthName').value;
      const email = $('#fxAuthEmail').value;
      const password = $('#fxAuthPassword').value;
      const result = register ? await registerUser({ name, email, password }) : await loginUser({ email, password });
      submit.dataset.busy = '';
      submit.disabled = false;
      submit.textContent = idleLabel;
      if (!result.ok){
        showAuthError(result.error);
        const fieldMap = { name: '#fxAuthName', email: '#fxAuthEmail', password: '#fxAuthPassword' };
        const target = $(fieldMap[result.field] || '#fxAuthEmail');
        if (target) target.focus();
        return;
      }
      const first = (result.user.name || 'there').trim().split(/\s+/)[0];
      closeAuth();
      toast(authMode === 'register' ? `Welcome to Folio, ${first}. Your account is ready.` : `Welcome back, ${first}.`, 'success');
    });

    $('#fxAuthForm').addEventListener('input', () => hideAuthError());

    document.addEventListener('keydown', e => {
      if (!authModal || !authModal.classList.contains('open')) return;
      if (e.key === 'Escape'){ closeAuth(); return; }
      if (e.key === 'Tab') trapFocus(authModal, e);
    });
  }

  function setAuthMode(mode){
    authMode = mode === 'register' ? 'register' : 'login';
    const register = authMode === 'register';
    $$('[data-auth-tab]', authModal).forEach(b => {
      const on = b.dataset.authTab === authMode;
      b.classList.toggle('active', on);
      b.setAttribute('aria-selected', String(on));
    });
    $('#fxNameField').hidden = !register;
    $('#fxAuthName').required = register;
    $('#fxPassHint').hidden = !register;
    $('#fxAuthTitle').textContent = register ? 'Create your account' : 'Welcome back';
    $('#fxAuthSub').textContent = register
      ? 'One account keeps Pro unlocked wherever you sign in.'
      : 'Log in to manage your Pro plan and unlock all templates.';
    $('#fxAuthSubmit').textContent = register ? 'Create free account' : 'Log in';
    $('#fxAuthFoot').innerHTML = register
      ? `Already have an account? <button type="button" class="fx-link" data-auth-switch="login">Log in</button>`
      : `New to Folio? <button type="button" class="fx-link" data-auth-switch="register">Create a free account</button>`;
    $('#fxAuthPassword').setAttribute('autocomplete', register ? 'new-password' : 'current-password');
    $('#fxAuthPassword').value = '';
    $('#fxAuthPassword').type = 'password';
    $('#fxPassToggle').innerHTML = icon('eye');
    hideAuthError();
  }

  function showAuthError(msg){
    const el = $('#fxAuthError');
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
  }
  function hideAuthError(){
    const el = $('#fxAuthError');
    if (el){ el.hidden = true; el.textContent = ''; }
  }

  function openAuth(mode){
    if (isStaticSite()){
      toast('This build has no accounts — Pro is already unlocked.', 'info');
      return;
    }
    if (!authModal) buildAuthModal();
    setAuthMode(mode || 'login');
    authLastFocus = document.activeElement;
    authModal.classList.add('open');
    authModal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('fx-modal-open');
    authModal.removeAttribute('inert');
    setTimeout(() => {
      const target = authMode === 'register' ? $('#fxAuthName') : $('#fxAuthEmail');
      if (target) target.focus();
    }, 60);
  }
  function closeAuth(){
    if (!authModal) return;
    authModal.classList.remove('open');
    authModal.setAttribute('aria-hidden', 'true');
    authModal.setAttribute('inert', '');
    document.body.classList.remove('fx-modal-open');
    if (authLastFocus && typeof authLastFocus.focus === 'function' && authLastFocus.isConnected) authLastFocus.focus();
    authLastFocus = null;
    updateAuthUI();
  }

  function trapFocus(container, e){
    const focusables = $$('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])', container)
      .filter(el => !el.disabled && el.offsetParent !== null && !el.hidden);
    if (!focusables.length) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (e.shiftKey && document.activeElement === first){ e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last){ e.preventDefault(); first.focus(); }
  }

  /* ============================================================
     7. FENN — CHATBOT
     ============================================================ */
  const CHAT_KB = [
    {
      id: 'code',
      keys: ['code', 'coupon', 'voucher', 'promo', 'redeem', 'license', 'key', 'free pro'],
      reply: 'Folio does not use license keys or promo codes. Sign in, open the editor and click Upgrade to Pro, then pay \u20ac9.99 through Revolut with your reference. Once an admin verifies the payment, Pro is switched on for your account.'
    },
    {
      id: 'refund',
      keys: ['refund', 'money back', 'guarantee', 'cancel'],
      reply: 'Pro is a one-time payment, so there is nothing to renew. If something is wrong, email support@folio.cv within 14 days with your payment reference. A pending Revolut payment can be cancelled in the upgrade window before you pay.'
    },
    {
      id: 'payment',
      keys: ['checkout', 'card', 'credit card', 'creditcard', 'stripe', 'ideal', 'revolut', 'iban', 'transfer', 'bank', 'pay with', 'how do i pay', 'how to pay', 'payment', 'pay'],
      reply: 'Pro is one payment of \u20ac9.99. Create a free account or log in, open the editor, click Upgrade to Pro and continue to Revolut payment. Pay \u20ac9.99 through the Revolut link or to the IBAN with the reference shown, then click "I have paid \u2014 submit for approval". An admin verifies it and Pro unlocks on your account \u2014 usually within one business day.'
    },
    {
      id: 'price',
      keys: ['price', 'pricing', 'cost', 'how much', 'eur', 'euro', '\u20ac', 'dollar', 'fee', 'subscription', 'monthly', 'plan', 'plans'],
      reply: 'Free to start \u2014 no card needed. Pro is \u20ac9.99 as a one-time payment (launch price, 66% off the regular \u20ac29). No subscription, no renewals. You keep whatever you build, even if you never upgrade.'
    },
    {
      id: 'pro',
      keys: ['pro', 'upgrade', 'unlock', 'watermark', 'what do i get'],
      reply: 'Folio Pro unlocks all 10 templates, every accent colour and clean PDF exports without the footer watermark. One payment of \u20ac9.99, tied to your Folio account \u2014 sign in on any device and it follows you.'
    },
    {
      id: 'free',
      keys: ['free', 'trial', 'cost nothing', 'start'],
      reply: 'The free plan includes the full editor, live A4 preview, JSON backups, the default gold accent and 3 templates: Premium, Editorial and ATS. You can download PDFs for free \u2014 they carry a small footer watermark until you go Pro.'
    },
    {
      id: 'templates',
      keys: ['template', 'theme', 'design', 'layout', 'ats', 'modern', 'bold', 'minimal', 'elegant', 'tech', 'executive', 'creative', 'editorial', 'premium'],
      reply: 'There are 10 templates: 3 free (Premium, Editorial, ATS) and 7 Pro (Modern, Bold, Minimal, Elegant, Tech, Executive, Creative). They all use the same CV data, fit A4 and switch instantly. See previews on the Templates page.'
    },
    {
      id: 'pdf',
      keys: ['pdf', 'download', 'print', 'export', 'a4', 'save', 'paper'],
      reply: 'Click Download PDF in the editor, then Open print window. Choose "Save as PDF" as destination, A4, margins None, and turn on Background graphics. Pro removes the watermark and prints a clean page.'
    },
    {
      id: 'privacy',
      keys: ['privacy', 'private', 'data', 'safe', 'secure', 'stored', 'store', 'gdpr', 'track', 'tracking', 'server'],
      reply: 'Your CV never leaves this browser. It lives in local storage \u2014 no analytics, no tracking, and your CV is never uploaded to the server. Your account email, password hash and Pro status are stored on the Folio server so Pro follows you across devices. Export a backup before clearing browser data.'
    },
    {
      id: 'account',
      keys: ['account', 'login', 'log in', 'sign in', 'register', 'sign up', 'signup', 'password', 'forgot'],
      reply: 'Click Log in in the header to create a free account or sign in. Accounts live on the Folio server \u2014 passwords are stored as salted PBKDF2 hashes and sessions use an HttpOnly cookie. Your CV stays in this browser; Pro is tied to your account.'
    },
    {
      id: 'dark',
      keys: ['dark', 'light', 'mode', 'toggle', 'theme', 'appearance'],
      reply: 'Tap the sun or moon icon in the header to switch between light and dark mode. Folio remembers your choice in this browser across every page.'
    },
    {
      id: 'mobile',
      keys: ['phone', 'mobile', 'iphone', 'ipad', 'tablet', 'android', 'responsive'],
      reply: 'Works everywhere. On phones and tablets the editor switches to clean Edit and Preview tabs so you can fill in and check your A4 without squinting.'
    },
    {
      id: 'contact',
      keys: ['human', 'support', 'contact', 'person', 'email you', 'call'],
      reply: 'For a human, email support@folio.cv \u2014 replies usually land within one business day. Otherwise I can help with pricing, Pro, templates, PDFs, privacy or accounts.'
    },
    {
      id: 'thanks',
      keys: ['thanks', 'thank you', 'cheers', 'ty', 'great', 'awesome'],
      reply: 'Anytime. Now go build the CV that gets you shortlisted.'
    },
    {
      id: 'greeting',
      keys: ['hi', 'hello', 'hey', 'yo', 'sup', 'morning', 'hiya'],
      reply: 'Hey! I am Fenn, the Folio fox. Ask me about pricing, Pro, templates, PDF exports, privacy, accounts or payments.'
    }
  ];
  const CHAT_CHIPS = ['How much is Pro?', 'How do I pay?', 'Which templates are free?', 'How do I export a clean PDF?', 'Where is my CV stored?'];
  const CHAT_FALLBACK = 'Good question \u2014 I am a small fox with a fixed playbook. I can help with pricing, Pro, templates, PDFs, privacy, accounts and payments. Try a quick question below, or email support@folio.cv.';

  let chatEl = null;
  let chatFab = null;
  let chatGreeted = false;
  let chatSetOpen = null;

  function matchIntent(text){
    const input = String(text || '').toLowerCase();
    let best = null;
    let bestScore = 0;
    for (const item of CHAT_KB){
      let score = 0;
      for (const key of item.keys){
        if (!input.includes(key)) continue;
        const boundary = new RegExp(`(^|[^a-z])${key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z]|$)`).test(input);
        if (!boundary && key.length <= 3) continue;
        score += key.includes(' ') ? key.length * 2 : key.length;
      }
      if (item.id === 'greeting' && input.split(/\s+/).length > 4) score = 0;
      if (score > bestScore){ best = item; bestScore = score; }
    }
    return best ? best.reply : CHAT_FALLBACK;
  }

  function buildChat(){
    chatFab = document.createElement('button');
    chatFab.type = 'button';
    chatFab.className = 'fx-chat-fab';
    chatFab.setAttribute('aria-label', 'Chat with Fenn, the Folio assistant');
    chatFab.setAttribute('aria-expanded', 'false');
    chatFab.innerHTML = `<span class="fx-chat-fab-ava">${fenn()}</span><span class="fx-chat-fab-label">Ask Fenn</span><span class="fx-chat-fab-ping" aria-hidden="true"></span>`;
    document.body.appendChild(chatFab);

    chatEl = document.createElement('section');
    chatEl.className = 'fx-chat';
    chatEl.id = 'fxChat';
    chatEl.setAttribute('aria-hidden', 'true');
    chatEl.setAttribute('aria-label', 'Chat with Fenn');
    chatEl.innerHTML = `
      <header class="fx-chat-head">
        <span class="fx-chat-ava">${fenn()}</span>
        <span class="fx-chat-id"><b>Fenn</b><small><i></i>Folio assistant · instant replies</small></span>
        <button type="button" class="fx-chat-close" data-chat-close aria-label="Close chat">${icon('x')}</button>
      </header>
      <div class="fx-chat-log" id="fxChatLog" role="log" aria-live="polite" aria-label="Conversation"></div>
      <div class="fx-chat-chips" id="fxChatChips"></div>
      <form class="fx-chat-form" id="fxChatForm" autocomplete="off">
        <input id="fxChatInput" type="text" maxlength="300" placeholder="Ask about pricing, Pro, PDFs…" aria-label="Message Fenn">
        <button type="submit" class="fx-chat-send" aria-label="Send message">${icon('send')}</button>
      </form>`;
    document.body.appendChild(chatEl);

    const log = $('#fxChatLog');
    const chips = $('#fxChatChips');
    chips.innerHTML = CHAT_CHIPS.map(c => `<button type="button" class="fx-chat-chip" data-chip="${esc(c)}">${esc(c)}</button>`).join('');

    const scrollLog = () => { log.scrollTop = log.scrollHeight; };
    const addMessage = (role, text) => {
      const row = document.createElement('div');
      row.className = `fx-msg fx-msg-${role}`;
      row.innerHTML = role === 'bot'
        ? `<span class="fx-msg-ava">${fenn()}</span><div class="fx-msg-bubble">${esc(text)}</div>`
        : `<div class="fx-msg-bubble">${esc(text)}</div>`;
      log.appendChild(row);
      scrollLog();
    };
    const addTyping = () => {
      const row = document.createElement('div');
      row.className = 'fx-msg fx-msg-bot fx-typing';
      row.innerHTML = `<span class="fx-msg-ava">${fenn()}</span><div class="fx-msg-bubble"><i></i><i></i><i></i></div>`;
      log.appendChild(row);
      scrollLog();
      return row;
    };
    const answer = text => {
      const typing = addTyping();
      setTimeout(() => {
        typing.remove();
        addMessage('bot', matchIntent(text));
        scrollLog();
      }, prefersReduced() ? 80 : 520);
    };
    const send = raw => {
      const text = String(raw || '').trim().slice(0, 300);
      if (!text) return;
      addMessage('user', text);
      answer(text);
    };

    const setOpen = open => {
      chatEl.classList.toggle('open', open);
      chatEl.setAttribute('aria-hidden', String(!open));
      chatFab.setAttribute('aria-expanded', String(open));
      document.body.classList.toggle('fx-chat-open', open);
      if (open){
        if (!chatGreeted){
          chatGreeted = true;
          addMessage('bot', 'Hi, I\u2019m Fenn — the Folio fox. I can explain pricing, templates, Pro, PDF exports, privacy, accounts and payments. What do you want to know?');
        }
        setTimeout(() => { const input = $('#fxChatInput'); if (input && window.innerWidth > 520) input.focus(); }, 180);
        scrollLog();
      }
    };
    chatSetOpen = setOpen;

    chatFab.addEventListener('click', () => setOpen(!chatEl.classList.contains('open')));
    chatEl.addEventListener('click', e => {
      if (e.target.closest('[data-chat-close]')){ setOpen(false); return; }
      const chip = e.target.closest('[data-chip]');
      if (chip){ send(chip.dataset.chip); }
    });
    $('#fxChatForm').addEventListener('submit', e => {
      e.preventDefault();
      const input = $('#fxChatInput');
      send(input.value);
      input.value = '';
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && chatEl.classList.contains('open')) setOpen(false);
    });
  }

  /* ============================================================
     8. MOTION: reveal, counters, countdown, progress
     ============================================================ */
  function animateCount(el){
    if (el.dataset.counted) return;
    el.dataset.counted = '1';
    const target = Number(el.dataset.count || 0);
    const suffix = el.dataset.countSuffix || '';
    const prefix = el.dataset.countPrefix || '';
    if (!Number.isFinite(target)){ el.textContent = prefix + target + suffix; return; }
    if (prefersReduced()){ el.textContent = prefix + target + suffix; return; }
    const dur = 1100;
    const start = performance.now();
    const step = now => {
      const t = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - t, 3);
      el.textContent = prefix + Math.round(target * eased) + suffix;
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  function initReveal(){
    const items = $$('[data-reveal]');
    if (!items.length) return;
    if (prefersReduced() || !('IntersectionObserver' in window)){
      items.forEach(el => { el.classList.add('in'); $$('[data-count]', el).forEach(animateCount); });
      return;
    }
    const io = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        const el = entry.target;
        el.classList.add('in');
        if (el.hasAttribute('data-count')) animateCount(el);
        $$('[data-count]', el).forEach(animateCount);
        io.unobserve(el);
      });
    }, { rootMargin: '0px 0px -7% 0px', threshold: 0.08 });
    items.forEach(el => io.observe(el));
    setTimeout(() => {
      items.forEach(el => { if (el.getBoundingClientRect().top < window.innerHeight) el.classList.add('in'); });
    }, 120);
  }

  /* Launch offer window: one absolute deadline, no rolling reset.
     Keep in sync with server.py (FOLIO_OFFER_ENDS_AT) so the price shown
     and the amount charged always agree. */
  const OFFER_ENDS_AT = '2027-01-15T22:59:59Z';
  const OFFER_END_MS = Date.parse(OFFER_ENDS_AT);

  function offerEnded(){
    return !Number.isFinite(OFFER_END_MS) || Date.now() >= OFFER_END_MS;
  }

  function applyOfferState(){
    const ended = offerEnded();
    if (html.dataset.offer === (ended ? 'ended' : 'live')) return;
    html.dataset.offer = ended ? 'ended' : 'live';
    $$('[data-offer-live]').forEach(el => { el.hidden = ended; });
    $$('[data-offer-ended]').forEach(el => { el.hidden = !ended; });
    $$('[data-price-launch]').forEach(el => { el.hidden = ended; });
    $$('[data-price-regular]').forEach(el => { el.hidden = !ended; });
    $$('[data-price-note]').forEach(el => {
      el.textContent = ended
        ? 'One-time payment. Unlocked on your account.'
        : 'One-time launch price. Unlocked on your account.';
    });
    $$('[data-offer-label]').forEach(el => {
      el.textContent = ended ? 'Regular price' : 'Launch offer';
    });
    $$('[data-countdown]').forEach(el => {
      if (ended) el.textContent = 'ended';
      el.setAttribute('aria-label', ended ? 'Launch offer ended' : 'Launch offer time remaining');
    });
  }

  function initCountdowns(){
    const els = $$('[data-countdown]');
    applyOfferState();
    if (!els.length || offerEnded()) return;
    const pad = n => String(n).padStart(2, '0');
    let timer = 0;
    const tick = () => {
      const diff = Math.max(0, OFFER_END_MS - Date.now());
      if (diff === 0){
        if (timer) { clearInterval(timer); timer = 0; }
        applyOfferState();
        return;
      }
      const total = Math.floor(diff / 1000);
      const days = Math.floor(total / 86400);
      const h = Math.floor((total % 86400) / 3600);
      const m = Math.floor((total % 3600) / 60);
      const s = total % 60;
      const text = days > 0
        ? `${days}d ${pad(h)}:${pad(m)}:${pad(s)}`
        : `${pad(h)}:${pad(m)}:${pad(s)}`;
      els.forEach(el => { el.textContent = text; });
    };
    tick();
    timer = setInterval(tick, 1000);
  }

  /* ============================================================
     9. FORMS, SOCIAL PROOF, MISC
     ============================================================ */
  function initForms(){
    document.addEventListener('submit', e => {
      const form = e.target.closest('form[data-newsletter]');
      if (!form) return;
      e.preventDefault();
      const input = form.querySelector('input[type="email"]');
      const email = input ? input.value.trim() : '';
      if (!EMAIL_RE.test(email)){ toast('Enter a valid email address first.', 'error'); if (input) input.focus(); return; }
      toast('You\u2019re in. CV tips that actually get replies are on the way.', 'success');
      form.reset();
    });
  }

  const SOCIAL_PROOF = [
    { name: 'Lotte', city: 'Amsterdam', action: 'just unlocked Pro', time: '2 min ago', tone: 'crown' },
    { name: 'Daniel', city: 'London', action: 'exported a clean PDF', time: '5 min ago', tone: 'check' },
    { name: 'Sofia', city: 'Berlin', action: 'switched to the Bold template', time: '8 min ago', tone: 'sparkles' },
    { name: 'Milan', city: 'Dublin', action: 'started a new CV', time: 'just now', tone: 'file' },
    { name: 'Aya', city: 'New York', action: 'unlocked Pro', time: '11 min ago', tone: 'crown' }
  ];

  function initSocialProof(){
    if (!document.body.classList.contains('site')) return;
    try { if (sessionStorage.getItem('folio.social.dismissed') === '1') return; } catch (err){ /* ignore */ }
    const card = document.createElement('aside');
    card.className = 'fx-social';
    card.setAttribute('aria-live', 'polite');
    card.hidden = true;
    document.body.appendChild(card);
    let idx = 0;
    let hideTimer = null;
    const show = () => {
      const item = SOCIAL_PROOF[idx % SOCIAL_PROOF.length];
      idx += 1;
      card.innerHTML = `<span class="fx-social-ava">${esc(initials(item.name))}</span>
        <span class="fx-social-text"><b>${esc(item.name)} from ${esc(item.city)}</b> ${esc(item.action)}<small>${icon('check-circle')}Verified ${esc(item.time)}</small></span>
        <button type="button" class="fx-social-x" aria-label="Dismiss notification">${icon('x')}</button>`;
      card.hidden = false;
      requestAnimationFrame(() => card.classList.add('show'));
      clearTimeout(hideTimer);
      hideTimer = setTimeout(() => {
        card.classList.remove('show');
        setTimeout(() => { card.hidden = true; }, 350);
      }, 6500);
    };
    card.addEventListener('click', e => {
      if (!e.target.closest('.fx-social-x')) return;
      try { sessionStorage.setItem('folio.social.dismissed', '1'); } catch (err){ /* ignore */ }
      card.remove();
    });
    setTimeout(() => {
      show();
      setInterval(show, 16000);
    }, 5200);
  }

  function initSmoothAnchors(){
    document.addEventListener('click', e => {
      const a = e.target.closest('a[href^="#"]');
      if (!a) return;
      const id = a.getAttribute('href');
      if (!id || id === '#') return;
      const target = document.querySelector(id);
      if (!target) return;
      e.preventDefault();
      target.scrollIntoView({ behavior: prefersReduced() ? 'auto' : 'smooth', block: 'start' });
      history.replaceState(null, '', id);
    });
  }

  function initGlobalDelegates(){
    document.addEventListener('click', e => {
      const openChat = e.target.closest('[data-open-chat]');
      if (openChat){
        e.preventDefault();
        if (chatSetOpen) chatSetOpen(true);
        return;
      }

      const open = e.target.closest('[data-auth-open]');
      if (open){ e.preventDefault(); openAuth(open.dataset.authOpen); return; }

      const logout = e.target.closest('[data-auth-logout]');
      if (logout){
        const user = currentUser();
        const first = user ? user.name.split(/\s+/)[0] : '';
        logoutUser().then(() => {
          toast(first ? `Logged out. See you soon, ${first}.` : 'Logged out.', 'info');
        });
        return;
      }

      const accToggle = e.target.closest('[data-account-toggle]');
      if (accToggle){
        const menu = accToggle.parentElement.querySelector('.fx-account-menu');
        const willOpen = menu.hidden;
        $$('.fx-account-menu').forEach(m => { m.hidden = true; });
        $$('[data-account-toggle]').forEach(b => b.setAttribute('aria-expanded', 'false'));
        menu.hidden = !willOpen;
        accToggle.setAttribute('aria-expanded', String(willOpen));
        return;
      }
      if (!e.target.closest('.fx-account')) $$('.fx-account-menu').forEach(m => { m.hidden = true; });
    });
    document.addEventListener('keydown', e => {
      if (e.key !== 'Escape') return;
      $$('.fx-account-menu').forEach(m => { m.hidden = true; });
      $$('[data-account-toggle]').forEach(b => b.setAttribute('aria-expanded', 'false'));
    });
  }

  /* ============================================================
     10. BOOT
     ============================================================ */
  mountSprite();
  applyTheme(readStoredTheme() || systemTheme(), false);
  if (THEME_MEDIA){
    const onSystemTheme = () => { if (!readStoredTheme()) applyTheme(systemTheme(), false); };
    if (THEME_MEDIA.addEventListener) THEME_MEDIA.addEventListener('change', onSystemTheme);
    else if (THEME_MEDIA.addListener) THEME_MEDIA.addListener(onSystemTheme);
  }
  attachThemeBindings();
  initWordmark();
  initTitleNudge();
  initGlobalDelegates();
  buildAuthModal();
  window.FolioAuth.ready = detectStaticSite().then(staticMode => {
    updateAuthUI();
    if (staticMode) return null;
    return refreshAuth(false);
  });
  initNav();
  buildChat();
  initReveal();
  initCountdowns();
  initForms();
  initSocialProof();
  initSmoothAnchors();

  window.addEventListener('storage', e => {
    if (e.key === THEME_KEY){
      const val = e.newValue === 'dark' ? 'dark' : 'light';
      applyTheme(val, false);
    }
  });
})();
