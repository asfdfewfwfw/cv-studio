/* ============================================================
   FOLIO — CV EDITOR
   CV data lives in this browser. Accounts, plan and the Pro bundle
   are enforced by the Folio server.
   ============================================================ */
(() => {
  'use strict';

  /* ============================================================
     1. DATA & CONSTANTS
     ============================================================ */
  const STORAGE_KEY = 'folio.cv.v1';
  const LEGACY_STORAGE_KEY = 'cvstudio.v1';
  const A4_HEIGHT_PX = 297 * 96 / 25.4; // 297 mm at 96 dpi
  const MAX_PHOTO_BYTES = 25 * 1024 * 1024;
  const OFFER_KEY = 'folio.offer.v1';

  const LEVELS = { 5: 'Native', 4: 'Fluent', 3: 'Good', 2: 'Conversational', 1: 'Basic' };
  const ACCENTS = ['#b08d4c', '#14203a', '#2f6b5f', '#8a3b4a', '#4a5a7a', '#a35d2a'];
  const TEMPLATE_META = [
    { id: 'premium', name: 'Premium', sub: 'With sidebar', tier: 'free' },
    { id: 'editorial', name: 'Editorial', sub: 'Elegant', tier: 'free' },
    { id: 'ats', name: 'ATS', sub: 'Simple &amp; safe', tier: 'free' },
    { id: 'modern', name: 'Modern', sub: 'Light &amp; fresh', tier: 'pro' },
    { id: 'bold', name: 'Bold', sub: 'Strong header', tier: 'pro' },
    { id: 'minimal', name: 'Minimal', sub: 'Lots of whitespace', tier: 'pro' },
    { id: 'elegant', name: 'Elegant', sub: 'Classic serif', tier: 'pro' },
    { id: 'tech', name: 'Tech', sub: 'For developers', tier: 'pro' },
    { id: 'executive', name: 'Executive', sub: 'Senior &amp; corporate', tier: 'pro' },
    { id: 'creative', name: 'Creative', sub: 'Colour accent', tier: 'pro' }
  ];
  const TEMPLATES = TEMPLATE_META.map(t => t.id);
  const PRO_TEMPLATES = TEMPLATE_META.filter(t => t.tier === 'pro').map(t => t.id);

  // Display fallbacks only. Payment details come from /api/billing and
  // the actual Pro access is decided by the server account plan.
  const DEFAULT_ACCENT = '#b08d4c';
  const PRO_PRICE = '€9.99';
      const REVOLUT_FALLBACK = {
    bank: 'Revolut',
    holder: 'Vince d',
    iban: 'NL78REVO4930565251',
    link: 'https://revolut.me/vinced08'
  };
  const STATIC_PRO_BUNDLE = 'assets/js/pro-static.js';

  const DEMO = {
    demo: true,
    template: 'premium',
    accent: '#b08d4c',
    photo: null,
    person: {
      name: 'Alex Morgan',
      role: 'Senior Marketing Manager',
      email: 'alex.morgan@example.com',
      phone: '+44 20 7946 0958',
      location: 'London, United Kingdom',
      website: 'alexmorgan.studio',
      linkedin: 'linkedin.com/in/alexmorgan',
      summary: 'Results-driven marketing leader with 8+ years building brands and driving sustainable growth. Combines strategic thinking with a hands-on approach and brings cross-functional teams along on a clear vision. Strong in brand positioning, data-informed decisions and scaling campaigns that measurably grow revenue.'
    },
    experience: [
      {
        role: 'Senior Marketing Manager', company: 'Lumina Digital', location: 'London',
        start: '2021', end: '', current: true,
        bullets: 'Led a full brand repositioning, lifting brand awareness by 38% and qualified leads by 24% in twelve months.\nManaged a team of six marketers and a €2.4M budget with an average ROI of 4.2x.\nBuilt a data-led channel strategy (SEO, paid search, social) that cut customer acquisition cost by 31%.'
      },
      {
        role: 'Marketing Manager', company: 'Northwind Agency', location: 'Manchester',
        start: '2017', end: '2021', current: false,
        bullets: 'Developed brand and campaign strategies for 15+ B2B and B2C clients across retail, tech and finance.\nWon three strategic pitches and generated €1.8M in incremental revenue within existing accounts.\nBuilt a four-person content team and introduced a standardised briefing and reporting cycle.'
      },
      {
        role: 'Digital Marketing Specialist', company: 'Bluebird Media', location: 'Bristol',
        start: '2015', end: '2017', current: false,
        bullets: 'Ran multichannel campaigns and structured A/B tests, increasing conversion rates by 22%.\nOwned reporting, attribution and optimisation for a monthly budget of €120,000.'
      }
    ],
    education: [
      { degree: 'MSc Marketing Management', school: 'Erasmus University Rotterdam', start: '2013', end: '2015', note: 'Cum laude' },
      { degree: 'BSc Business Administration', school: 'University of Amsterdam', start: '2010', end: '2013', note: '' }
    ],
    skills: ['Brand strategy', 'Growth marketing', 'Content & SEO', 'Performance marketing', 'Data analysis', 'Team leadership', 'Positioning', 'Stakeholder management'],
    languages: [
      { name: 'English', level: 5 },
      { name: 'Dutch', level: 4 },
      { name: 'German', level: 3 }
    ],
    tools: ['HubSpot', 'Google Ads', 'Meta Ads', 'GA4', 'Looker Studio', 'Semrush', 'Figma', 'Notion'],
    certs: [
      { name: 'Google Analytics 4 Certification', year: '2024' },
      { name: 'HubSpot Inbound Marketing', year: '2023' },
      { name: 'Google Ads Search & Display', year: '2022' },
      { name: 'Professional Scrum Product Owner I', year: '2021' }
    ],
    extras: 'Mentor at Women in Tech\nVolunteer at Grow & Co Foundation'
  };

  /* ============================================================
     2. HELPERS
     ============================================================ */
  const clone = obj => JSON.parse(JSON.stringify(obj));
  const has = v => v !== undefined && v !== null && String(v).trim() !== '';
  const lines = v => String(v || '').split('\n').map(s => s.trim()).filter(Boolean);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const isHex = v => /^#[0-9a-f]{6}$/i.test(String(v || ''));
  const str = (v, max) => typeof v === 'string' ? v.slice(0, max) : '';
  const validPhoto = v => typeof v === 'string'
    && /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v)
    && v.length < 2_000_000;

  function isProTemplate(id){
    return PRO_TEMPLATES.includes(id);
  }

  function blankExperience(){
    return { role: '', company: '', location: '', start: '', end: '', current: false, bullets: '' };
  }
  function blankEducation(){
    return { degree: '', school: '', start: '', end: '', note: '' };
  }
  function emptyState(template, accent){
    return {
      demo: false,
      template: TEMPLATES.includes(template) ? template : DEMO.template,
      accent: isHex(accent) ? accent : DEMO.accent,
      photo: null,
      person: { name: '', role: '', email: '', phone: '', location: '', website: '', linkedin: '', summary: '' },
      experience: [blankExperience()],
      education: [blankEducation()],
      skills: [],
      languages: [{ name: '', level: 4 }],
      tools: [],
      certs: [],
      extras: ''
    };
  }

  function normalizeTags(value, max){
    const out = [];
    if (!Array.isArray(value)) return out;
    for (const raw of value){
      if (typeof raw !== 'string') continue;
      const tag = raw.trim().slice(0, 80);
      if (tag && !out.some(x => x.toLowerCase() === tag.toLowerCase())) out.push(tag);
      if (out.length >= max) break;
    }
    return out;
  }

  function mapItems(list, max, fn){
    if (!Array.isArray(list)) return [];
    return list.slice(0, max).map(item => fn(item && typeof item === 'object' ? item : {}));
  }

  function normalizeState(raw, opts){
    const base = emptyState(raw.template, raw.accent);
    const p = raw.person && typeof raw.person === 'object' ? raw.person : {};

    base.person = {
      name: str(p.name, 120),
      role: str(p.role, 120),
      email: str(p.email, 140),
      phone: str(p.phone, 60),
      location: str(p.location, 120),
      website: str(p.website, 160),
      linkedin: str(p.linkedin, 160),
      summary: str(p.summary, 1500)
    };
    base.photo = validPhoto(raw.photo) ? raw.photo : null;

    base.experience = mapItems(raw.experience, 20, j => ({
      role: str(j.role, 160),
      company: str(j.company, 160),
      location: str(j.location, 120),
      start: str(j.start, 40),
      end: str(j.end, 40),
      current: j.current === true,
      bullets: str(j.bullets, 4000)
    }));
    if (!base.experience.length) base.experience.push(blankExperience());

    base.education = mapItems(raw.education, 12, e => ({
      degree: str(e.degree, 160),
      school: str(e.school, 160),
      start: str(e.start, 40),
      end: str(e.end, 40),
      note: str(e.note, 120)
    }));
    if (!base.education.length) base.education.push(blankEducation());

    base.languages = mapItems(raw.languages, 15, l => ({
      name: str(l.name, 60),
      level: Math.min(5, Math.max(1, Math.round(Number(l.level)) || 4))
    }));
    base.skills = normalizeTags(raw.skills, 30);
    base.tools = normalizeTags(raw.tools, 30);

    base.certs = mapItems(raw.certs, 20, c => ({
      name: str(c.name, 140),
      year: str(c.year, 20)
    }));
    base.extras = str(raw.extras, 1500);
    base.demo = opts && opts.demo === true;
    return base;
  }

  function loadState(){
    try {
      const stored = localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_STORAGE_KEY);
      if (!stored) return clone(DEMO);
      const saved = JSON.parse(stored);
      if (!saved || typeof saved !== 'object' || !saved.person || typeof saved.person !== 'object') return clone(DEMO);
      const loaded = normalizeState(saved, { demo: saved.demo === true });
      return loaded;
    } catch (err){
      return clone(DEMO);
    }
  }

  function period(a, b, current){
    const end = current ? 'Present' : b;
    return [a, end].filter(has).join(' — ');
  }
  function initials(name){
    const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return 'CV';
    return parts.slice(0, 2).map(w => w[0]).join('').toUpperCase();
  }
  function hexToRgba(hex, alpha){
    const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(String(hex || ''));
    if (!m) return `rgba(176,141,76,${alpha})`;
    return `rgba(${parseInt(m[1], 16)},${parseInt(m[2], 16)},${parseInt(m[3], 16)},${alpha})`;
  }
  // Darken a colour so text stays readable on white
  function shade(hex, amount){
    const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(String(hex || ''));
    if (!m) return hex;
    const nums = [1, 2, 3].map(i => {
      let v = parseInt(m[i], 16) / 255;
      v = amount < 0 ? v * (1 + amount) : v + (1 - v) * amount;
      return Math.round(Math.max(0, Math.min(1, v)) * 255);
    });
    return '#' + nums.map(n => n.toString(16).padStart(2, '0')).join('');
  }
  function slugify(value){
    return String(value || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'cv';
  }

  /* ============================================================
     3. DOM & STATE
     ============================================================ */
  const $ = sel => document.querySelector(sel);
  const editor = $('#editor');
  const paper = $('#paper');
  const paperWrap = $('#paperWrap');
  const stage = $('#stage');
  const app = $('#app');
  const printModal = $('#printModal');
  const payModal = $('#payModal');

  let authUser = null;
  let staticFree = false;
  let serverFree = false;
  /* True once /api/health answered with a plan-gated backend (self-hosted server.py).
     Until then the public bundle is the only safe default: asking a static host for
     /api/pro/bundle.js just produces a 404. */
  let serverGated = false;
  /* Where the template code lives. 'static' means the bundle is a plain asset and
     the plan gate is the only lock - the Netlify build. 'server' means the backend
     serves it only to Pro accounts. */
  let proBundleSource = 'static';
  let proBundle = null;
  let proBundlePromise = null;
  let authGeneration = 0;
  let resumePaywall = false;
  let state = loadState();
  let saveTimer = null;
  let fitFrame = null;
  let lastFocus = null;
  let lastPayFocus = null;
  let pendingTemplate = null;
  let successTemplate = null;
  let payView = 'offer';
  let payState = { billing: null, checkout: null, currentPayment: null, completed: false, error: '' };
let payPoll = null;

  const isPro = () => !!(staticFree || (authUser && authUser.plan === 'pro'));
  const isLocked = id => isProTemplate(id) && !isPro();

  /* ============================================================
     4. ICONEN
     ============================================================ */
  const ICONS = {
    pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.6"/></svg>',
    phone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2Z"/></svg>',
    mail: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="4.5" width="19" height="15" rx="2"/><path d="m3 6 9 7 9-7"/></svg>',
    linkedin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-4 0v7h-4v-7a6 6 0 0 1 6-6Z"/><rect x="2" y="9" width="4" height="12"/><circle cx="4" cy="4" r="2"/></svg>',
    globe: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/><path d="M2.5 12h19M12 2.5c2.6 2.7 4 6 4 9.5s-1.4 6.8-4 9.5c-2.6-2.7-4-6-4-9.5s1.4-6.8 4-9.5Z"/></svg>',
    trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/></svg>',
    lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4.5" y="11" width="15" height="10" rx="2"/><path d="M8 11V7.5a4 4 0 0 1 8 0V11"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m4.5 12.5 5 5 10-11"/></svg>',
    crown: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7l4.5 4L12 4l4.5 7L21 7l-2 12H5L3 7Z"/></svg>',
    chev: '<svg class="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>'
  };

  /* ============================================================
     5. EDITOR RENDEREN
     ============================================================ */
  function fieldId(path){
    return 'f-' + String(path).replace(/\./g, '-');
  }

  function field(label, path, value, opts = {}){
    const id = fieldId(path);
    const ph = esc(opts.ph || '');
    const max = opts.maxlength ? ` maxlength="${opts.maxlength}"` : '';
    const autocomplete = opts.autocomplete ? ` autocomplete="${opts.autocomplete}"` : '';
    if (opts.type === 'textarea'){
      return `<div class="field full">
        <label for="${id}">${label}</label>
        <textarea id="${id}" data-path="${path}" rows="${opts.rows || 4}" placeholder="${ph}"${max}>${esc(value)}</textarea>
        ${opts.hint ? `<span class="hint">${opts.hint}</span>` : ''}
      </div>`;
    }
    return `<div class="field">
      <label for="${id}">${label}</label>
      <input id="${id}" type="${opts.type || 'text'}" data-path="${path}" value="${esc(value)}" placeholder="${ph}"${max}${autocomplete}${opts.disabled ? ' disabled' : ''}>
    </div>`;
  }

  function cardHead(num, title){
    return `<summary>
      <span class="num">${num}</span><span class="title">${title}</span>
      ${ICONS.chev}
    </summary>`;
  }

  function photoBlock(){
    const hasPhoto = !!state.photo;
    return `<div class="photo-row">
      <button type="button" class="photo-prev" data-action="pick-photo" title="${hasPhoto ? 'Change' : 'Choose'} profile photo" aria-label="${hasPhoto ? 'Change' : 'Choose'} profile photo">
        ${hasPhoto ? `<img src="${state.photo}" alt="Profile photo">` : esc(initials(state.person.name))}
      </button>
      <div class="photo-actions">
        <span class="photo-title">Profile photo</span>
        <div class="photo-btns">
          <button type="button" class="btn btn-ghost" data-action="pick-photo">${hasPhoto ? 'Change photo' : 'Choose photo'}</button>
          ${hasPhoto ? '<button type="button" class="btn btn-danger" data-action="clear-photo">Remove</button>' : ''}
        </div>
        <span class="hint">${hasPhoto
          ? 'Shown on Premium, Modern, Bold, Tech, Executive and Creative. Included in your PDF and backup; stored only in this browser.'
          : 'Optional · appears on Premium, Modern, Bold, Tech, Executive and Creative. Stored only in this browser.'}</span>
      </div>
      <input type="file" id="photoInput" class="photo-input" accept="image/*" tabindex="-1" aria-hidden="true">
    </div>`;
  }

  function designCard(){
    const proActive = isPro();
    return `<section class="design-card" aria-label="Design">
      <div class="design-head">
        <h2>Design</h2>
        <button type="button" class="link-btn" data-action="load-demo">Load sample data</button>
      </div>

      <div class="tpl-grid">
        ${TEMPLATE_META.map(t => {
          const on = state.template === t.id;
          const locked = t.tier === 'pro' && !proActive;
          return `<button type="button" class="tpl${on ? ' active' : ''}${locked ? ' locked' : ''}" data-template="${t.id}" aria-pressed="${on}"${locked ? ' data-locked="1"' : ''}>
            <span class="tpl-mini ${t.id}">
              ${t.tier === 'pro' ? `<span class="tpl-badge">${staticFree ? 'Free' : (locked ? ICONS.lock + 'Pro' : 'Pro')}</span>` : ''}
            </span>
            <b>${t.name}</b><small>${t.sub}</small>
          </button>`;
        }).join('')}
      </div>
      <p class="design-note">${staticFree
        ? 'All 10 templates and every accent are free — no payment, no watermark.'
        : proActive
          ? 'All 10 templates and every accent are unlocked on your account.'
          : '3 templates and the gold accent are free, unlimited and downloadable. <button type="button" class="link-btn" data-action="open-pro">Unlock all 10 templates and every accent for ' + PRO_PRICE + ' once</button>'}</p>

      <div class="accent-row">
        <span class="lbl">Accent</span>
        ${ACCENTS.map(c => {
          const on = state.accent.toLowerCase() === c;
          const locked = !proActive && c.toLowerCase() !== DEFAULT_ACCENT;
          return `<button type="button" class="swatch${on ? ' active' : ''}${locked ? ' locked' : ''}" data-accent="${c}"${locked ? ' data-accent-locked="1" aria-disabled="true"' : ''} style="background:${c}" aria-label="Accent colour ${c}${locked ? ' — Pro' : ''}" aria-pressed="${on}"></button>`;
        }).join('')}
        ${proActive
          ? `<label class="accent-custom" title="Custom colour"><input type="color" id="accentCustom" value="${state.accent}" aria-label="Custom accent colour"></label>`
          : `<button type="button" class="swatch accent-custom-lock" data-action="open-pro" title="Custom accent — Pro" aria-label="Custom accent colour — Pro">${ICONS.lock}</button>`}
      </div>
      <p class="design-more"><a href="templates.html" target="_blank" rel="noopener">Compare all 10 templates with previews</a></p>
    </section>`;
  }

  function demoBanner(){
    if (!state.demo) return '';
    return `<div class="demo-banner" role="status">
      <div>
        <b>Sample mode</b>
        <span>You're viewing the sample CV of Alex Morgan.</span>
      </div>
      <button type="button" class="btn btn-ink btn-sm" data-action="start-own">Start my own CV</button>
    </div>`;
  }

  function personalSection(){
    const p = state.person;
    return `<details class="card" data-key="personal">
      ${cardHead('01', 'Personal &amp; profile')}
      <div class="card-body">
        ${photoBlock()}
        <div class="grid-2">
          ${field('Full name', 'person.name', p.name, { ph: 'Alex Morgan', maxlength: 120, autocomplete: 'name' })}
          ${field('Job title', 'person.role', p.role, { ph: 'Senior Marketing Manager', maxlength: 120 })}
          ${field('Email', 'person.email', p.email, { type: 'email', ph: 'name@email.com', maxlength: 140, autocomplete: 'email' })}
          ${field('Phone', 'person.phone', p.phone, { type: 'tel', ph: '+44 20 7946 0958', maxlength: 60, autocomplete: 'tel' })}
          ${field('Location', 'person.location', p.location, { ph: 'London, United Kingdom', maxlength: 120 })}
          ${field('Website', 'person.website', p.website, { ph: 'yourname.com', maxlength: 160 })}
          ${field('LinkedIn', 'person.linkedin', p.linkedin, { ph: 'linkedin.com/in/yourprofile', maxlength: 160 })}
        </div>
        <div class="grid-2" style="margin-top:10px;">
          ${field('Summary', 'person.summary', p.summary, { type: 'textarea', rows: 4, maxlength: 1500, ph: 'In 3–4 sentences: who you are, what you do best and what you are looking for.', hint: 'Tip: start with your role and experience, finish with a concrete result.' })}
        </div>
      </div>
    </details>`;
  }

  function experienceSection(){
    return `<details class="card" data-key="experience">
      ${cardHead('02', 'Experience')}
      <div class="card-body">
        ${state.experience.map((job, i) => `
          <div class="item">
            <div class="item-head">
              <span>Role ${String(i + 1).padStart(2, '0')}</span>
              <button type="button" class="icon-btn" data-action="del-exp" data-index="${i}" aria-label="Remove role ${i + 1}">${ICONS.trash}</button>
            </div>
            <div class="grid-2">
              ${field('Job title', `experience.${i}.role`, job.role, { ph: 'Marketing Manager', maxlength: 160 })}
              ${field('Company', `experience.${i}.company`, job.company, { ph: 'Company name', maxlength: 160 })}
              ${field('Location', `experience.${i}.location`, job.location, { ph: 'London', maxlength: 120 })}
              ${field('Start', `experience.${i}.start`, job.start, { ph: '2021', maxlength: 40 })}
              ${field('End', `experience.${i}.end`, job.end, { ph: '2024', maxlength: 40, disabled: !!job.current })}
            </div>
            <label class="check"><input type="checkbox" data-path="experience.${i}.current" ${job.current ? 'checked' : ''}> Current role</label>
            <div style="margin-top:10px;">
              ${field('Description · one bullet per line', `experience.${i}.bullets`, job.bullets, { type: 'textarea', rows: 3, maxlength: 4000, ph: 'Results, responsibilities, numbers…', hint: 'Start each bullet with a verb and add numbers where you can.' })}
            </div>
          </div>
        `).join('')}
        <button type="button" class="add-btn" data-action="add-exp">+ Add role</button>
      </div>
    </details>`;
  }

  function educationSection(){
    return `<details class="card" data-key="education">
      ${cardHead('03', 'Education')}
      <div class="card-body">
        ${state.education.map((edu, i) => `
          <div class="item">
            <div class="item-head">
              <span>Education ${String(i + 1).padStart(2, '0')}</span>
              <button type="button" class="icon-btn" data-action="del-edu" data-index="${i}" aria-label="Remove education ${i + 1}">${ICONS.trash}</button>
            </div>
            <div class="grid-2">
              ${field('Degree / qualification', `education.${i}.degree`, edu.degree, { ph: 'MSc Marketing Management', maxlength: 160 })}
              ${field('Institution', `education.${i}.school`, edu.school, { ph: 'University of Amsterdam', maxlength: 160 })}
              ${field('Start', `education.${i}.start`, edu.start, { ph: '2013', maxlength: 40 })}
              ${field('End', `education.${i}.end`, edu.end, { ph: '2015', maxlength: 40 })}
              ${field('Highlight (optional)', `education.${i}.note`, edu.note, { ph: 'Cum laude', maxlength: 120 })}
            </div>
          </div>
        `).join('')}
        <button type="button" class="add-btn" data-action="add-edu">+ Add education</button>
      </div>
    </details>`;
  }

  function skillsSection(){
    return `<details class="card" data-key="skills">
      ${cardHead('04', 'Skills')}
      <div class="card-body">
        <div class="chips-box" data-chips="skills">
          ${state.skills.map((s, i) => `<span class="chip">${esc(s)}<button type="button" data-action="del-skill" data-index="${i}" aria-label="Remove ${esc(s)}">×</button></span>`).join('')}
          <input id="skillInput" placeholder="Type a skill and press Enter" aria-label="Add a skill" maxlength="80">
        </div>
        <p class="hint" style="margin-top:7px;font-size:.64rem;color:var(--muted);">Press Enter or comma to add. Keep it to 8–10 strong skills.</p>
      </div>
    </details>`;
  }

  function languagesSection(){
    return `<details class="card" data-key="languages">
      ${cardHead('05', 'Languages')}
      <div class="card-body">
        ${state.languages.map((l, i) => `
          <div class="lang-row">
            <input data-path="languages.${i}.name" value="${esc(l.name)}" placeholder="Language" aria-label="Language ${i + 1}" maxlength="60">
            <select data-path="languages.${i}.level" aria-label="Proficiency level for language ${i + 1}">
              ${Object.entries(LEVELS).sort((a, b) => Number(b[0]) - Number(a[0])).map(([v, label]) => `<option value="${v}" ${Number(l.level) === Number(v) ? 'selected' : ''}>${label}</option>`).join('')}
            </select>
            <button type="button" class="icon-btn" data-action="del-lang" data-index="${i}" aria-label="Remove language ${i + 1}">${ICONS.trash}</button>
          </div>
        `).join('')}
        <button type="button" class="add-btn" data-action="add-lang" style="margin-top:10px;">+ Add language</button>
      </div>
    </details>`;
  }

  function toolsSection(){
    return `<details class="card" data-key="tools">
      ${cardHead('06', 'Tools &amp; software')}
      <div class="card-body">
        <div class="chips-box" data-chips="tools">
          ${state.tools.map((s, i) => `<span class="chip">${esc(s)}<button type="button" data-action="del-tool" data-index="${i}" aria-label="Remove ${esc(s)}">×</button></span>`).join('')}
          <input id="toolInput" placeholder="e.g. Figma, Excel, Jira…" aria-label="Add a tool" maxlength="80">
        </div>
      </div>
    </details>`;
  }

  function certsSection(){
    return `<details class="card" data-key="certs">
      ${cardHead('07', 'Certifications')}
      <div class="card-body">
        ${state.certs.map((c, i) => `
          <div class="cert-row">
            <input data-path="certs.${i}.name" value="${esc(c.name)}" placeholder="Certification name" aria-label="Certification ${i + 1}" maxlength="140">
            <input data-path="certs.${i}.year" value="${esc(c.year)}" placeholder="Year" aria-label="Year of certification ${i + 1}" maxlength="20">
            <button type="button" class="icon-btn" data-action="del-cert" data-index="${i}" aria-label="Remove certification ${i + 1}">${ICONS.trash}</button>
          </div>
        `).join('')}
        <button type="button" class="add-btn" data-action="add-cert" style="margin-top:10px;">+ Add certification</button>
      </div>
    </details>`;
  }

  function extrasSection(){
    return `<details class="card" data-key="extras">
      ${cardHead('08', 'Extras')}
      <div class="card-body">
        ${field('Activities, interests, volunteering', 'extras', state.extras, { type: 'textarea', rows: 3, maxlength: 1500, ph: 'Mentor at…\nVolunteer at…', hint: 'One line per item. Keep it short and relevant.' })}
      </div>
    </details>`;
  }

  function renderEditor(opts = {}){
    const keepOpen = opts.keepOpen !== false;
    const scroll = editor.scrollTop;
    const openKeys = keepOpen
      ? [...editor.querySelectorAll('details.card[open]')].map(d => d.dataset.key)
      : null;

    editor.innerHTML = `
      <div class="editor-intro">
        <h1>Build your CV</h1>
        <p>Fill in your details — the preview updates as you type.</p>
      </div>
      ${demoBanner()}
      ${designCard()}
      ${personalSection()}
      ${experienceSection()}
      ${educationSection()}
      ${skillsSection()}
      ${languagesSection()}
      ${toolsSection()}
      ${certsSection()}
      ${extrasSection()}
      <div class="editor-foot">
        <div class="foot-row">
          <button type="button" data-action="export-backup">Export backup</button>
          <span class="foot-sep" aria-hidden="true">·</span>
          <button type="button" data-action="import-backup">Import backup</button>
          <span class="foot-sep" aria-hidden="true">·</span>
          <button type="button" class="foot-danger" data-action="reset-all">Clear all</button>
        </div>
        <p>Your CV stays in this browser.${serverFree || staticFree
          ? ' Pro unlocks all 10 templates and follows your account on other devices; the CV itself is never uploaded.'
          : ' Only your account email and plan are stored on the Folio server.'}<br>
        <a href="pricing.html">${serverFree || staticFree ? 'Free account — all 10 templates, no payment' : 'Folio Pro — one payment, tied to your account'}</a></p>
      </div>
    `;

    editor.querySelectorAll('details.card').forEach(d => {
      d.open = openKeys
        ? openKeys.includes(d.dataset.key)
        : (d.dataset.key === 'personal' || d.dataset.key === 'experience');
    });
    editor.scrollTop = scroll;
  }

  /* ============================================================
     6. PREVIEW-RENDERERS
     ============================================================ */
  function contactItems(p){
    return [
      has(p.location) ? { icon: ICONS.pin, text: p.location } : null,
      has(p.phone) ? { icon: ICONS.phone, text: p.phone } : null,
      has(p.email) ? { icon: ICONS.mail, text: p.email } : null,
      has(p.linkedin) ? { icon: ICONS.linkedin, text: p.linkedin } : null,
      has(p.website) ? { icon: ICONS.globe, text: p.website } : null
    ].filter(Boolean);
  }

  function jobsHTML(exp, className){
    return exp.filter(j => has(j.role) || has(j.company)).map(j => {
      const when = period(j.start, j.end, j.current);
      const company = [j.company, j.location].filter(has).join(' · ');
      const bullets = lines(j.bullets);
      return `<div class="${className}-job">
        <div class="${className}-job-head">
          <h3>${esc(j.role) || 'Job title'}</h3>
          ${when ? `<span class="${className}-when">${esc(when)}</span>` : ''}
        </div>
        ${company ? `<p class="${className}-company">${esc(company)}</p>` : ''}
        ${bullets.length ? `<ul>${bullets.map(b => `<li>${esc(b)}</li>`).join('')}</ul>` : ''}
      </div>`;
    }).join('');
  }

  function educationHTML(edu, className){
    return edu.filter(e => has(e.degree) || has(e.school)).map(e => {
      const when = period(e.start, e.end, false);
      return `<div class="${className}-edu">
        <div>
          <strong>${esc(e.degree) || 'Degree'}</strong>
          <span>${esc([e.school, e.note].filter(has).join(' · '))}</span>
        </div>
        ${when ? `<span class="${className}-when">${esc(when)}</span>` : ''}
      </div>`;
    }).join('');
  }

  function certsHTML(prefix){
    return state.certs.filter(c => has(c.name)).map(c =>
      `<div><span class="${prefix}-cert-name">${esc(c.name)}</span>${has(c.year) ? `<span class="${prefix}-cert-year">${esc(c.year)}</span>` : ''}</div>`
    ).join('');
  }

  function premiumTemplate(){
    const p = state.person;
    const contacts = contactItems(p);
    const langs = state.languages.filter(l => has(l.name));

    return `<div class="cv-premium">
      <aside class="cvp-side">
        ${state.photo
          ? `<div class="cvp-photo"><img src="${state.photo}" alt=""></div>`
          : `<div class="cvp-mono">${esc(initials(p.name))}</div>`}

        ${contacts.length ? `<div class="cvp-block">
          <h2>Contact</h2>
          <ul class="cvp-contact">${contacts.map(c => `<li>${c.icon}<span>${esc(c.text)}</span></li>`).join('')}</ul>
        </div>` : ''}

        ${state.skills.length ? `<div class="cvp-block">
          <h2>Expertise</h2>
          <div class="cvp-chips">${state.skills.map(s => `<span>${esc(s)}</span>`).join('')}</div>
        </div>` : ''}

        ${langs.length ? `<div class="cvp-block">
          <h2>Languages</h2>
          <ul class="cvp-langs">${langs.map(l => `<li class="cvp-lang"><span>${esc(l.name)}</span><span class="cvp-dots">${[1, 2, 3, 4, 5].map(n => `<i class="${n <= Number(l.level) ? 'on' : ''}"></i>`).join('')}</span></li>`).join('')}</ul>
        </div>` : ''}

        ${state.tools.length ? `<div class="cvp-block"><h2>Tools</h2><p class="cvp-note">${state.tools.map(esc).join(' · ')}</p></div>` : ''}

        ${has(state.extras) ? `<div class="cvp-block"><h2>Extras</h2><div class="cvp-note">${lines(state.extras).map(l => `<p>${esc(l)}</p>`).join('')}</div></div>` : ''}

        <div class="cvp-foot">Curriculum Vitae · ${new Date().getFullYear()}</div>
      </aside>

      <div class="cvp-main">
        <p class="cvp-eyebrow">Curriculum Vitae</p>
        <h1 class="cvp-name">${esc(p.name) || 'Your name'}</h1>
        ${has(p.role) ? `<p class="cvp-role">${esc(p.role)}</p>` : ''}
        <div class="cvp-rule"></div>

        ${has(p.summary) ? `<div class="cvp-sec"><h2>Profile</h2><p class="cvp-profile">${esc(p.summary)}</p></div>` : ''}

        ${state.experience.some(j => has(j.role) || has(j.company)) ? `<div class="cvp-sec"><h2>Experience</h2>${jobsHTML(state.experience, 'cvp')}</div>` : ''}

        ${state.education.some(e => has(e.degree) || has(e.school)) ? `<div class="cvp-sec"><h2>Education</h2>${educationHTML(state.education, 'cvp')}</div>` : ''}

        ${state.certs.some(c => has(c.name)) ? `<div class="cvp-sec"><h2>Certifications</h2><div class="cvp-certs">${certsHTML('cvp')}</div></div>` : ''}
      </div>
    </div>`;
  }

  function editorialTemplate(){
    const p = state.person;
    const contacts = [p.location, p.phone, p.email, p.linkedin, p.website].filter(has);

    return `<div class="cv-editorial">
      <header class="cve-top">
        <div>
          <h1 class="cve-name">${esc(p.name) || 'Your name'}</h1>
          ${has(p.role) ? `<p class="cve-role">${esc(p.role)}</p>` : ''}
        </div>
        ${contacts.length ? `<div class="cve-contact">${contacts.map(c => `<div>${esc(c)}</div>`).join('')}</div>` : ''}
      </header>

      ${has(p.summary) ? `<section class="cve-sec"><h2><i>01</i> Profile</h2><p class="cve-profile">${esc(p.summary)}</p></section>` : ''}

      ${state.experience.some(j => has(j.role) || has(j.company)) ? `<section class="cve-sec"><h2><i>02</i> Experience</h2>${jobsHTML(state.experience, 'cve')}</section>` : ''}

      ${state.education.some(e => has(e.degree) || has(e.school)) ? `<section class="cve-sec"><h2><i>03</i> Education</h2>${educationHTML(state.education, 'cve')}</section>` : ''}

      ${state.skills.length ? `<section class="cve-sec"><h2><i>04</i> Skills</h2><div class="cve-chips">${state.skills.map(s => `<span>${esc(s)}</span>`).join('')}</div></section>` : ''}

      <div class="cve-bottom">
        ${state.certs.some(c => has(c.name)) ? `<section class="cve-sec"><h2><i>05</i> Certifications</h2><div class="cve-certs">${certsHTML('cve')}</div></section>` : '<div></div>'}
        ${state.languages.some(l => has(l.name)) ? `<section class="cve-sec"><h2><i>06</i> Languages</h2><div class="cve-langs">${state.languages.filter(l => has(l.name)).map(l => `<div>${esc(l.name)} <span>${LEVELS[l.level] || ''}</span></div>`).join('')}</div></section>` : ''}
      </div>

      ${has(state.extras) ? `<section class="cve-sec"><h2><i>07</i> Extras</h2><div class="cve-certs">${lines(state.extras).map(l => `<div><span class="cve-cert-name">${esc(l)}</span></div>`).join('')}</div></section>` : ''}
    </div>`;
  }

  function atsTemplate(){
    const p = state.person;
    const contact = [p.location, p.phone, p.email, p.linkedin, p.website].filter(has);
    const skills = [
      state.skills.length ? `<div class="ats-skill"><b>Skills</b><span>${state.skills.map(esc).join(', ')}</span></div>` : '',
      state.tools.length ? `<div class="ats-skill"><b>Tools</b><span>${state.tools.map(esc).join(', ')}</span></div>` : '',
      state.languages.some(l => has(l.name)) ? `<div class="ats-skill"><b>Languages</b><span>${state.languages.filter(l => has(l.name)).map(l => `${esc(l.name)} (${LEVELS[l.level] || ''})`).join(', ')}</span></div>` : ''
    ].join('');

    return `<div class="cv-ats">
      <header class="ats-head">
        <h1 class="ats-name">${esc(p.name) || 'Your name'}</h1>
        ${has(p.role) ? `<p class="ats-role">${esc(p.role)}</p>` : ''}
        ${contact.length ? `<p class="ats-contact">${contact.map(c => `<span>${esc(c)}</span>`).join('')}</p>` : ''}
      </header>

      ${has(p.summary) ? `<section class="ats-sec"><h2>Profile</h2><p>${esc(p.summary)}</p></section>` : ''}

      ${state.experience.some(j => has(j.role) || has(j.company)) ? `<section class="ats-sec"><h2>Experience</h2>
        ${state.experience.filter(j => has(j.role) || has(j.company)).map(j => {
          const when = period(j.start, j.end, j.current);
          const company = [j.company, j.location].filter(has).join(' · ');
          return `<div class="ats-job">
            <div class="ats-job-head"><h3>${esc(j.role) || 'Job title'}</h3>${when ? `<span class="ats-when">${esc(when)}</span>` : ''}</div>
            ${company ? `<p class="ats-company">${esc(company)}</p>` : ''}
            ${lines(j.bullets).length ? `<ul>${lines(j.bullets).map(b => `<li>${esc(b)}</li>`).join('')}</ul>` : ''}
          </div>`;
        }).join('')}
      </section>` : ''}

      ${state.education.some(e => has(e.degree) || has(e.school)) ? `<section class="ats-sec"><h2>Education</h2>
        ${state.education.filter(e => has(e.degree) || has(e.school)).map(e => {
          const when = period(e.start, e.end, false);
          return `<div class="ats-edu">
            <div><strong>${esc(e.degree) || 'Degree'}</strong><span>${esc([e.school, e.note].filter(has).join(' · '))}</span></div>
            ${when ? `<span class="ats-when">${esc(when)}</span>` : ''}
          </div>`;
        }).join('')}
      </section>` : ''}

      ${skills ? `<section class="ats-sec"><h2>Skills</h2>${skills}</section>` : ''}

      ${state.certs.some(c => has(c.name)) ? `<section class="ats-sec"><h2>Certifications</h2><ul class="ats-certs">${state.certs.filter(c => has(c.name)).map(c => `<li>${esc(c.name)}${has(c.year) ? ` — ${esc(c.year)}` : ''}</li>`).join('')}</ul></section>` : ''}

      ${has(state.extras) ? `<section class="ats-sec"><h2>Extras</h2><ul class="ats-certs">${lines(state.extras).map(l => `<li>${esc(l)}</li>`).join('')}</ul></section>` : ''}
    </div>`;
  }

  /* ============================================================
     7. SCHALEN, PAGINA-INFO & PREVIEW
     ============================================================ */
  function fit(){
    if (!paper.offsetWidth || !stage.clientWidth || !stage.clientHeight) return;
    const pad = window.innerWidth <= 860 ? 32 : 56;
    const availW = Math.max(200, stage.clientWidth - pad);
    const availH = Math.max(200, stage.clientHeight - pad);
    const scale = Math.min(availW / paper.offsetWidth, availH / paper.offsetHeight, 1);
    paper.style.transform = `scale(${scale})`;
    paperWrap.style.width = (paper.offsetWidth * scale) + 'px';
    paperWrap.style.height = (paper.offsetHeight * scale) + 'px';
  }

  function pageCount(){
    if (!paper.offsetHeight) return 1;
    return Math.max(1, Math.ceil((paper.offsetHeight - 0.6) / A4_HEIGHT_PX));
  }

  function updatePageInfo(){
    const pages = pageCount();
    const info = $('#pageInfo');
    info.textContent = `A4 · ${pages} ${pages > 1 ? 'pages' : 'page'}`;
    info.classList.toggle('warn', pages > 1);
    info.title = pages > 1 ? 'Your CV runs longer than one A4 page. Trimming is recommended.' : 'Fits on one A4 page.';
    document.documentElement.dataset.cvPages = String(pages);
    document.documentElement.dataset.cvHeight = String(paper.offsetHeight);
    return pages;
  }

  const FREE_TEMPLATES = { premium: premiumTemplate, editorial: editorialTemplate, ats: atsTemplate };

  function proCtx(){
    return { state, esc, has, lines, period, initials, LEVELS, contactItems, jobsHTML, educationHTML, certsHTML, slugify };
  }

  function renderPreview(){
    const tplId = TEMPLATES.includes(state.template) && !isLocked(state.template) ? state.template : 'premium';
    let html = null;
    if (proBundle && typeof proBundle[tplId] === 'function'){
      try { html = proBundle[tplId](proCtx()); } catch (err){ html = null; }
    }
    if (typeof html !== 'string' && typeof FREE_TEMPLATES[tplId] === 'function'){
      html = FREE_TEMPLATES[tplId]();
    }
    if (typeof html !== 'string') html = premiumTemplate();
    paper.style.setProperty('--accent', state.accent);
    paper.style.setProperty('--accent-soft', hexToRgba(state.accent, .12));
    paper.style.setProperty('--accent-line', hexToRgba(state.accent, .35));
    paper.style.setProperty('--accent-ink', shade(state.accent, -.18));
    paper.innerHTML = html;
    fit();
    updatePageInfo();
  }

  /* ============================================================
     8. UPDATE STATE & PERSISTENCE
     ============================================================ */
  function setPath(path, value){
    const keys = String(path).split('.');
    if (!keys.length || keys.some(k => k === '__proto__' || k === 'prototype' || k === 'constructor')) return;
    let obj = state;
    for (let i = 0; i < keys.length - 1; i++){
      const k = keys[i];
      if (obj[k] === null || typeof obj[k] !== 'object') obj[k] = /^\d+$/.test(keys[i + 1]) ? [] : {};
      obj = obj[k];
    }
    obj[keys[keys.length - 1]] = value;
  }

  function setSaveStatus(mode){
    const el = $('#saveState');
    const label = $('#saveLabel');
    el.classList.toggle('saving', mode === 'saving');
    el.classList.toggle('error', mode === 'error');
    label.textContent = mode === 'saving' ? 'Saving…' : mode === 'error' ? 'Not saved' : 'Saved';
  }

  function saveState(){
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      return 'ok';
    } catch (err){
      // Photo too large for storage — retry without it.
      if (state.photo){
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...state, photo: null }));
          return 'nophoto';
        } catch (_) { /* stil verder naar fail */ }
      }
      return 'fail';
    }
  }

  function saveNow(){
    if (saveTimer){ clearTimeout(saveTimer); saveTimer = null; }
    const result = saveState();
    document.dispatchEvent(new CustomEvent('folio:photo'));
    setSaveStatus(result === 'fail' ? 'error' : 'ok');
    if (result === 'fail') toast('Save failed — browser storage is full or blocked. Export a backup.');
    else if (result === 'nophoto') toast('The photo did not fit in storage. The rest of your CV was saved.');
    return result;
  }

  function scheduleSave(){
    setSaveStatus('saving');
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      saveTimer = null;
      saveNow();
    }, 450);
  }

  function flushSave(){
    if (!saveTimer) return;
    clearTimeout(saveTimer);
    saveTimer = null;
    saveState();
    document.dispatchEvent(new CustomEvent('folio:photo'));
  }

  function toast(msg){
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => t.classList.remove('show'), 4200);
  }

  /* ============================================================
     9. FORMULIER-ACTIES
     ============================================================ */
  function markOwn(){
    if (!state.demo) return;
    state.demo = false;
    const banner = editor.querySelector('.demo-banner');
    if (banner) banner.remove();
  }

  function focusField(path){
    const el = editor.querySelector(`[data-path="${path}"]`);
    if (!el) return;
    el.focus({ preventScroll: true });
    el.scrollIntoView({ block: 'nearest' });
  }

  function focusById(id){
    const el = document.getElementById(id);
    if (!el) return;
    el.focus({ preventScroll: true });
    el.scrollIntoView({ block: 'nearest' });
  }

  function syncCurrentFields(checkbox){
    const path = checkbox.dataset.path || '';
    if (!path.endsWith('.current')) return;
    const endInput = editor.querySelector(`[data-path="${path.replace(/\.current$/, '.end')}"]`);
    if (endInput) endInput.disabled = checkbox.checked;
  }

  function updateField(el){
    setPath(el.dataset.path, el.type === 'checkbox' ? el.checked : el.value);
    if (el.type === 'checkbox') syncCurrentFields(el);
    markOwn();
    scheduleSave();
    renderPreview();
  }

  function syncDesignUI(){
    editor.querySelectorAll('[data-template]').forEach(b => {
      const on = b.dataset.template === state.template;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', String(on));
    });
    editor.querySelectorAll('[data-accent]').forEach(b => {
      const on = b.dataset.accent.toLowerCase() === String(state.accent).toLowerCase();
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', String(on));
    });
    const custom = $('#accentCustom');
    if (custom && isHex(state.accent)) custom.value = state.accent;
  }

  function resetToEmpty(){
    state = emptyState(state.template, state.accent);
    if (saveTimer){ clearTimeout(saveTimer); saveTimer = null; }
    renderEditor({ keepOpen: false });
    renderPreview();
    saveNow();
    focusField('person.name');
  }

  function handleAction(action, index){
    const i = Number.isInteger(index) ? index : Number.NaN;

    switch (action){
      case 'start-own':
        if (!state.demo && !confirm('Clear your current details and start from an empty CV?')) return;
        resetToEmpty();
        toast('Empty CV ready — add your details on the left.');
        break;

      case 'add-exp':
        markOwn();
        state.experience.push(blankExperience());
        renderEditor(); renderPreview(); saveNow();
        focusField(`experience.${state.experience.length - 1}.role`);
        break;
      case 'del-exp':
        if (!Number.isFinite(i)) return;
        markOwn();
        state.experience.splice(i, 1);
        if (!state.experience.length) state.experience.push(blankExperience());
        renderEditor(); renderPreview(); saveNow();
        break;

      case 'add-edu':
        markOwn();
        state.education.push(blankEducation());
        renderEditor(); renderPreview(); saveNow();
        focusField(`education.${state.education.length - 1}.degree`);
        break;
      case 'del-edu':
        if (!Number.isFinite(i)) return;
        markOwn();
        state.education.splice(i, 1);
        if (!state.education.length) state.education.push(blankEducation());
        renderEditor(); renderPreview(); saveNow();
        break;

      case 'add-lang':
        markOwn();
        state.languages.push({ name: '', level: 4 });
        renderEditor(); renderPreview(); saveNow();
        focusField(`languages.${state.languages.length - 1}.name`);
        break;
      case 'del-lang':
        if (!Number.isFinite(i)) return;
        markOwn();
        state.languages.splice(i, 1);
        renderEditor(); renderPreview(); saveNow();
        break;

      case 'add-cert':
        markOwn();
        state.certs.push({ name: '', year: '' });
        renderEditor(); renderPreview(); saveNow();
        focusField(`certs.${state.certs.length - 1}.name`);
        break;
      case 'del-cert':
        if (!Number.isFinite(i)) return;
        markOwn();
        state.certs.splice(i, 1);
        renderEditor(); renderPreview(); saveNow();
        break;

      case 'del-skill':
        if (!Number.isFinite(i)) return;
        markOwn();
        state.skills.splice(i, 1);
        renderEditor(); renderPreview(); saveNow();
        focusById('skillInput');
        break;
      case 'del-tool':
        if (!Number.isFinite(i)) return;
        markOwn();
        state.tools.splice(i, 1);
        renderEditor(); renderPreview(); saveNow();
        focusById('toolInput');
        break;

      case 'pick-photo': {
        const input = $('#photoInput');
        if (input) input.click();
        break;
      }
      case 'clear-photo':
        markOwn();
        state.photo = null;
        renderEditor(); renderPreview(); saveNow();
        toast('Photo removed.');
        break;

      case 'load-demo': {
        if (!state.demo && !confirm('Load sample data? Your current details will be overwritten.')) return;
        const tpl = state.template, acc = state.accent;
        state = clone(DEMO);
        state.template = tpl;
        state.accent = acc;
        renderEditor(); renderPreview(); saveNow();
        toast('Sample data loaded.');
        break;
      }
      case 'reset-all':
        if (confirm('Clear everything and start from an empty CV?')){
          resetToEmpty();
          toast('Empty CV created. Fill in your details.');
        }
        break;

      case 'export-backup':
        exportBackup();
        break;
      case 'import-backup':
        pickBackup();
        break;

      case 'open-pro':
        openPaywall(isPro() ? 'manage' : 'offer');
        break;
    }
  }

  /* ============================================================
     10. PHOTO, BACKUP & IMPORT
     ============================================================ */
  function handlePhoto(file){
    if (!file || !file.type.startsWith('image/')){ toast('Choose an image file.'); return; }
    if (file.size > MAX_PHOTO_BYTES){ toast('That image is too large (max. 25 MB).'); return; }
    const replacing = !!state.photo;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const max = 420;
      const ratio = Math.min(max / img.width, max / img.height, 1);
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.width * ratio));
      canvas.height = Math.max(1, Math.round(img.height * ratio));
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      state.photo = canvas.toDataURL('image/jpeg', .86);
      URL.revokeObjectURL(url);
      markOwn();
      renderEditor(); renderPreview(); saveNow();
      toast(replacing ? 'Profile photo updated.' : 'Profile photo added.');
    };
    img.onerror = () => { URL.revokeObjectURL(url); toast('That image could not be read.'); };
    img.src = url;
  }

  function exportBackup(){
    const payload = { app: 'folio', version: 2, exportedAt: new Date().toISOString(), state };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `folio-cv-${slugify(state.person.name)}-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    toast('Backup downloaded.');
  }

  function importBackupFile(file){
    if (file.size > 6 * 1024 * 1024){ toast('That file is too large (max. 6 MB).'); return; }
    const reader = new FileReader();
    reader.onload = () => {
      let parsed;
      try {
        parsed = JSON.parse(String(reader.result));
      } catch (err){
        toast('That is not a valid backup file.');
        return;
      }
      const source = parsed && (parsed.app === 'folio' || parsed.app === 'cv-studio') && parsed.state ? parsed.state : parsed;
      if (!source || typeof source !== 'object' || !source.person || typeof source.person !== 'object'){
        toast('That is not a valid Folio backup.');
        return;
      }
      if (!confirm('Load this backup? Your current details will be overwritten.')) return;
      state = normalizeState(source, { demo: false });
      enforcePlan();
      renderEditor({ keepOpen: false });
      renderPreview();
      saveNow();
      toast('Backup loaded.');
    };
    reader.onerror = () => toast('The file could not be read.');
    reader.readAsText(file);
  }

  function pickBackup(){
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/json,.json';
    input.style.display = 'none';
    document.body.appendChild(input);
    input.addEventListener('change', () => {
      if (input.files && input.files[0]) importBackupFile(input.files[0]);
      input.remove();
    });
    input.click();
  }

  /* ============================================================
     11. EVENT HANDLERS
     ============================================================ */
  editor.addEventListener('input', e => {
    const el = e.target.closest('[data-path]');
    if (el && el.tagName !== 'SELECT' && el.type !== 'checkbox' && el.type !== 'file'){
      updateField(el);
    }
    if (e.target.id === 'accentCustom'){
      if (!isPro()){ openPaywall('offer'); return; }
      state.accent = e.target.value.toLowerCase();
      syncDesignUI();
      scheduleSave();
      renderPreview();
    }
  });

  editor.addEventListener('change', e => {
    if (e.target.id === 'photoInput'){
      if (e.target.files && e.target.files[0]) handlePhoto(e.target.files[0]);
      return;
    }
    if (e.target.id === 'accentCustom') return;
    const el = e.target.closest('[data-path]');
    if (el && (el.tagName === 'SELECT' || el.type === 'checkbox')) updateField(el);
  });

  editor.addEventListener('click', e => {
    const tpl = e.target.closest('[data-template]');
    if (tpl){
      const id = tpl.dataset.template;
      if (!TEMPLATES.includes(id)) return;
      if (isLocked(id)){
        pendingTemplate = id;
        openPaywall('offer');
        return;
      }
      state.template = id;
      syncDesignUI();
      scheduleSave();
      renderPreview();
      return;
    }

    const sw = e.target.closest('[data-accent]');
    if (sw){
      if (sw.dataset.accentLocked === '1' && !isPro()){
        openPaywall('offer');
        return;
      }
      state.accent = sw.dataset.accent;
      syncDesignUI();
      scheduleSave();
      renderPreview();
      return;
    }

    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    handleAction(btn.dataset.action, btn.dataset.index === undefined ? undefined : Number(btn.dataset.index));
  });

  // Chips: Enter/comma/semicolon adds; Backspace on an empty input pops the last one.
  editor.addEventListener('keydown', e => {
    const target = e.target;
    if (target.id !== 'skillInput' && target.id !== 'toolInput') return;
    const key = target.id === 'skillInput' ? 'skills' : 'tools';

    if (e.key === 'Enter' || e.key === ',' || e.key === ';'){
      e.preventDefault();
      const value = target.value.replace(/[,;]/g, '').trim().slice(0, 80);
      if (!value) return;
      if (state[key].some(s => s.toLowerCase() === value.toLowerCase())){
        target.value = '';
        return;
      }
      if (state[key].length >= 30){
        toast('Maximum 30 items per list.');
        return;
      }
      markOwn();
      state[key].push(value);
      renderEditor(); renderPreview(); saveNow();
      focusById(target.id);
    } else if (e.key === 'Backspace' && target.value === '' && state[key].length){
      e.preventDefault();
      markOwn();
      state[key].pop();
      renderEditor(); renderPreview(); saveNow();
      focusById(target.id);
    }
  });

  /* ============================================================
     12. PRO / PAYWALL
     ============================================================ */
  function syncProUI(){
    const on = isPro();
    document.body.classList.toggle('is-pro', on);
    const btn = $('#upgradeBtn');
    const label = $('#upgradeLabel');
    if (btn && label){
      btn.hidden = staticFree;
      btn.classList.toggle('is-pro', on);
      label.textContent = staticFree ? 'All features free' : on ? 'Pro active' : 'Unlock Pro — ' + PRO_PRICE;
      btn.title = on ? 'Manage Pro' : 'Unlock all templates for ' + PRO_PRICE + ' once';
    }
    const pill = $('#planPill');
    if (pill){
      pill.textContent = on ? 'Pro · no watermark' : 'Free · 3 templates';
      pill.classList.toggle('pro', on);
    }
  }

  function enforcePlan(){
    let changed = false;
    if (!isPro()){
      if (isProTemplate(state.template)){ state.template = 'premium'; changed = true; }
      if (String(state.accent || '').toLowerCase() !== DEFAULT_ACCENT){ state.accent = DEFAULT_ACCENT; changed = true; }
    }
    return changed;
  }

  function formatIban(iban){
    return String(iban || '').replace(/(.{4})/g, '$1 ').trim();
  }

  async function copyText(value, okMessage){
    let copied = false;
    try {
      if (navigator.clipboard && window.isSecureContext){
        await navigator.clipboard.writeText(value);
        copied = true;
      }
    } catch (err){ /* fall back to execCommand below */ }
    if (!copied){
      try {
        const ta = document.createElement('textarea');
        ta.value = value;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.top = '-1000px';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        copied = document.execCommand('copy');
        ta.remove();
      } catch (err){ copied = false; }
    }
    toast(copied ? okMessage : 'Copy failed — select the text and copy it manually.');
  }

  async function appApi(path, options = {}){
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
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

  function revolutDetails(){
    const checkout = payState.checkout || {};
    const billing = (payState.billing && payState.billing.revolut) || {};
    const rawLink = String(checkout.url || checkout.link || billing.link || REVOLUT_FALLBACK.link || '').trim();
    const iban = String(checkout.iban || billing.iban || REVOLUT_FALLBACK.iban || '').replace(/\s+/g, '').toUpperCase();
    return {
      bank: checkout.bank || billing.bank || REVOLUT_FALLBACK.bank,
      holder: checkout.holder || billing.holder || REVOLUT_FALLBACK.holder,
      iban,
      ibanPretty: formatIban(iban),
      link: /^https:\/\//i.test(rawLink) ? rawLink : '',
      amountLabel: checkout.amountLabel || billing.label || PRO_PRICE,
      reference: String(checkout.reference || (payState.currentPayment && payState.currentPayment.reference) || '').trim()
    };
  }

  async function loadBilling(force){
    if (!authUser) return null;
    if (payState.billing && !force) return payState.billing;
    const res = await appApi('/api/billing');
    if (res.ok && res.data){
      payState.billing = res.data;
      return res.data;
    }
    return payState.billing;
  }

  function paymentByStatus(status){
    const list = payState.billing && Array.isArray(payState.billing.payments) ? payState.billing.payments : [];
    return list.find(p => p && p.status === status) || null;
  }

  function shortDate(iso){
    const d = new Date(iso || '');
    return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  function ensureProBundle(){
    if (proBundle) return Promise.resolve(proBundle);
    if (proBundlePromise) return proBundlePromise;
    if (window.FolioProBundle && window.FolioProBundle.templates && typeof window.FolioProBundle.templates === 'object'){
      proBundle = window.FolioProBundle.templates;
      return Promise.resolve(proBundle);
    }
    const userId = authUser && authUser.id;
    const stillValid = () => !!(staticFree || serverFree || (isPro() && authUser && authUser.id === userId));
    let promise = null;
    promise = new Promise(resolve => {
      const script = document.createElement('script');
      script.src = (staticFree || serverFree || proBundleSource !== 'server' || !serverGated) ? STATIC_PRO_BUNDLE : '/api/pro/bundle.js';
      script.async = true;
      script.onload = () => {
        if (script.isConnected) script.remove();
        const bundle = window.FolioProBundle;
        const templates = bundle && bundle.templates && typeof bundle.templates === 'object' ? bundle.templates : null;
        if (!stillValid() || !templates){
          try { delete window.FolioProBundle; } catch (err){ window.FolioProBundle = undefined; }
          resolve(null);
          return;
        }
        resolve(templates);
      };
      script.onerror = () => {
        if (script.isConnected) script.remove();
        try { delete window.FolioProBundle; } catch (err){ window.FolioProBundle = undefined; }
        resolve(null);
      };
      document.head.appendChild(script);
    }).then(templates => {
      if (!stillValid()){
        if (proBundlePromise === promise) proBundlePromise = null;
        return null;
      }
      proBundle = templates || null;
      if (proBundlePromise === promise) proBundlePromise = null;
      return proBundle;
    });
    proBundlePromise = promise;
    return promise;
  }

  async function applyAuthUser(user){
    const generation = ++authGeneration;
    const next = user && typeof user === 'object' && user.id != null ? user : null;
    const wasPro = isPro();
    authUser = next;
    const nowPro = isPro();
    let changed = false;

    if (nowPro){
      const templates = await ensureProBundle();
      if (generation !== authGeneration) return;
      if (!templates) toast('Pro templates could not be loaded. Refresh the page and try again.');
    } else {
      proBundle = null;
      proBundlePromise = null;
      successTemplate = null;
      try { delete window.FolioProBundle; } catch (err){ window.FolioProBundle = undefined; }
    }

    if (!nowPro) changed = enforcePlan();
    if (nowPro && pendingTemplate && TEMPLATES.includes(pendingTemplate) && !isLocked(pendingTemplate)){
      state.template = pendingTemplate;
      successTemplate = pendingTemplate;
      pendingTemplate = null;
      changed = true;
    }

    syncProUI();
    /* A second applyAuthUser can land while the first is awaiting the template
       bundle; that one bails on the generation check, so the plan change never
       reached the DOM. Repair it here instead of trusting the transition flag. */
    const staleGate = nowPro && !!editor.querySelector('.tpl.locked');
    if (wasPro !== nowPro || changed || staleGate){
      renderEditor();
      renderPreview();
      if (changed) saveNow();
    } else {
      syncDesignUI();
      renderPreview();
    }

    if (resumePaywall && next){
      resumePaywall = false;
      if (payModal.classList.contains('open')) renderPaywall();
      else openPaywall(nowPro ? 'manage' : 'offer');
    }
    if (payModal.classList.contains('open')){
      if (!next){
        payView = 'offer';
        payState.checkout = null;
        payState.currentPayment = null;
      } else if (isPro() && ['offer', 'checkout', 'submitted'].includes(payView)){
        payView = 'success';
      } else if (payView === 'manage' && !isPro()){
        payView = 'offer';
      }
      renderPaywall();
    }
  }

  async function refreshCurrentUser(){
    const auth = window.FolioAuth;
    if (!auth || typeof auth.refresh !== 'function') return null;
    let user = null;
    try { user = await auth.refresh(); } catch (err){ user = null; }
    if (!user && typeof auth.currentUser === 'function') user = auth.currentUser();
    await applyAuthUser(user);
    return user;
  }

  function goLogin(mode){
    if (!window.FolioAuth || typeof window.FolioAuth.open !== 'function') return;
    resumePaywall = true;
    const keep = pendingTemplate;
    closePaywall();
    pendingTemplate = keep;
    window.FolioAuth.open(mode || 'login');
  }

  function paywallOfferHTML(){
    const signedIn = !!authUser;
    const pay = revolutDetails();
    const primary = signedIn
      ? `<button type="button" class="btn btn-gold btn-block" data-pay="checkout" data-autofocus>Continue to Revolut payment — ${esc(pay.amountLabel)}</button>`
      : `<button type="button" class="btn btn-gold btn-block" data-pay="login" data-autofocus>Log in or create a free account to upgrade</button>`;
    return `<button type="button" class="modal-x" data-close-pay aria-label="Close">&times;</button>
      <div class="pay-head">
        <span class="pay-kicker">${ICONS.crown} Folio Pro</span>
        <h2 id="payTitle">Unlock all 10 templates</h2>
        <p>One payment, tied to your Folio account — sign in anywhere and Pro follows you.</p>
      </div>
      <ul class="pay-list">
        <li>${ICONS.check}<span><b>All 10 templates</b> — Modern, Bold, Minimal, Elegant, Tech, Executive and Creative included.</span></li>
        <li>${ICONS.check}<span><b>Watermark-free PDFs</b> — a clean export, ready to send.</span></li>
        <li>${ICONS.check}<span><b>Every accent colour</b> — tune each template to your style.</span></li>
        <li>${ICONS.check}<span><b>${esc(pay.amountLabel)} once</b> — no subscription, no renewals.</span></li>
      </ul>
      <div class="pay-price-row">
        <span class="pay-price">${esc(pay.amountLabel)}</span>
        <span class="pay-price-note">one-time · no subscription</span>
      </div>
      ${primary}
      <p class="pay-note">${signedIn
        ? '<b>One-time payment.</b> Pay ' + esc(pay.amountLabel) + ' through Revolut, then click “I have paid — submit for approval”. An admin verifies the transfer and activates Pro on your account — usually within one business day.'
        : '<b>Account required.</b> Pro is tied to your Folio account so it follows you across devices. Create a free account first; no card needed for Free.'}</p>
      ${payState.error ? `<p class="pay-error" id="payError" role="alert">${esc(payState.error)}</p>` : ''}`;
  }

  function paywallCheckoutHTML(){
    const pay = revolutDetails();
    const ref = pay.reference;
    if (!ref){
      return `<button type="button" class="modal-x" data-close-pay aria-label="Close">&times;</button>
        <button type="button" class="pay-back" data-pay="offer">← Back</button>
        <div class="pay-head">
          <span class="pay-kicker">${ICONS.crown} Revolut payment</span>
          <h2 id="payTitle">Payment request expired</h2>
          <p>Start a fresh Revolut payment request from the offer.</p>
        </div>
        <button type="button" class="btn btn-gold btn-block" data-pay="offer" data-autofocus>Back to the offer</button>`;
    }
    const linkButton = pay.link
      ? `<a class="btn btn-gold btn-block" href="${esc(pay.link)}" target="_blank" rel="noopener" data-autofocus>Open Revolut payment page — ${esc(pay.amountLabel)}</a>`
      : '';
    const transferBlock = pay.iban ? `
      <div class="pay-transfer" aria-label="Revolut transfer details">
        <div class="pay-transfer-row"><span>Bank</span><b>${esc(pay.bank)}</b></div>
        ${pay.holder ? `<div class="pay-transfer-row"><span>Name</span><b>${esc(pay.holder)}</b></div>` : ''}
        <div class="pay-transfer-row"><span>IBAN</span><b class="pay-mono" id="payIban">${esc(pay.ibanPretty)}</b><button type="button" class="pay-copy" data-copy="iban" aria-label="Copy IBAN">Copy</button></div>
        <div class="pay-transfer-row"><span>Amount</span><b>${esc(pay.amountLabel)}</b></div>
        <div class="pay-transfer-row"><span>Reference</span><b class="pay-mono" id="payRef">${esc(ref)}</b><button type="button" class="pay-copy" data-copy="ref" aria-label="Copy payment reference">Copy</button></div>
      </div>` : '';
    return `<button type="button" class="modal-x" data-close-pay aria-label="Close">&times;</button>
      <button type="button" class="pay-back" data-pay="offer">← Back</button>
      <div class="pay-head">
        <span class="pay-kicker">${ICONS.crown} Revolut payment</span>
        <h2 id="payTitle">Pay ${esc(pay.amountLabel)} with Revolut</h2>
        <p>Pay on the Revolut page or transfer to the IBAN. Use the reference so the admin can match your payment.</p>
      </div>
      <div class="pay-order">
        <div><b>Folio Pro</b><span>One-time account unlock · manual approval</span></div>
        <b>${esc(pay.amountLabel)}</b>
      </div>
      ${linkButton}
      ${pay.link ? `<p class="pay-link-hint">Enter <b>${esc(pay.amountLabel)}</b> on the Revolut page and keep the reference <b>${esc(ref)}</b>.</p>` : ''}
      ${linkButton && transferBlock ? '<div class="pay-or"><span>or transfer by bank</span></div>' : ''}
      ${transferBlock}
      <form class="pay-code" id="payConfirmForm">
        <label for="payPayerName">Name on the Revolut payment <span style="text-transform:none;letter-spacing:0;font-weight:400;">(optional)</span></label>
        <div class="pay-code-row"><input id="payPayerName" type="text" autocomplete="name" maxlength="80" placeholder="Name shown on the transfer" style="text-transform:none;letter-spacing:0;"></div>
        <label for="payNote" style="margin-top:10px;">Note for the admin <span style="text-transform:none;letter-spacing:0;font-weight:400;">(optional)</span></label>
        <div class="pay-code-row"><input id="payNote" type="text" maxlength="300" placeholder="Anything that helps match your payment" style="text-transform:none;letter-spacing:0;"></div>
        <p class="pay-error" id="payError" role="alert"${payState.error ? '' : ' hidden'}>${esc(payState.error || '')}</p>
        <button type="submit" class="btn btn-ink btn-block" style="margin-top:10px;">I have paid — submit for approval</button>
      </form>
      <div class="pay-alt"><button type="button" class="link-btn" data-pay="cancel">Cancel this payment request</button></div>
      <p class="pay-note"><b>Manual approval.</b> Pro activates on <b>${authUser ? esc(authUser.email) : 'your account'}</b> after an admin verifies the Revolut payment. Keep the reference <b>${esc(ref)}</b>.</p>`;
  }

  function paywallSubmittedHTML(){
    const pay = revolutDetails();
    const ref = pay.reference || '—';
    const payment = payState.currentPayment || {};
    return `<button type="button" class="modal-x" data-close-pay aria-label="Close">&times;</button>
      <div class="pay-head">
        <span class="pay-kicker">${ICONS.crown} Folio Pro</span>
        <h2 id="payTitle">Payment submitted</h2>
        <p>Your Revolut payment is waiting for admin approval. Pro switches on for your account as soon as it is verified.</p>
      </div>
      <div class="pay-order">
        <div><b>Folio Pro</b><span>${esc(payment.status === 'submitted' ? 'Awaiting approval' : (payment.status || 'Submitted'))}</span></div>
        <b>${esc(pay.amountLabel)}</b>
      </div>
      <div class="pay-transfer" aria-label="Payment status">
        <div class="pay-transfer-row"><span>Account</span><b>${authUser ? esc(authUser.email) : '—'}</b></div>
        <div class="pay-transfer-row"><span>Reference</span><b class="pay-mono">${esc(ref)}</b><button type="button" class="pay-copy" data-copy="ref" aria-label="Copy payment reference">Copy</button></div>
        <div class="pay-transfer-row"><span>Status</span><b>Awaiting approval</b></div>
        <div class="pay-transfer-row"><span>Amount</span><b>${esc(pay.amountLabel)}</b></div>
      </div>
      <p class="pay-note"><b>What happens next?</b> An admin checks the Revolut transfer against reference <b>${esc(ref)}</b>. When it matches, Pro unlocks on your account. This is usually within one business day.</p>
      <button type="button" class="btn btn-gold btn-block" data-pay="refresh" data-autofocus>Refresh status</button>
      <div class="pay-alt"><button type="button" class="link-btn" data-pay="done">Close</button></div>`;
  }

  function paywallSuccessHTML(){
    const tplId = pendingTemplate || successTemplate;
    const tplName = tplId ? (TEMPLATE_META.find(t => t.id === tplId) || {}).name : '';
    return `<button type="button" class="modal-x" data-close-pay aria-label="Close">&times;</button>
      <div class="pay-success">
        <span class="pay-success-icon">${ICONS.check}</span>
        <h2 id="payTitle">Pro is active</h2>
        <p>All 10 templates, every accent and watermark-free PDFs are unlocked${authUser ? ` on <b>${esc(authUser.email)}</b>` : ''}.${tplName ? ` The <b>${esc(tplName)}</b> template is ready for you.` : ''}</p>
        <button type="button" class="btn btn-gold btn-block" data-pay="done" data-autofocus>${tplName ? 'Open this template' : 'Start building'}</button>
        <div class="pay-alt"><button type="button" class="link-btn" data-pay="receipt">Download receipt</button></div>
      </div>`;
  }

  function paywallManageHTML(){
    const payments = payState.billing && Array.isArray(payState.billing.payments) ? payState.billing.payments : [];
    const paid = payments.find(p => p && p.status === 'paid') || null;
    const approved = paid ? shortDate(paid.paidAt) : '';
    return `<button type="button" class="modal-x" data-close-pay aria-label="Close">&times;</button>
      <div class="pay-head">
        <span class="pay-kicker">${ICONS.crown} Folio Pro</span>
        <h2 id="payTitle">Pro is active</h2>
        <p>All 10 templates, every accent and watermark-free PDFs are unlocked on your account.</p>
      </div>
      <ul class="pay-list">
        <li>${ICONS.check}<span><b>10 of 10 templates</b> available in the editor.</span></li>
        <li>${ICONS.check}<span><b>Watermark-free PDFs</b> on every template.</span></li>
        <li>${ICONS.check}<span><b>Lifetime access</b> — one-time payment, no renewals.</span></li>
      </ul>
      <div class="pay-transfer" aria-label="Pro details">
        <div class="pay-transfer-row"><span>Plan</span><b>Folio Pro · lifetime</b></div>
        ${authUser ? `<div class="pay-transfer-row"><span>Account</span><b>${esc(authUser.email)}</b></div>` : ''}
        ${paid ? `<div class="pay-transfer-row"><span>Approved</span><b>${esc(approved || 'Yes')}</b></div>` : '<div class="pay-transfer-row"><span>Access</span><b>Granted by admin</b></div>'}
        ${paid && paid.reference ? `<div class="pay-transfer-row"><span>Reference</span><b class="pay-mono">${esc(paid.reference)}</b></div>` : ''}
      </div>
      <button type="button" class="btn btn-gold btn-block" data-pay="done" data-autofocus>Start building</button>
      ${paid ? '<div class="pay-alt"><button type="button" class="link-btn" data-pay="receipt">Download receipt</button></div>' : ''}`;
  }

  function renderPaywall(){
    if (payView === 'manage' && !isPro()) payView = 'offer';
    if (payView === 'success' && !isPro()) payView = 'offer';
    if (payView === 'checkout' && !payState.checkout) payView = 'offer';
    if (payView === 'submitted' && !payState.checkout && !payState.currentPayment) payView = 'offer';
    const html = payView === 'checkout' ? paywallCheckoutHTML()
      : payView === 'submitted' ? paywallSubmittedHTML()
      : payView === 'success' ? paywallSuccessHTML()
      : payView === 'manage' ? paywallManageHTML()
      : paywallOfferHTML();
    const body = $('#payBody');
    if (body) body.innerHTML = html;
    const card = payModal.querySelector('.pay-card');
    if (card) card.scrollTop = 0;
    if (payView === 'submitted' && authUser && payModal.classList.contains('open')) startPayPolling();
    else stopPayPolling();
  }

  function focusPaywall(){
    const target = payModal.querySelector('[data-autofocus]') || payModal.querySelector('button, input');
    if (target) target.focus({ preventScroll: true });
  }

  function openPaywall(view){
    if (staticFree){
      toast('Everything is free on this site — no payment needed.');
      return;
    }
    if (serverFree){
      if (!authUser){
        toast('Create a free account to unlock all 10 templates.');
        if (window.FolioAuth && window.FolioAuth.open) window.FolioAuth.open('register');
      } else {
        toast('Everything is already unlocked on your account.');
      }
      return;
    }
    payState.error = '';
    payView = view || (isPro() ? 'manage' : 'offer');
    if (!authUser && payView !== 'offer') payView = 'offer';
    renderPaywall();
    lastPayFocus = document.activeElement;
    payModal.inert = false;
    payModal.classList.add('open');
    payModal.setAttribute('aria-hidden', 'false');
    focusPaywall();
    if (isPro() && payView === 'manage'){
      loadBilling(true).then(() => {
        if (payModal.classList.contains('open') && payView === 'manage') renderPaywall();
      });
    } else if (authUser && !payState.billing){
      loadBilling(false).then(() => {
        if (payModal.classList.contains('open') && payView === 'submitted') renderPaywall();
      });
    }
  }

  function closePaywall(){
    stopPayPolling();
    payModal.classList.remove('open');
    payModal.setAttribute('aria-hidden', 'true');
    payModal.inert = true;
    payState.error = '';
    if (pendingTemplate && isPro() && !isLocked(pendingTemplate)){
      state.template = pendingTemplate;
      pendingTemplate = null;
      markOwn(); syncDesignUI(); renderEditor(); renderPreview(); saveNow();
    }
    pendingTemplate = null;
    successTemplate = null;
    if (lastPayFocus && typeof lastPayFocus.focus === 'function' && lastPayFocus.isConnected) lastPayFocus.focus();
    lastPayFocus = null;
  }

  function showPayError(msg){
    const err = $('#payError');
    if (err){
      err.textContent = msg;
      err.hidden = false;
      return;
    }
    if (msg) toast(msg);
  }

  async function beginCheckout(){
    if (!authUser){ goLogin('login'); return; }
    if (isPro()){ payView = 'manage'; renderPaywall(); focusPaywall(); return; }
    payState.error = '';
    const btn = payModal.querySelector('[data-pay="checkout"]');
    if (btn){ btn.disabled = true; btn.textContent = 'Opening Revolut…'; }
    const res = await appApi('/api/billing/revolut/start', { method: 'POST', body: {} });
    if (!res.ok){
      if (res.status === 401){ applyAuthUser(null); goLogin('login'); return; }
      if (res.data.code === 'awaiting_approval'){
        payState.checkout = { reference: res.data.reference };
        payState.currentPayment = { reference: res.data.reference, status: 'submitted' };
        payView = 'submitted';
        renderPaywall();
        focusPaywall();
        return;
      }
      if (res.data.code === 'already_pro'){
        await refreshCurrentUser();
        payView = 'manage';
        renderPaywall();
        focusPaywall();
        return;
      }
      payState.error = res.data.error || 'Could not start the Revolut payment. Try again.';
      payView = 'offer';
      renderPaywall();
      showPayError(payState.error);
      return;
    }
    payState.checkout = res.data;
    payState.currentPayment = res.data.payment || { reference: res.data.reference, status: 'pending' };
    payState.error = '';
    payView = 'checkout';
    renderPaywall();
    focusPaywall();
  }

  async function confirmPayment(form){
    if (!authUser){ goLogin('login'); return; }
    const btn = form.querySelector('button[type="submit"]');
    if (btn && btn.disabled) return;
    const ref = (payState.checkout && payState.checkout.reference) || '';
    if (!ref){ showPayError('Start a new Revolut payment first.'); return; }
    const payerName = ($('#payPayerName') && $('#payPayerName').value.trim()) || '';
    const note = ($('#payNote') && $('#payNote').value.trim()) || '';
    if (btn){ btn.disabled = true; btn.textContent = 'Submitting…'; }
    const res = await appApi('/api/billing/revolut/confirm', { method: 'POST', body: { reference: ref, payerName, note } });
    if (!res.ok){
      if (res.status === 401){ applyAuthUser(null); goLogin('login'); return; }
      if (res.data.code === 'awaiting_approval'){
        payState.currentPayment = { reference: ref, status: 'submitted' };
        payView = 'submitted';
        renderPaywall();
        focusPaywall();
        return;
      }
      if (res.data.code === 'already_pro'){
        await refreshCurrentUser();
        payState.completed = true;
        payView = 'success';
        renderPaywall();
        focusPaywall();
        return;
      }
      showPayError(res.data.error || 'Could not submit the payment. Try again.');
      if (btn && btn.isConnected){ btn.disabled = false; btn.textContent = 'I have paid — submit for approval'; }
      return;
    }
    if (res.data.user && res.data.user.plan === 'pro'){
      await refreshCurrentUser();
      payState.completed = true;
      payView = 'success';
      renderPaywall();
      focusPaywall();
      toast('Pro is active — your account is unlocked.');
      return;
    }
    payState.currentPayment = res.data.payment || { reference: ref, status: 'submitted' };
    payView = 'submitted';
    renderPaywall();
    focusPaywall();
    toast('Payment submitted — waiting for approval.');
  }

  async function refreshPaymentStatus(){
    const btn = payModal.querySelector('[data-pay="refresh"]');
    if (btn){ btn.disabled = true; btn.textContent = 'Checking…'; }
    await loadBilling(true);
    let user = authUser;
    const auth = window.FolioAuth;
    if (auth && typeof auth.refresh === 'function'){
      try { user = await auth.refresh(); } catch (err){ user = authUser; }
    }
    await applyAuthUser(user || (auth && typeof auth.currentUser === 'function' ? auth.currentUser() : authUser));
    if (isPro()){
      payState.completed = true;
      payView = 'success';
      renderPaywall();
      focusPaywall();
      return;
    }
    const submitted = paymentByStatus('submitted');
    if (submitted){
      payState.error = '';
      payState.currentPayment = submitted;
      payState.checkout = { reference: submitted.reference };
      payView = 'submitted';
      renderPaywall();
      focusPaywall();
      toast('Still waiting for approval.');
      return;
    }
    const canceled = paymentByStatus('canceled');
    const paid = paymentByStatus('paid');
    payState.checkout = null;
    payState.currentPayment = null;
    payView = 'offer';
    if (canceled){
      payState.error = 'That payment was cancelled or rejected. Start a new Revolut payment when you are ready.';
    } else if (paid){
      payState.error = 'Pro is not active on this account. If you already paid, an admin can restore Pro — or start a new payment request.';
    } else {
      payState.error = 'No payment request is waiting for approval. Start a new Revolut payment when you are ready.';
    }
    renderPaywall();
    focusPaywall();
  }

  /* Approval happens on the admin's side, so the buyer's tab keeps asking.
     One cheap /api/auth/me every 20s beats "click refresh and hope". */
  function startPayPolling(){
    if (payPoll || !authUser) return;
    payPoll = setInterval(pollActivation, 20000);
  }

  function stopPayPolling(){
    if (!payPoll) return;
    clearInterval(payPoll);
    payPoll = null;
  }

  async function pollActivation(){
    if (!payModal.classList.contains('open') || payView !== 'submitted' || !authUser){
      stopPayPolling();
      return;
    }
    if (document.visibilityState !== 'visible') return;
    const res = await appApi('/api/auth/me');
    if (!res.ok || !res.data.user || res.data.user.plan !== 'pro') return;
    stopPayPolling();
    await refreshCurrentUser();
    payState.completed = true;
    payView = 'success';
    renderPaywall();
    focusPaywall();
    toast('Pro is active — your account is unlocked.');
  }

  /* A plain printable receipt: no PDF library, no server round-trip, the
     browser's own "Save as PDF" does the rest. */
  function openReceipt(payment){
    const pay = revolutDetails();
    const amount = payment.amountLabel || pay.amountLabel;
    const issued = payment.paidAt || payment.updatedAt || payment.createdAt || new Date().toISOString();
    const buyerName = (authUser && authUser.name) || '—';
    const buyerEmail = (authUser && authUser.email) || (payment.userEmail || '—');
    const rows = [
      ['Receipt number', payment.reference || '—'],
      ['Issued', shortDate(issued) || '—'],
      ['Buyer', buyerName],
      ['Email', buyerEmail],
      ['Product', 'Folio Pro — lifetime access, one-time payment'],
      ['Payment method', 'Revolut or bank transfer'],
      ['Status', 'Paid'],
      ['Amount', amount]
    ];
    const html = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<title>Folio receipt ${payment.reference || ''}</title>
<style>
  @page { size: A4; margin: 18mm; }
  * { box-sizing: border-box; }
  body { margin: 0; font: 15px/1.55 -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; color: #101828; background: #fff; }
  .sheet { max-width: 720px; margin: 0 auto; padding: 32px 28px; }
  header { display: flex; justify-content: space-between; align-items: flex-start; gap: 24px; border-bottom: 2px solid #c8a15a; padding-bottom: 18px; }
  h1 { margin: 0; font-size: 22px; letter-spacing: .02em; }
  .muted { color: #667085; font-size: 13px; margin: 4px 0 0; }
  .brand { font-weight: 700; font-size: 18px; letter-spacing: .14em; text-transform: uppercase; color: #0d1b33; }
  .total { font-size: 26px; font-weight: 700; text-align: right; }
  table { width: 100%; border-collapse: collapse; margin: 26px 0 0; }
  th, td { text-align: left; padding: 9px 0; border-bottom: 1px solid #e6e3da; vertical-align: top; }
  th { width: 38%; font-weight: 500; color: #667085; font-size: 13px; text-transform: uppercase; letter-spacing: .08em; }
  td { font-weight: 600; }
  .note { margin-top: 26px; font-size: 13px; color: #667085; line-height: 1.6; }
  .foot { margin-top: 30px; padding-top: 16px; border-top: 1px solid #e6e3da; font-size: 12px; color: #667085; display: flex; justify-content: space-between; gap: 18px; }
  .mono { font-family: var(--mono); }
  @media print { .sheet { padding: 0; } }
</style></head><body><div class="sheet">
  <header>
    <div>
      <div class="brand">Folio</div>
      <p class="muted">CV builder · folio-cv-builder.netlify.app</p>
    </div>
    <div>
      <div class="total">${amount}</div>
      <p class="muted" style="text-align:right">Paid in full</p>
    </div>
  </header>
  <h1 style="margin-top:26px;font-size:17px">Receipt</h1>
  <table>${rows.map(([k, v]) => `<tr><th>${k}</th><td>${String(v).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]))}</td></tr>`).join('')}</table>
  <p class="note">One-time payment for Folio Pro. No subscription, no renewal, no further charges. This receipt covers lifetime access to all ten templates, every accent colour and watermark-free PDF exports on the account above.</p>
  <div class="foot">
    <span>Seller: Vince d · Revolut<br>IBAN <span class="mono">${pay.ibanPretty || pay.iban || '—'}</span></span>
    <span style="text-align:right">Keep this receipt for your records.<br>One payment — no subscription, no renewal.</span>
  </div>
</div></body></html>`;
    const win = window.open('', '_blank');
    if (!win){
      toast('Allow pop-ups to open the receipt.');
      return;
    }
    win.document.open();
    win.document.write(html);
    win.document.close();
    win.focus();
    setTimeout(() => { try { win.print(); } catch (err){ /* user can print from the tab */ } }, 300);
  }

  async function cancelPayment(){
    const ref = (payState.checkout && payState.checkout.reference) || '';
    if (!ref){ payView = 'offer'; renderPaywall(); return; }
    const btn = payModal.querySelector('[data-pay="cancel"]');
    if (btn){ btn.disabled = true; btn.textContent = 'Cancelling…'; }
    const res = await appApi('/api/billing/revolut/cancel', { method: 'POST', body: { reference: ref } });
    if (!res.ok){
      if (res.status === 401){ applyAuthUser(null); goLogin('login'); return; }
      showPayError(res.data.error || 'Could not cancel this payment.');
      if (btn && btn.isConnected){ btn.disabled = false; btn.textContent = 'Cancel this payment request'; }
      return;
    }
    payState.checkout = null;
    payState.currentPayment = null;
    payState.error = 'Payment request cancelled. You can start a new one.';
    payView = 'offer';
    renderPaywall();
    focusPaywall();
  }

  payModal.addEventListener('click', async e => {
    if (e.target.closest('[data-close-pay]')){ closePaywall(); return; }

    const copy = e.target.closest('[data-copy]');
    if (copy){
      const pay = revolutDetails();
      if (copy.dataset.copy === 'iban' && pay.iban) copyText(pay.iban, 'IBAN copied.');
      else if (copy.dataset.copy === 'ref' && pay.reference) copyText(pay.reference, 'Payment reference copied.');
      return;
    }

    const act = e.target.closest('[data-pay]');
    if (!act) return;
    const step = act.dataset.pay;

    if (step === 'login'){ goLogin('login'); return; }
    if (step === 'checkout'){ beginCheckout(); return; }
    if (step === 'offer'){ payState.error = ''; payView = 'offer'; renderPaywall(); focusPaywall(); return; }
    if (step === 'refresh'){ refreshPaymentStatus(); return; }
    if (step === 'cancel'){ cancelPayment(); return; }
    if (step === 'receipt'){
      const known = paymentByStatus('paid');
      if (known){ openReceipt(known); return; }
      act.disabled = true;
      await loadBilling(true);
      const fresh = paymentByStatus('paid') || payState.currentPayment || {};
      act.disabled = false;
      openReceipt(fresh);
      return;
    }
    if (step === 'done'){ closePaywall(); return; }
  });

  payModal.addEventListener('submit', e => {
    if (e.target.id !== 'payConfirmForm') return;
    e.preventDefault();
    confirmPayment(e.target);
  });

  $('#upgradeBtn').addEventListener('click', () => {
    openPaywall(isPro() ? 'manage' : 'offer');
  });

  /* ============================================================
     13. TOPBAR, PRINT & MOBIEL
     ============================================================ */
  function openPrintModal(){
    renderPreview();
    const pages = pageCount();
    const status = $('#printStatus');
    status.textContent = pages > 1
      ? `Heads up: your CV is ${pages} pages long. Trim it to fit one A4.`
      : 'Your CV fits on one A4 page.';
    status.classList.toggle('warn', pages > 1);

    const note = $('#printFreeNote');
    if (note){
      if (isPro()){
        note.classList.add('is-pro');
        note.innerHTML = (serverFree || staticFree)
          ? 'Your PDF prints without a watermark.'
          : 'Pro active — your PDF prints without a watermark.';
      } else {
        note.classList.remove('is-pro');
        note.innerHTML = (serverFree || staticFree)
          ? 'Free version: your PDF gets a small footer watermark.'
          : 'Free version: your PDF gets a small footer watermark. <button type="button" class="link-btn" id="printUpgrade">Unlock Pro for a clean PDF (' + PRO_PRICE + ' once)</button>.';
      }
    }

    lastFocus = document.activeElement;
    printModal.inert = false;
    printModal.classList.add('open');
    printModal.setAttribute('aria-hidden', 'false');
    $('#confirmPrint').focus();
  }

  function closePrintModal(){
    printModal.classList.remove('open');
    printModal.setAttribute('aria-hidden', 'true');
    printModal.inert = true;
    if (lastFocus && typeof lastFocus.focus === 'function') lastFocus.focus();
    lastFocus = null;
  }

  $('#pdfBtn').addEventListener('click', () => {
    if (isLocked(state.template)){
      pendingTemplate = state.template;
      openPaywall('offer');
      return;
    }
    openPrintModal();
  });
  $('#confirmPrint').addEventListener('click', () => {
    closePrintModal();
    renderPreview();
    setTimeout(() => window.print(), 80);
  });
  printModal.addEventListener('click', e => {
    if (e.target.closest('[data-close-modal]')){ closePrintModal(); return; }
    if (e.target.closest('#printUpgrade')){
      closePrintModal();
      pendingTemplate = null;
      openPaywall('offer');
    }
  });

  function trapTab(modal, e){
    const focusables = [...modal.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')]
      .filter(el => !el.disabled && el.offsetParent !== null);
    if (!focusables.length) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (e.shiftKey && document.activeElement === first){ e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last){ e.preventDefault(); first.focus(); }
  }

  document.addEventListener('keydown', e => {
    if (printModal.classList.contains('open')){
      if (e.key === 'Escape'){ closePrintModal(); return; }
      if (e.key === 'Tab') trapTab(printModal, e);
      return;
    }
    if (payModal.classList.contains('open')){
      if (e.key === 'Escape'){ closePaywall(); return; }
      if (e.key === 'Tab') trapTab(payModal, e);
    }
  });

  $('#clearBtn').addEventListener('click', () => {
    if (!confirm('Clear everything and start from an empty CV?')) return;
    resetToEmpty();
    toast('Empty CV created. Fill in your details.');
  });

  $('#mobileTabs').addEventListener('click', e => {
    const b = e.target.closest('[data-view]');
    if (!b) return;
    app.dataset.view = b.dataset.view;
    document.querySelectorAll('#mobileTabs button').forEach(x => {
      const on = x === b;
      x.classList.toggle('active', on);
      x.setAttribute('aria-pressed', String(on));
    });
    if (b.dataset.view === 'preview'){
      requestAnimationFrame(() => {
        renderPreview();
        requestAnimationFrame(fit);
      });
    }
  });

  function scheduleFit(){
    if (fitFrame) cancelAnimationFrame(fitFrame);
    fitFrame = requestAnimationFrame(() => { fitFrame = null; fit(); });
  }

  window.addEventListener('resize', scheduleFit);
  window.addEventListener('orientationchange', scheduleFit);
  if ('ResizeObserver' in window) new ResizeObserver(scheduleFit).observe(stage);

  window.addEventListener('beforeprint', () => { renderPreview(); });
  window.addEventListener('afterprint', () => { requestAnimationFrame(fit); });
  window.addEventListener('pagehide', flushSave);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushSave();
  });

  /* ============================================================
     14. START
     ============================================================ */
  function handleQuery(){
    const params = new URLSearchParams(location.search);
    let changed = false;
    let openUpgrade = false;
    let paidMarker = false;
    const tplParam = params.get('template');
    const upgradeParam = params.get('upgrade') === '1' || params.get('pro') === '1';
    const paidParam = params.get('paid') === '1';

    if (tplParam && TEMPLATES.includes(tplParam)){
      if (isProTemplate(tplParam)) pendingTemplate = tplParam;
      else { state.template = tplParam; changed = true; }
    }
    if (upgradeParam) openUpgrade = true;
    if (paidParam){ paidMarker = true; openUpgrade = true; }

    if (params.has('template') || params.has('upgrade') || params.has('pro') || params.has('paid')){
      history.replaceState(null, '', location.pathname + location.hash);
    }
    return { changed, openUpgrade, paidMarker };
  }

  window.addEventListener('folio:authchange', e => {
    const user = e.detail && e.detail.user ? e.detail.user : null;
    applyAuthUser(user).catch(() => {});
  });

  const boot = handleQuery();
  syncProUI();
  renderEditor({ keepOpen: false });
  renderPreview();
  if (boot.changed) saveState();

  async function backendHealth(){
    if (location.protocol === 'file:') return null;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    try {
      const res = await fetch('/api/health', { cache: 'no-store', headers: { Accept: 'application/json' }, signal: controller.signal });
      if (!res.ok) return null;
      const data = await res.json().catch(() => null);
      return data && data.ok === true && data.service === 'folio' ? data : null;
    } catch (err){
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  function loadExternalScript(src){
    return new Promise(resolve => {
      const script = document.createElement('script');
      script.src = src;
      script.async = true;
      script.onload = () => {
        if (script.isConnected) script.remove();
        resolve(true);
      };
      script.onerror = () => {
        if (script.isConnected) script.remove();
        resolve(false);
      };
      document.head.appendChild(script);
    });
  }

  async function detectStaticMode(){
    const health = await backendHealth();
    if (health){
      serverGated = health.free !== true;
      proBundleSource = health.proBundle === 'server' ? 'server' : 'static';
      if (health.free === true){
        const loaded = await loadExternalScript(STATIC_PRO_BUNDLE);
        const validBundle = loaded && window.FolioProBundle && window.FolioProBundle.templates && typeof window.FolioProBundle.templates === 'object';
        serverFree = !!validBundle;
        if (serverFree) document.documentElement.dataset.free = '1';
      }
      return false;
    }
    const loaded = await loadExternalScript(STATIC_PRO_BUNDLE);
    const validBundle = loaded && window.FolioProBundle && window.FolioProBundle.templates && typeof window.FolioProBundle.templates === 'object';
    if (validBundle) return true;
    try { delete window.FolioProBundle; } catch (err){ window.FolioProBundle = undefined; }
    return false;
  }

  async function startSession(){
    staticFree = await detectStaticMode();
    if (staticFree){
      await applyAuthUser(null);
      renderEditor();
      renderPreview();
      return;
    }
    if (serverFree){
      /* The first paint happened before /api/health answered, so redraw the
         template list now that every feature is known to be free. */
      syncProUI();
      renderEditor();
      renderPreview();
    }
    const auth = window.FolioAuth;
    if (auth && auth.ready){
      try { await auth.ready; } catch (err){ /* auth refresh failed — stay on Free */ }
    }
    const current = auth && typeof auth.currentUser === 'function' ? auth.currentUser() : null;
    await applyAuthUser(current);
    if (boot.paidMarker && current){
      await loadBilling(true);
      const submitted = paymentByStatus('submitted');
      if (submitted){
        payState.currentPayment = submitted;
        payState.checkout = { reference: submitted.reference };
        payView = 'submitted';
      } else if (isPro()){
        payView = 'manage';
      }
    }
    if (boot.openUpgrade || pendingTemplate){
      openPaywall(payView === 'submitted' ? 'submitted' : (isPro() ? 'manage' : 'offer'));
    }
  }
  startSession();

  requestAnimationFrame(() => { fit(); });
  window.addEventListener('load', () => fit());
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => fit());
})();
