/* ============================================================
   FOLIO — CV EDITOR
   Everything runs locally in the browser. No server, no tracking.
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

  // Payment configuration. Pro is a one-time unlock verified with a real
  // license key (Gumroad or Lemon Squeezy) or a Revolut bank transfer
  // (buyer emails proof, receives a key). `codes` are emergency support
  // overrides — never advertise them.
  const PRO_CONFIG = {
    storageKey: 'folio.pro.v1',
    legacyKey: 'cvstudio.pro.v1',
    price: '€9.99',
    regular: '€29',
    discount: '66%',
    payment: {
      bank: 'Revolut',
      holder: 'Vince d',
      iban: 'NL78REVO4930565251',
      link: 'https://revolut.me/vinced08'
    },
    license: {
      // 'gumroad' (product id + checkout URL) or 'lemonsqueezy' (checkout URL)
      provider: 'gumroad',
      productId: '',
      checkoutUrl: '',
      recheckHours: 24
    },
    transferEmail: 'support@folio.cv',
    orderKey: 'folio.order.ref.v1',
    codes: ['FOLIO-PRO-2026']
  };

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
  function normalizeCode(value){
    return String(value || '').trim().toUpperCase().replace(/\s+/g, '');
  }
  function isValidCode(code){
    const wanted = normalizeCode(code);
    return !!wanted && PRO_CONFIG.codes.some(c => normalizeCode(c) === wanted);
  }
  function readLicense(raw){
    if (!raw || typeof raw !== 'object') return null;
    const key = str(raw.key, 120).trim();
    if (!key) return null;
    return {
      key,
      provider: str(raw.provider, 20) || 'gumroad',
      productId: str(raw.productId, 80),
      email: str(raw.email, 160),
      verifiedAt: str(raw.verifiedAt, 40),
      purchaseAt: str(raw.purchaseAt, 40)
    };
  }

  function loadProState(){
    const read = key => {
      try {
        const raw = localStorage.getItem(key);
        if (!raw) return null;
        const saved = JSON.parse(raw);
        if (!saved || typeof saved !== 'object' || saved.pro !== true) return null;
        return { pro: true, code: str(saved.code, 60), license: readLicense(saved.license), since: str(saved.since, 40) };
      } catch (err){
        return null;
      }
    };
    const current = read(PRO_CONFIG.storageKey);
    if (current) return current;
    // Older builds wrote Pro under cvstudio.pro.v1 — carry it over once.
    const legacy = PRO_CONFIG.legacyKey ? read(PRO_CONFIG.legacyKey) : null;
    if (legacy){
      try {
        localStorage.setItem(PRO_CONFIG.storageKey, JSON.stringify(legacy));
        localStorage.removeItem(PRO_CONFIG.legacyKey);
      } catch (err){ /* storage blocked — Pro still applies in memory */ }
    }
    return legacy;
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
      if (!(pro && pro.pro) && isProTemplate(loaded.template)) loaded.template = 'premium';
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

  let pro = loadProState();
  // A logged-in account marked Pro restores the local unlock on this device.
  (function adoptAccountPro(){
    const user = window.FolioAuth && typeof window.FolioAuth.currentUser === 'function' ? window.FolioAuth.currentUser() : null;
    if (!pro && user && user.pro === true){
      pro = { pro: true, code: 'ACCOUNT', since: new Date().toISOString() };
      storePro(pro);
    }
  })();
  let state = loadState();
  let saveTimer = null;
  let fitFrame = null;
  let lastFocus = null;
  let lastPayFocus = null;
  let pendingTemplate = null;
  let payView = 'offer';
  let payShowCode = false;

  const isPro = () => !!(pro && pro.pro);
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
    return `<div class="photo-row">
      <div class="photo-prev">${state.photo ? `<img src="${state.photo}" alt="Profile photo">` : esc(initials(state.person.name))}</div>
      <div class="photo-actions">
        <button type="button" class="btn btn-ghost" data-action="pick-photo">Choose photo</button>
        ${state.photo ? '<button type="button" class="btn btn-danger" data-action="clear-photo">Remove</button>' : ''}
        <span class="hint">Optional · shown in templates with a photo slot (Premium, Modern, Bold, Tech, Executive, Creative). Stored locally.</span>
      </div>
      <input type="file" id="photoInput" accept="image/*" hidden>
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
              ${t.tier === 'pro' ? `<span class="tpl-badge">${locked ? ICONS.lock + 'Pro' : 'Pro'}</span>` : ''}
            </span>
            <b>${t.name}</b><small>${t.sub}</small>
          </button>`;
        }).join('')}
      </div>
      <p class="design-note">${proActive
        ? 'Pro active — all 10 templates are unlocked.'
        : '3 templates free. <button type="button" class="link-btn" data-action="open-pro">Unlock all 10 with Pro</button>'}</p>

      <div class="accent-row">
        <span class="lbl">Accent</span>
        ${ACCENTS.map(c => {
          const on = state.accent.toLowerCase() === c;
          return `<button type="button" class="swatch${on ? ' active' : ''}" data-accent="${c}" style="background:${c}" aria-label="Accent colour ${c}" aria-pressed="${on}"></button>`;
        }).join('')}
        <label class="accent-custom" title="Custom colour">
          <input type="color" id="accentCustom" value="${state.accent}" aria-label="Custom accent colour">
        </label>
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
        <p>Your data stays local in this browser and is never sent anywhere.<br>
        <a href="pricing.html">Folio Pro — one-time unlock, no subscription</a></p>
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

  function modernTemplate(){
    const p = state.person;
    const contacts = contactItems(p);
    const langs = state.languages.filter(l => has(l.name));
    const jobs = state.experience.filter(j => has(j.role) || has(j.company));
    return `<div class="cv-modern">
      <aside class="cvm-side">
        ${state.photo ? `<div class="cvm-photo"><img src="${state.photo}" alt=""></div>` : `<div class="cvm-mono">${esc(initials(p.name))}</div>`}
        ${contacts.length ? `<div class="cvm-block"><h2>Contact</h2><ul class="cvm-contact">${contacts.map(c => `<li>${c.icon}<span>${esc(c.text)}</span></li>`).join('')}</ul></div>` : ''}
        ${state.skills.length ? `<div class="cvm-block"><h2>Skills</h2><div class="cvm-chips">${state.skills.map(s => `<span>${esc(s)}</span>`).join('')}</div></div>` : ''}
        ${langs.length ? `<div class="cvm-block"><h2>Languages</h2><ul class="cvm-langs">${langs.map(l => `<li><span>${esc(l.name)}</span><span class="cvp-dots">${[1, 2, 3, 4, 5].map(n => `<i class="${n <= Number(l.level) ? 'on' : ''}"></i>`).join('')}</span></li>`).join('')}</ul></div>` : ''}
        ${state.tools.length ? `<div class="cvm-block"><h2>Tools</h2><p class="cvm-text">${state.tools.map(esc).join(' · ')}</p></div>` : ''}
        ${has(state.extras) ? `<div class="cvm-block"><h2>Extras</h2><div class="cvm-text">${lines(state.extras).map(l => `<p>${esc(l)}</p>`).join('')}</div></div>` : ''}
      </aside>
      <main class="cvm-main">
        <p class="cvm-eyebrow">Curriculum Vitae</p>
        <h1 class="cvm-name">${esc(p.name) || 'Your name'}</h1>
        ${has(p.role) ? `<p class="cvm-role">${esc(p.role)}</p>` : ''}
        <div class="cvm-rule"></div>
        ${has(p.summary) ? `<section class="cvm-sec"><h2>Profile</h2><p class="cvm-profile">${esc(p.summary)}</p></section>` : ''}
        ${jobs.length ? `<section class="cvm-sec"><h2>Experience</h2>${jobsHTML(state.experience, 'cvm')}</section>` : ''}
        ${state.education.some(e => has(e.degree) || has(e.school)) ? `<section class="cvm-sec"><h2>Education</h2>${educationHTML(state.education, 'cvm')}</section>` : ''}
        ${state.certs.some(c => has(c.name)) ? `<section class="cvm-sec"><h2>Certifications</h2><div class="cvm-certs">${certsHTML('cvm')}</div></section>` : ''}
      </main>
    </div>`;
  }

  function boldTemplate(){
    const p = state.person;
    const contact = [p.location, p.phone, p.email, p.linkedin, p.website].filter(has);
    const langs = state.languages.filter(l => has(l.name));
    const jobs = state.experience.filter(j => has(j.role) || has(j.company));
    return `<div class="cv-bold">
      <header class="cvb-head">
        <div class="cvb-headrow">
          <div>
            <p class="cvb-eyebrow">Curriculum Vitae</p>
            <h1 class="cvb-name">${esc(p.name) || 'Your name'}</h1>
            ${has(p.role) ? `<p class="cvb-role">${esc(p.role)}</p>` : ''}
          </div>
          ${state.photo ? `<div class="cvb-photo"><img src="${state.photo}" alt=""></div>` : ''}
        </div>
        ${contact.length ? `<p class="cvb-contact">${contact.map(c => `<span>${esc(c)}</span>`).join('')}</p>` : ''}
      </header>
      <div class="cvb-body">
        ${has(p.summary) ? `<section class="cvb-sec"><h2>Profile</h2><p class="cvb-profile">${esc(p.summary)}</p></section>` : ''}
        ${jobs.length ? `<section class="cvb-sec"><h2>Experience</h2>${jobsHTML(state.experience, 'cvb')}</section>` : ''}
        ${state.education.some(e => has(e.degree) || has(e.school)) ? `<section class="cvb-sec"><h2>Education</h2>${educationHTML(state.education, 'cvb')}</section>` : ''}
        <div class="cvb-grid">
          ${state.skills.length ? `<section class="cvb-sec"><h2>Skills</h2><div class="cvb-chips">${state.skills.map(s => `<span>${esc(s)}</span>`).join('')}</div></section>` : ''}
          <div>
            ${langs.length ? `<section class="cvb-sec"><h2>Languages</h2><ul class="cvb-langs">${langs.map(l => `<li><span>${esc(l.name)}</span><b>${esc(LEVELS[l.level] || '')}</b></li>`).join('')}</ul></section>` : ''}
            ${state.tools.length ? `<section class="cvb-sec"><h2>Tools</h2><p class="cvb-text">${state.tools.map(esc).join(' · ')}</p></section>` : ''}
          </div>
        </div>
        ${state.certs.some(c => has(c.name)) ? `<section class="cvb-sec"><h2>Certifications</h2><div class="cvb-certs">${certsHTML('cvb')}</div></section>` : ''}
        ${has(state.extras) ? `<section class="cvb-sec"><h2>Extras</h2><div class="cvb-certs">${lines(state.extras).map(l => `<div><span class="cvb-cert-name">${esc(l)}</span></div>`).join('')}</div></section>` : ''}
      </div>
    </div>`;
  }

  function minimalTemplate(){
    const p = state.person;
    const contact = [p.location, p.phone, p.email, p.linkedin, p.website].filter(has);
    const langs = state.languages.filter(l => has(l.name));
    const jobs = state.experience.filter(j => has(j.role) || has(j.company));
    return `<div class="cv-minimal">
      <header class="cvm2-head">
        <h1 class="cvm2-name">${esc(p.name) || 'Your name'}</h1>
        ${has(p.role) ? `<p class="cvm2-role">${esc(p.role)}</p>` : ''}
        ${contact.length ? `<p class="cvm2-contact">${contact.map(c => `<span>${esc(c)}</span>`).join('')}</p>` : ''}
      </header>
      <div class="cvm2-body">
        ${has(p.summary) ? `<section class="cvm2-sec"><h2>Profile</h2><p class="cvm2-profile">${esc(p.summary)}</p></section>` : ''}
        ${jobs.length ? `<section class="cvm2-sec"><h2>Experience</h2>${jobsHTML(state.experience, 'cvm2')}</section>` : ''}
        ${state.education.some(e => has(e.degree) || has(e.school)) ? `<section class="cvm2-sec"><h2>Education</h2>${educationHTML(state.education, 'cvm2')}</section>` : ''}
        <div class="cvm2-cols">
          ${state.skills.length ? `<section class="cvm2-sec"><h2>Skills</h2><p class="cvm2-text">${state.skills.map(esc).join(' · ')}</p></section>` : ''}
          <div>
            ${langs.length ? `<section class="cvm2-sec"><h2>Languages</h2><p class="cvm2-text">${langs.map(l => `${esc(l.name)} (${esc(LEVELS[l.level] || '')})`).join(' · ')}</p></section>` : ''}
            ${state.tools.length ? `<section class="cvm2-sec"><h2>Tools</h2><p class="cvm2-text">${state.tools.map(esc).join(' · ')}</p></section>` : ''}
          </div>
        </div>
        ${state.certs.some(c => has(c.name)) ? `<section class="cvm2-sec"><h2>Certifications</h2><div class="cvm2-certs">${certsHTML('cvm2')}</div></section>` : ''}
        ${has(state.extras) ? `<section class="cvm2-sec"><h2>Extras</h2><div class="cvm2-text">${lines(state.extras).map(l => `<p>${esc(l)}</p>`).join('')}</div></section>` : ''}
      </div>
    </div>`;
  }

  function elegantTemplate(){
    const p = state.person;
    const contact = [p.location, p.phone, p.email, p.linkedin, p.website].filter(has);
    const langs = state.languages.filter(l => has(l.name));
    const jobs = state.experience.filter(j => has(j.role) || has(j.company));
    return `<div class="cv-elegant">
      <header class="cve2-head">
        <div class="cve2-orn" aria-hidden="true"><i></i></div>
        <h1 class="cve2-name">${esc(p.name) || 'Your name'}</h1>
        ${has(p.role) ? `<p class="cve2-role">${esc(p.role)}</p>` : ''}
        ${contact.length ? `<p class="cve2-contact">${contact.map(c => `<span>${esc(c)}</span>`).join('')}</p>` : ''}
        <div class="cve2-orn" aria-hidden="true"><i></i></div>
      </header>
      <div class="cve2-body">
        ${has(p.summary) ? `<section class="cve2-sec"><h2>Profile</h2><p class="cve2-profile">${esc(p.summary)}</p></section>` : ''}
        ${jobs.length ? `<section class="cve2-sec"><h2>Experience</h2>${jobsHTML(state.experience, 'cve2')}</section>` : ''}
        ${state.education.some(e => has(e.degree) || has(e.school)) ? `<section class="cve2-sec"><h2>Education</h2>${educationHTML(state.education, 'cve2')}</section>` : ''}
        <div class="cve2-bottom">
          <div>
            ${state.skills.length ? `<section class="cve2-sec"><h2>Skills</h2><div class="cve2-tags">${state.skills.map(s => `<span>${esc(s)}</span>`).join('')}</div></section>` : ''}
            ${state.tools.length ? `<section class="cve2-sec"><h2>Tools</h2><p class="cve2-note">${state.tools.map(esc).join(' · ')}</p></section>` : ''}
          </div>
          <div>
            ${langs.length ? `<section class="cve2-sec"><h2>Languages</h2><ul class="cve2-langs">${langs.map(l => `<li><span>${esc(l.name)}</span><b>${esc(LEVELS[l.level] || '')}</b></li>`).join('')}</ul></section>` : ''}
            ${state.certs.some(c => has(c.name)) ? `<section class="cve2-sec"><h2>Certifications</h2><div class="cve2-certs">${certsHTML('cve2')}</div></section>` : ''}
          </div>
        </div>
        ${has(state.extras) ? `<section class="cve2-sec"><h2>Extras</h2><div class="cve2-certs">${lines(state.extras).map(l => `<div><span class="cve2-cert-name">${esc(l)}</span></div>`).join('')}</div></section>` : ''}
      </div>
    </div>`;
  }

  function techTemplate(){
    const p = state.person;
    const contacts = [['loc', p.location], ['tel', p.phone], ['mail', p.email], ['in', p.linkedin], ['web', p.website]].filter(([, v]) => has(v));
    const langs = state.languages.filter(l => has(l.name));
    const jobs = state.experience.filter(j => has(j.role) || has(j.company));
    return `<div class="cv-tech">
      <header class="cvt-head">
        <div class="cvt-bar" aria-hidden="true"><i></i><i></i><i></i><span>~/cv/${esc(slugify(p.name))}.md</span></div>
        <div class="cvt-headrow">
          <div>
            <p class="cvt-prompt">$ whoami</p>
            <h1 class="cvt-name">${esc(p.name) || 'Your name'}</h1>
            ${has(p.role) ? `<p class="cvt-role">// ${esc(p.role)}</p>` : ''}
          </div>
          ${state.photo ? `<div class="cvt-photo"><img src="${state.photo}" alt=""></div>` : `<div class="cvt-mono">${esc(initials(p.name))}</div>`}
        </div>
        ${contacts.length ? `<div class="cvt-contact">${contacts.map(([k, v]) => `<div><b>${k}</b><span>${esc(v)}</span></div>`).join('')}</div>` : ''}
      </header>
      <div class="cvt-body">
        <main class="cvt-main">
          ${has(p.summary) ? `<section class="cvt-sec"><h2><i>01.</i> Profile</h2><p class="cvt-profile">${esc(p.summary)}</p></section>` : ''}
          ${jobs.length ? `<section class="cvt-sec"><h2><i>02.</i> Experience</h2>${jobsHTML(state.experience, 'cvt')}</section>` : ''}
          ${state.education.some(e => has(e.degree) || has(e.school)) ? `<section class="cvt-sec"><h2><i>03.</i> Education</h2>${educationHTML(state.education, 'cvt')}</section>` : ''}
        </main>
        <aside class="cvt-aside">
          ${state.skills.length ? `<section class="cvt-side-sec"><h2>// Skills</h2><div class="cvt-tags">${state.skills.map(s => `<span>${esc(s)}</span>`).join('')}</div></section>` : ''}
          ${state.tools.length ? `<section class="cvt-side-sec"><h2>// Tools</h2><p class="cvt-side-text">${state.tools.map(esc).join(' · ')}</p></section>` : ''}
          ${langs.length ? `<section class="cvt-side-sec"><h2>// Languages</h2><ul class="cvt-langs">${langs.map(l => `<li><span>${esc(l.name)}</span><b>${esc(LEVELS[l.level] || '')}</b></li>`).join('')}</ul></section>` : ''}
          ${state.certs.some(c => has(c.name)) ? `<section class="cvt-side-sec"><h2>// Certifications</h2><div class="cvt-certs">${certsHTML('cvt')}</div></section>` : ''}
          ${has(state.extras) ? `<section class="cvt-side-sec"><h2>// Extras</h2><div class="cvt-side-text">${lines(state.extras).map(l => `<p>${esc(l)}</p>`).join('')}</div></section>` : ''}
        </aside>
      </div>
    </div>`;
  }

  function executiveTemplate(){
    const p = state.person;
    const contact = [p.location, p.phone, p.email, p.linkedin, p.website].filter(has);
    const langs = state.languages.filter(l => has(l.name));
    const jobs = state.experience.filter(j => has(j.role) || has(j.company));
    return `<div class="cv-executive">
      <header class="cve3-head">
        <div class="cve3-band">
          <div>
            <p class="cve3-kicker">Curriculum Vitae</p>
            <h1 class="cve3-name">${esc(p.name) || 'Your name'}</h1>
            ${has(p.role) ? `<p class="cve3-role">${esc(p.role)}</p>` : ''}
          </div>
          ${state.photo ? `<div class="cve3-photo"><img src="${state.photo}" alt=""></div>` : `<div class="cve3-mono">${esc(initials(p.name))}</div>`}
        </div>
        ${contact.length ? `<div class="cve3-contact">${contact.map(c => `<span>${esc(c)}</span>`).join('')}</div>` : ''}
      </header>
      <div class="cve3-body">
        <main>
          ${has(p.summary) ? `<section class="cve3-sec"><h2>Profile</h2><p class="cve3-profile">${esc(p.summary)}</p></section>` : ''}
          ${jobs.length ? `<section class="cve3-sec"><h2>Experience</h2>${jobsHTML(state.experience, 'cve3')}</section>` : ''}
          ${state.education.some(e => has(e.degree) || has(e.school)) ? `<section class="cve3-sec"><h2>Education</h2>${educationHTML(state.education, 'cve3')}</section>` : ''}
        </main>
        <aside class="cve3-rail">
          ${state.skills.length ? `<section class="cve3-box"><h2>Core skills</h2><div class="cve3-tags">${state.skills.map(s => `<span>${esc(s)}</span>`).join('')}</div></section>` : ''}
          ${langs.length ? `<section class="cve3-box"><h2>Languages</h2><ul class="cve3-langs">${langs.map(l => `<li><span>${esc(l.name)}</span><b>${esc(LEVELS[l.level] || '')}</b></li>`).join('')}</ul></section>` : ''}
          ${state.certs.some(c => has(c.name)) ? `<section class="cve3-box"><h2>Certifications</h2><div class="cve3-certs">${certsHTML('cve3')}</div></section>` : ''}
          ${state.tools.length ? `<section class="cve3-box"><h2>Tools</h2><p class="cve3-note">${state.tools.map(esc).join(' · ')}</p></section>` : ''}
          ${has(state.extras) ? `<section class="cve3-box"><h2>Extras</h2><div class="cve3-note">${lines(state.extras).map(l => `<p>${esc(l)}</p>`).join('')}</div></section>` : ''}
        </aside>
      </div>
    </div>`;
  }

  function creativeTemplate(){
    const p = state.person;
    const contact = [p.location, p.phone, p.email, p.linkedin, p.website].filter(has);
    const langs = state.languages.filter(l => has(l.name));
    const jobs = state.experience.filter(j => has(j.role) || has(j.company));
    return `<div class="cv-creative">
      <header class="cvc-hero">
        <div class="cvc-hero-row">
          <div>
            <p class="cvc-hi">Hi, I'm</p>
            <h1 class="cvc-name">${esc(p.name) || 'Your name'}</h1>
            ${has(p.role) ? `<p class="cvc-role">${esc(p.role)}</p>` : ''}
          </div>
          ${state.photo ? `<div class="cvc-photo"><img src="${state.photo}" alt=""></div>` : `<div class="cvc-mono">${esc(initials(p.name))}</div>`}
        </div>
        ${contact.length ? `<div class="cvc-contact">${contact.map(c => `<span>${esc(c)}</span>`).join('')}</div>` : ''}
      </header>
      <div class="cvc-body">
        <main class="cvc-main">
          ${has(p.summary) ? `<section class="cvc-sec"><h2>About me</h2><p class="cvc-lead">${esc(p.summary)}</p></section>` : ''}
          ${jobs.length ? `<section class="cvc-sec"><h2>Experience</h2>${jobsHTML(state.experience, 'cvc')}</section>` : ''}
          ${state.education.some(e => has(e.degree) || has(e.school)) ? `<section class="cvc-sec"><h2>Education</h2>${educationHTML(state.education, 'cvc')}</section>` : ''}
        </main>
        <aside class="cvc-aside">
          ${state.skills.length ? `<section class="cvc-card"><h2>Skills</h2><div class="cvc-tags">${state.skills.map(s => `<span>${esc(s)}</span>`).join('')}</div></section>` : ''}
          ${langs.length ? `<section class="cvc-card"><h2>Languages</h2><ul class="cvc-langs">${langs.map(l => `<li><span>${esc(l.name)}</span><b>${esc(LEVELS[l.level] || '')}</b></li>`).join('')}</ul></section>` : ''}
          ${state.tools.length ? `<section class="cvc-card"><h2>Tools</h2><p class="cvc-note">${state.tools.map(esc).join(' · ')}</p></section>` : ''}
          ${state.certs.some(c => has(c.name)) ? `<section class="cvc-card"><h2>Certifications</h2><div class="cvc-certs">${certsHTML('cvc')}</div></section>` : ''}
          ${has(state.extras) ? `<section class="cvc-card"><h2>Extras</h2><div class="cvc-note">${lines(state.extras).map(l => `<p>${esc(l)}</p>`).join('')}</div></section>` : ''}
        </aside>
      </div>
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

  function renderPreview(){
    const templates = {
      premium: premiumTemplate,
      editorial: editorialTemplate,
      ats: atsTemplate,
      modern: modernTemplate,
      bold: boldTemplate,
      minimal: minimalTemplate,
      elegant: elegantTemplate,
      tech: techTemplate,
      executive: executiveTemplate,
      creative: creativeTemplate
    };
    const tplId = templates[state.template] && !isLocked(state.template) ? state.template : 'premium';
    const build = templates[tplId];
    paper.style.setProperty('--accent', state.accent);
    paper.style.setProperty('--accent-soft', hexToRgba(state.accent, .12));
    paper.style.setProperty('--accent-line', hexToRgba(state.accent, .35));
    paper.style.setProperty('--accent-ink', shade(state.accent, -.18));
    paper.innerHTML = build();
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
    if (!file.type.startsWith('image/')){ toast('Choose an image file.'); return; }
    if (file.size > MAX_PHOTO_BYTES){ toast('That image is too large (max. 25 MB).'); return; }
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
      toast('Photo added.');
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
      btn.classList.toggle('is-pro', on);
      label.textContent = on ? 'Pro active' : 'Upgrade to Pro';
      btn.title = on ? 'Manage Pro' : 'Unlock Pro';
    }
    const pill = $('#planPill');
    if (pill){
      pill.textContent = on ? 'Pro · no watermark' : 'Free · watermark';
      pill.classList.toggle('pro', on);
    }
  }

  function storePro(record){
    try {
      if (record) localStorage.setItem(PRO_CONFIG.storageKey, JSON.stringify(record));
      else localStorage.removeItem(PRO_CONFIG.storageKey);
    } catch (err){ /* storage blocked — Pro applies for this session only */ }
  }

  function mirrorProToAccount(on){
    const auth = window.FolioAuth;
    if (auth && typeof auth.setPro === 'function' && typeof auth.currentUser === 'function' && auth.currentUser()){
      auth.setPro(!!on);
    }
  }

  let orderRefCache = '';

  function formatIban(iban){
    return String(iban || '').replace(/(.{4})/g, '$1 ').trim();
  }

  function paymentDetails(){
    const pay = PRO_CONFIG.payment || {};
    const iban = String(pay.iban || '').replace(/\s+/g, '').toUpperCase();
    const rawLink = String(pay.link || '').trim();
    return {
      bank: pay.bank || 'Revolut',
      holder: String(pay.holder || '').trim(),
      iban,
      ibanPretty: formatIban(iban),
      link: /^https:\/\//i.test(rawLink) ? rawLink : ''
    };
  }

  function clearOrderRef(){
    orderRefCache = '';
    try { localStorage.removeItem(PRO_CONFIG.orderKey); } catch (err){ /* storage blocked */ }
  }

  function orderReference(){
    const key = PRO_CONFIG.orderKey;
    try {
      const saved = localStorage.getItem(key);
      if (saved && /^FOLIO-[A-Z0-9]{6}$/.test(saved)){
        orderRefCache = saved;
        return saved;
      }
    } catch (err){ /* storage blocked — use the in-memory ref */ }
    if (/^FOLIO-[A-Z0-9]{6}$/.test(orderRefCache)) return orderRefCache;
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const bytes = new Uint8Array(6);
    if (window.crypto && typeof window.crypto.getRandomValues === 'function') window.crypto.getRandomValues(bytes);
    else for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
    let tail = '';
    for (let i = 0; i < bytes.length; i++) tail += alphabet[bytes[i] % alphabet.length];
    orderRefCache = 'FOLIO-' + tail;
    try { localStorage.setItem(key, orderRefCache); } catch (err){ /* storage blocked — ref lives in memory */ }
    return orderRefCache;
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

  function licenseConfig(){
    const raw = PRO_CONFIG.license || {};
    const provider = raw.provider === 'lemonsqueezy' ? 'lemonsqueezy' : 'gumroad';
    const checkout = String(raw.checkoutUrl || '').trim();
    return {
      provider,
      productId: String(raw.productId || '').trim(),
      checkoutUrl: /^https:\/\//i.test(checkout) ? checkout : '',
      recheckHours: Number(raw.recheckHours) > 0 ? Number(raw.recheckHours) : 24
    };
  }

  async function fetchWithTimeout(url, options, ms){
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), ms || 12000);
    try {
      return await fetch(url, Object.assign({}, options, { signal: ctrl.signal, cache: 'no-store' }));
    } finally {
      clearTimeout(timer);
    }
  }

  // Verifies a license key against the configured store API (Gumroad or
  // Lemon Squeezy). `fatal` means the server explicitly rejected the key
  // (unknown, refunded, disabled) — safe to revoke. A network failure is
  // never fatal: a paying buyer must not lose Pro because wifi dropped.
  async function verifyLicenseKey(key){
    const clean = String(key || '').trim();
    if (!clean) return { ok: false, fatal: false, error: 'Enter your license key.' };
    const cfg = licenseConfig();
    if (cfg.provider === 'gumroad' && !cfg.productId){
      return { ok: false, fatal: false, error: 'License verification is not configured yet. Use your Pro code.' };
    }
    let res;
    try {
      if (cfg.provider === 'gumroad'){
        res = await fetchWithTimeout('https://api.gumroad.com/v2/licenses/verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'Accept': 'application/json' },
          body: new URLSearchParams({ product_id: cfg.productId, license_key: clean, increment_uses_count: 'false' })
        });
      } else {
        res = await fetchWithTimeout('https://api.lemonsqueezy.com/v1/licenses/validate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'Accept': 'application/json' },
          body: new URLSearchParams({ license_key: clean })
        });
      }
    } catch (err){
      return { ok: false, fatal: false, error: 'Could not reach the license server. Check your connection and try again.' };
    }
    let data = null;
    try { data = await res.json(); } catch (err){ data = null; }
    if (cfg.provider === 'gumroad'){
      if (!res.ok || !data || data.success !== true){
        return { ok: false, fatal: true, error: 'That license key is not valid. Check the key from your receipt and try again.' };
      }
      const p = data.purchase || {};
      if (p.refunded === true || p.chargebacked === true || p.disputed === true){
        return { ok: false, fatal: true, error: 'This license was refunded or charged back, so Pro is not available.' };
      }
      const returnedProduct = String(data.product_id || p.product_id || '');
      if (cfg.productId && returnedProduct && returnedProduct !== cfg.productId){
        return { ok: false, fatal: true, error: 'That license key belongs to a different product.' };
      }
      return { ok: true, license: {
        key: clean,
        provider: 'gumroad',
        productId: cfg.productId,
        email: str(p.email, 160),
        purchaseAt: str(p.created_at, 40),
        verifiedAt: new Date().toISOString()
      } };
    }
    if (!data || data.valid !== true){
      return { ok: false, fatal: true, error: 'That license key is not valid. Check the key from your receipt and try again.' };
    }
    const lic = data.license_key || {};
    if (lic.status && lic.status !== 'active'){
      return { ok: false, fatal: true, error: 'This license key is not active' + (lic.status === 'expired' ? ' — it has expired.' : lic.status === 'disabled' ? ' — it was disabled.' : '.') };
    }
    const meta = data.meta || {};
    return { ok: true, license: {
      key: clean,
      provider: 'lemonsqueezy',
      productId: cfg.productId || str(meta.product_id, 80),
      email: str(meta.customer_email, 160),
      purchaseAt: str(lic.created_at, 40),
      verifiedAt: new Date().toISOString()
    } };
  }

  function licenseStale(lic){
    if (!lic || !lic.key) return true;
    const t = Date.parse(lic.verifiedAt || '');
    if (!Number.isFinite(t)) return true;
    return Date.now() - t > licenseConfig().recheckHours * 3600 * 1000;
  }

  // Periodically re-checks the stored key so refunded/chargebacked purchases
  // lose Pro. Keeps Pro on network errors; revokes only on explicit rejection.
  async function revalidateLicense(){
    if (!isPro() || !pro || !pro.license || !navigator.onLine) return;
    if (!licenseStale(pro.license)) return;
    const result = await verifyLicenseKey(pro.license.key);
    if (result.ok){
      pro = { pro: true, code: pro.code || 'LICENSE', license: result.license, since: pro.since || new Date().toISOString() };
      storePro(pro);
    } else if (result.fatal){
      deactivatePro();
      toast('This license key is no longer valid. Pro was turned off.');
    }
  }

  function activatePro(code, license){
    pro = { pro: true, code: normalizeCode(code).slice(0, 60), license: readLicense(license), since: new Date().toISOString() };
    storePro(pro);
    clearOrderRef();
    mirrorProToAccount(true);
    syncProUI();
    renderEditor();
    renderPreview();
  }

  function deactivatePro(){
    pro = null;
    pendingTemplate = null;
    storePro(null);
    mirrorProToAccount(false);
    if (isProTemplate(state.template)) state.template = 'premium';
    syncProUI();
    renderEditor(); renderPreview(); saveNow();
  }

  function paywallOfferHTML(){
    const pay = paymentDetails();
    const cfg = licenseConfig();
    const transferReady = !!(pay.link || pay.iban);
    const buyButton = cfg.checkoutUrl
      ? `<a class="btn btn-gold btn-block" href="${esc(cfg.checkoutUrl)}" target="_blank" rel="noopener" data-autofocus>Buy Folio Pro — ${esc(PRO_CONFIG.price)}</a>
         <p class="pay-link-hint">Secure checkout opens in a new tab. Your license key arrives by email right after payment.</p>`
      : '';
    const transferButton = transferReady && !cfg.checkoutUrl
      ? `<button type="button" class="btn btn-gold btn-block" data-pay="checkout" data-autofocus>Continue to Revolut checkout</button>`
      : transferReady
        ? `<button type="button" class="btn btn-ink btn-block" data-pay="checkout">Pay by Revolut transfer instead</button>`
        : '';
    const note = cfg.checkoutUrl
      ? `<b>License key required.</b> Pay ${esc(PRO_CONFIG.price)} once on the checkout page — card, Apple Pay, iDEAL or Revolut. Your key is verified online before Pro unlocks.`
      : transferReady
        ? `<b>Revolut bank transfer.</b> Transfer ${esc(PRO_CONFIG.price)} with your reference, email proof of payment, and we send your license key to activate here.`
        : '<b>Checkout is being finalised.</b> Use a Pro code if you already have one.';
    return `<button type="button" class="modal-x" data-close-pay aria-label="Close">&times;</button>
      <div class="pay-head">
        <span class="pay-kicker">${ICONS.crown} Folio Pro</span>
        <h2 id="payTitle">Unlock all 10 templates</h2>
        <p>One payment, yours for good on this device.</p>
      </div>
      <ul class="pay-list">
        <li>${ICONS.check}<span><b>All 10 templates</b> — Modern, Bold, Minimal, Elegant, Tech, Executive and Creative included.</span></li>
        <li>${ICONS.check}<span><b>Watermark-free PDFs</b> — a clean export, ready to send.</span></li>
        <li>${ICONS.check}<span><b>Every accent colour</b> — tune each template to your style.</span></li>
        <li>${ICONS.check}<span><b>${esc(PRO_CONFIG.price)} once</b> — no subscription, no account needed.</span></li>
      </ul>
      <div class="pay-price-row">
        <span class="pay-price">${esc(PRO_CONFIG.price)}</span>
        <s class="pay-price-was">${esc(PRO_CONFIG.regular)}</s>
        <span class="pay-save">${esc(PRO_CONFIG.discount)} off</span>
        <span class="pay-price-note">one-time · no subscription</span>
      </div>
      ${buyButton}
      ${buyButton && transferReady ? '<div class="pay-or"><span>or</span></div>' : ''}
      ${transferButton}
      <div class="pay-alt"><button type="button" class="link-btn" data-pay-toggle-code>I have a license key</button></div>
      <form class="pay-code" id="payCodeForm"${payShowCode ? '' : ' hidden'}>
        <label for="payCodeInput">License key or Pro code</label>
        <div class="pay-code-row">
          <input id="payCodeInput" type="text" inputmode="text" autocomplete="off" spellcheck="false" maxlength="120" placeholder="Paste your license key">
          <button type="submit" class="btn btn-ink btn-sm">Activate</button>
        </div>
        <p class="pay-error" id="payError" role="alert" hidden></p>
      </form>
      <p class="pay-note">${note}</p>`;
  }

  function paywallCheckoutHTML(){
    const pay = paymentDetails();
    if (!pay.iban && !pay.link){
      return `<button type="button" class="modal-x" data-close-pay aria-label="Close">&times;</button>
        <button type="button" class="pay-back" data-pay="offer">← Back</button>
        <div class="pay-head">
          <span class="pay-kicker">${ICONS.crown} Revolut checkout</span>
          <h2 id="payTitle">Checkout unavailable</h2>
          <p>Payment details are not configured yet. Use a Pro code if you have one, or try again shortly.</p>
        </div>`;
    }
    const ref = orderReference();
    const email = PRO_CONFIG.transferEmail || 'support@folio.cv';
    const subject = encodeURIComponent(`Folio Pro payment — ${ref}`);
    const body = encodeURIComponent(`Hi, I sent ${PRO_CONFIG.price} to ${pay.ibanPretty} with reference ${ref}. Please send my license key.`);
    const linkButton = pay.link
      ? `<a class="btn btn-gold btn-block" href="${esc(pay.link)}" target="_blank" rel="noopener" data-autofocus>Open Revolut payment page — ${esc(PRO_CONFIG.price)}</a>`
      : '';
    const transferBlock = pay.iban ? `
      <div class="pay-transfer" aria-label="Revolut transfer details">
        <div class="pay-transfer-row"><span>Bank</span><b>${esc(pay.bank)}</b></div>
        ${pay.holder ? `<div class="pay-transfer-row"><span>Name</span><b>${esc(pay.holder)}</b></div>` : ''}
        <div class="pay-transfer-row"><span>IBAN</span><b class="pay-mono" id="payIban">${esc(pay.ibanPretty)}</b><button type="button" class="pay-copy" data-copy="iban" aria-label="Copy IBAN">Copy</button></div>
        <div class="pay-transfer-row"><span>Amount</span><b>${esc(PRO_CONFIG.price)}</b></div>
        <div class="pay-transfer-row"><span>Reference</span><b class="pay-mono" id="payRef">${esc(ref)}</b><button type="button" class="pay-copy" data-copy="ref" aria-label="Copy payment reference">Copy</button></div>
      </div>
      <ol class="pay-steps">
        <li>Open your bank app or Revolut.</li>
        <li>Transfer <b>${esc(PRO_CONFIG.price)}</b> to the IBAN above.</li>
        <li>Add reference <b>${esc(ref)}</b> so the payment is matched.</li>
        <li>Email your receipt to <a href="mailto:${esc(email)}?subject=${subject}&amp;body=${body}">${esc(email)}</a> with that reference — you get a license key back.</li>
      </ol>` : '';
    const heading = pay.link ? `Pay ${esc(PRO_CONFIG.price)} with Revolut` : `Pay ${esc(PRO_CONFIG.price)} by bank transfer`;
    const intro = pay.link && pay.iban
      ? 'Pay on the Revolut payment page or transfer to the IBAN below. Then email your receipt to receive a license key.'
      : pay.link
        ? 'Complete the payment on Revolut, then email your receipt to receive a license key.'
        : 'Transfer the one-time payment to our Revolut account, then email your receipt to receive a license key.';
    return `<button type="button" class="modal-x" data-close-pay aria-label="Close">&times;</button>
      <button type="button" class="pay-back" data-pay="offer">← Back</button>
      <div class="pay-head">
        <span class="pay-kicker">${ICONS.crown} Revolut checkout</span>
        <h2 id="payTitle">${heading}</h2>
        <p>${intro}</p>
      </div>
      <div class="pay-order">
        <div><b>Folio Pro</b><span>One-time unlock, license key by email</span></div>
        <b>${esc(PRO_CONFIG.price)}</b>
      </div>
      ${linkButton}
      ${pay.link ? `<p class="pay-link-hint">Enter <b>${esc(PRO_CONFIG.price)}</b> on the Revolut page, then email your receipt to receive your key.</p>` : ''}
      ${linkButton && transferBlock ? '<div class="pay-or"><span>or transfer by bank</span></div>' : ''}
      ${transferBlock}
      <button type="button" class="btn btn-ink btn-block" data-pay="activate">I have my license key →</button>
      <p class="pay-note"><b>Why a license key?</b> Pro unlocks only after a key is checked against the store — refunds and chargebacks get turned off automatically. The site never asks for card details and never uploads your CV.</p>`;
  }

  function paywallSuccessHTML(){
    const tplName = pendingTemplate ? (TEMPLATE_META.find(t => t.id === pendingTemplate) || {}).name : '';
    const lic = pro && pro.license;
    return `<button type="button" class="modal-x" data-close-pay aria-label="Close">&times;</button>
      <div class="pay-success">
        <span class="pay-success-icon">${ICONS.check}</span>
        <h2 id="payTitle">Pro is active</h2>
        <p>All 10 templates and watermark-free PDFs are unlocked on this device.${tplName ? ` The <b>${esc(tplName)}</b> template is ready for you.` : ''}</p>
        ${lic && lic.email ? `<p class="pay-success-lic">License verified for <b>${esc(lic.email)}</b>.</p>` : ''}
        <button type="button" class="btn btn-gold btn-block" data-pay="done" data-autofocus>${tplName ? 'Open this template' : 'Start building'}</button>
      </div>`;
  }

  function paywallManageHTML(){
    const since = pro && pro.since ? new Date(pro.since) : null;
    const when = since && !isNaN(since) ? ` since ${since.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}` : '';
    const lic = pro && pro.license;
    const masked = lic && lic.key
      ? (lic.key.length > 12 ? `${lic.key.slice(0, 4)}…${lic.key.slice(-4)}` : lic.key)
      : '';
    const licBlock = lic && lic.key ? `
      <div class="pay-transfer" aria-label="License details">
        <div class="pay-transfer-row"><span>License</span><b class="pay-mono">${esc(masked)}</b></div>
        ${lic.email ? `<div class="pay-transfer-row"><span>Email</span><b>${esc(lic.email)}</b></div>` : ''}
      </div>` : '';
    return `<button type="button" class="modal-x" data-close-pay aria-label="Close">&times;</button>
      <div class="pay-head">
        <span class="pay-kicker">${ICONS.crown} Folio Pro</span>
        <h2 id="payTitle">Pro is active</h2>
        <p>Unlocked on this device${esc(when)}. All 10 templates and watermark-free PDFs are ready for you.</p>
      </div>
      <ul class="pay-list">
        <li>${ICONS.check}<span><b>10 of 10 templates</b> available in the editor.</span></li>
        <li>${ICONS.check}<span><b>Watermark-free PDFs</b> on every template.</span></li>
        <li>${ICONS.check}<span><b>${lic && lic.key ? 'License verified online' : 'Pro code applied'} — stored in this browser.</span></li>
      </ul>
      ${licBlock}
      <button type="button" class="btn btn-gold btn-block" data-pay="done" data-autofocus>Start building</button>
      <div class="pay-alt"><button type="button" class="link-btn pay-danger" data-pay="deactivate">Turn off Pro on this device</button></div>`;
  }

  function renderPaywall(){
    if (payView === 'manage' && !isPro()) payView = 'offer';
    const html = payView === 'checkout' ? paywallCheckoutHTML()
      : payView === 'success' ? paywallSuccessHTML()
      : payView === 'manage' ? paywallManageHTML()
      : paywallOfferHTML();
    const body = $('#payBody');
    if (body) body.innerHTML = html;
    const card = payModal.querySelector('.pay-card');
    if (card) card.scrollTop = 0;
  }

  function focusPaywall(){
    const target = payModal.querySelector('[data-autofocus]') || payModal.querySelector('button, input');
    if (target) target.focus({ preventScroll: true });
  }

  function openPaywall(view){
    payView = view || (isPro() ? 'manage' : 'offer');
    renderPaywall();
    lastPayFocus = document.activeElement;
    payModal.inert = false;
    payModal.classList.add('open');
    payModal.setAttribute('aria-hidden', 'false');
    focusPaywall();
  }

  function closePaywall(){
    payModal.classList.remove('open');
    payModal.setAttribute('aria-hidden', 'true');
    payModal.inert = true;
    payShowCode = false;
    if (pendingTemplate && isPro() && !isLocked(pendingTemplate)){
      state.template = pendingTemplate;
      pendingTemplate = null;
      markOwn(); syncDesignUI(); renderEditor(); renderPreview(); saveNow();
    }
    pendingTemplate = null;
    if (lastPayFocus && typeof lastPayFocus.focus === 'function' && lastPayFocus.isConnected) lastPayFocus.focus();
    lastPayFocus = null;
  }

  function showPayError(msg){
    const err = $('#payError');
    if (!err) return;
    err.textContent = msg;
    err.hidden = false;
  }

  payModal.addEventListener('click', e => {
    if (e.target.closest('[data-close-pay]')){ closePaywall(); return; }

    const toggle = e.target.closest('[data-pay-toggle-code]');
    if (toggle){
      payShowCode = !payShowCode;
      const form = $('#payCodeForm');
      if (form){
        form.hidden = !payShowCode;
        if (payShowCode) $('#payCodeInput').focus();
      }
      return;
    }

    const copy = e.target.closest('[data-copy]');
    if (copy){
      const pay = paymentDetails();
      if (copy.dataset.copy === 'iban') copyText(pay.iban, 'IBAN copied.');
      else if (copy.dataset.copy === 'ref') copyText(orderReference(), 'Payment reference copied.');
      return;
    }

    const act = e.target.closest('[data-pay]');
    if (!act) return;
    const step = act.dataset.pay;

    if (step === 'checkout'){
      payShowCode = false;
      payView = 'checkout'; renderPaywall(); focusPaywall(); return;
    }
    if (step === 'offer'){ payView = 'offer'; renderPaywall(); focusPaywall(); return; }
    if (step === 'activate'){
      payView = 'offer'; payShowCode = true; renderPaywall();
      const input = $('#payCodeInput');
      if (input) input.focus();
      return;
    }
    if (step === 'done'){ closePaywall(); return; }
    if (step === 'deactivate'){
      closePaywall();
      deactivatePro();
      toast('Pro turned off on this device.');
    }
  });

  payModal.addEventListener('submit', async e => {
    if (e.target.id !== 'payCodeForm') return;
    e.preventDefault();
    const form = e.target;
    const input = $('#payCodeInput');
    const btn = form.querySelector('button[type="submit"]');
    const raw = input ? input.value.trim() : '';
    if (!raw){
      showPayError('Enter your license key or Pro code.');
      return;
    }
    const code = normalizeCode(raw);
    if (isValidCode(code)){
      activatePro(code);
      payShowCode = false;
      payView = 'success'; renderPaywall();
      focusPaywall();
      return;
    }
    if (btn && btn.disabled) return;
    if (btn){ btn.disabled = true; btn.textContent = 'Checking…'; }
    let result;
    try {
      result = await verifyLicenseKey(raw);
    } catch (err){
      result = { ok: false, error: 'Could not verify that license key. Try again.' };
    }
    if (btn && btn.isConnected){ btn.disabled = false; btn.textContent = 'Activate'; }
    if (result.ok){
      activatePro('LICENSE', result.license);
      payShowCode = false;
      payView = 'success'; renderPaywall();
      focusPaywall();
    } else {
      showPayError(result.error || 'That license key is not valid. Check it and try again.');
      const again = $('#payCodeInput');
      if (again){ again.focus(); again.select(); }
    }
  });

  $('#upgradeBtn').addEventListener('click', () => {
    openPaywall(isPro() ? 'manage' : 'offer');
  });

  /* ============================================================
     13. TOPBAR, PRINT & MOBIEL
     ============================================================ */
  function openPrintModal(){
    renderPreview();
    if (isPro() && pro && pro.license && licenseStale(pro.license)) revalidateLicense();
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
        note.innerHTML = 'Pro active — your PDF prints without a watermark.';
      } else {
        note.classList.remove('is-pro');
        note.innerHTML = 'Free version: your PDF gets a small footer watermark. <button type="button" class="link-btn" id="printUpgrade">Upgrade to Pro for a clean PDF</button>.';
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
    let pendingLicense = '';
    const codeParam = params.get('code');
    const tplParam = params.get('template');
    const upgradeParam = params.get('upgrade') === '1' || params.get('pro') === '1';
    const paidParam = params.get('paid') === '1';
    const licenseParam = params.get('license');

    if (codeParam){
      const code = normalizeCode(codeParam);
      if (isValidCode(code) && !isPro()){
        pro = { pro: true, code, license: null, since: new Date().toISOString() };
        storePro(pro);
        clearOrderRef();
        mirrorProToAccount(true);
      }
    }
    // ?paid=1 is a return marker: it opens the license-key form, it does not unlock.
    if (paidParam && !isPro()){ payShowCode = true; openUpgrade = true; }
    if (licenseParam) pendingLicense = String(licenseParam).trim().slice(0, 120);
    if (tplParam && TEMPLATES.includes(tplParam)){
      if (isLocked(tplParam)) pendingTemplate = tplParam;
      else { state.template = tplParam; changed = true; }
    }
    if (upgradeParam) openUpgrade = true;

    if (codeParam || tplParam || params.has('upgrade') || params.has('pro') || paidParam || licenseParam){
      history.replaceState(null, '', location.pathname + location.hash);
    }
    return { changed, openUpgrade, pendingLicense };
  }

  // Logging into an account that already has Pro restores the unlock on this device.
  window.addEventListener('folio:authchange', e => {
    const user = e.detail && e.detail.user;
    if (user && user.pro === true && !isPro()){
      pro = { pro: true, code: 'ACCOUNT', since: new Date().toISOString() };
      storePro(pro);
      syncProUI();
      renderEditor();
      renderPreview();
    }
  });

  const boot = handleQuery();
  syncProUI();
  renderEditor({ keepOpen: false });
  renderPreview();
  if (boot.changed) saveState();
  if (boot.pendingLicense && !isPro()){
    payShowCode = true;
    openPaywall('offer');
    verifyLicenseKey(boot.pendingLicense).then(result => {
      if (result.ok){
        activatePro('LICENSE', result.license);
        payShowCode = false;
        payView = 'success'; renderPaywall(); focusPaywall();
      } else {
        const input = $('#payCodeInput');
        if (input) input.value = boot.pendingLicense;
        showPayError(result.error || 'That license key is not valid. Check it and try again.');
      }
    });
  } else if (boot.openUpgrade || pendingTemplate || boot.pendingLicense){
    openPaywall(isPro() ? 'manage' : 'offer');
  }
  if (isPro()) revalidateLicense();

  requestAnimationFrame(() => { fit(); });
  window.addEventListener('load', () => fit());
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => fit());
})();
