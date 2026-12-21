/* ============================================================
   CV STUDIO — CV-MAKER
   Alles werkt lokaal in de browser. Geen server, geen tracking.
   ============================================================ */
(() => {
  'use strict';

  /* ============================================================
     1. DATA & CONSTANTEN
     ============================================================ */
  const STORAGE_KEY = 'cvstudio.v1';
  const A4_HEIGHT_PX = 297 * 96 / 25.4; // 297 mm bij 96 dpi
  const MAX_PHOTO_BYTES = 25 * 1024 * 1024;

  const LEVELS = { 5: 'Moedertaal', 4: 'Vloeiend', 3: 'Goed', 2: 'Redelijk', 1: 'Basis' };
  const ACCENTS = ['#b08d4c', '#14203a', '#2f6b5f', '#8a3b4a', '#4a5a7a', '#a35d2a'];
  const TEMPLATES = ['premium', 'editorial', 'ats'];

  const DEMO = {
    demo: true,
    template: 'premium',
    accent: '#b08d4c',
    photo: null,
    person: {
      name: 'Sanne de Vries',
      role: 'Senior Marketing Manager',
      email: 'sanne.devries@email.nl',
      phone: '+31 6 12 34 56 78',
      location: 'Amsterdam, Nederland',
      website: 'sannedevries.nl',
      linkedin: 'linkedin.com/in/sannedevries',
      summary: 'Resultaatgerichte marketingprofessional met ruim acht jaar ervaring in het opbouwen van sterke merken en het realiseren van duurzame groei. Combineert strategisch inzicht met een hands-on mentaliteit en weet cross-functionele teams mee te nemen in een heldere visie. Sterk in merkpositionering, data-gedreven besluitvorming en het opschalen van campagnes die aantoonbaar bijdragen aan omzet.'
    },
    experience: [
      {
        role: 'Senior Marketing Manager', company: 'Lumina Digital', location: 'Amsterdam',
        start: '2021', end: '', current: true,
        bullets: 'Leidde de volledige herpositionering van het merk, met +38% merkbekendheid en +24% gekwalificeerde leads binnen twaalf maanden.\nStuurde een team van zes marketeers aan en beheerde een budget van €2,4 mln met een gemiddelde ROI van 4,2×.\nOntwikkelde een data-gedreven kanaalstrategie (SEO, SEA, social) die de customer acquisition cost met 31% verlaagde.'
      },
      {
        role: 'Marketing Manager', company: 'Northwind Agency', location: 'Rotterdam',
        start: '2017', end: '2021', current: false,
        bullets: 'Ontwikkelde merk- en campagnestrategieën voor meer dan vijftien B2B- en B2C-klanten in retail, tech en finance.\nWon drie strategische pitches en realiseerde €1,8 mln extra omzetgroei binnen bestaande accounts.\nBouwde een contentteam van vier specialisten op en introduceerde een gestandaardiseerde briefing- en rapportagecyclus.'
      },
      {
        role: 'Digital Marketing Specialist', company: 'Bluebird Media', location: 'Utrecht',
        start: '2015', end: '2017', current: false,
        bullets: 'Beheerde multichannel campagnes en structurele A/B-testen, met een conversiestijging van 22% tot gevolg.\nVerantwoordelijk voor rapportage, attribution en optimalisatie van een maandbudget van €120.000.'
      }
    ],
    education: [
      { degree: 'MSc Marketing Management', school: 'Erasmus Universiteit Rotterdam', start: '2013', end: '2015', note: 'Cum laude' },
      { degree: 'BSc Bedrijfskunde', school: 'Universiteit van Amsterdam', start: '2010', end: '2013', note: '' }
    ],
    skills: ['Merkstrategie', 'Growth marketing', 'Content & SEO', 'Performance marketing', 'Data-analyse', 'Teamleiding', 'Positionering', 'Stakeholdermanagement'],
    languages: [
      { name: 'Nederlands', level: 5 },
      { name: 'Engels', level: 5 },
      { name: 'Duits', level: 3 }
    ],
    tools: ['HubSpot', 'Google Ads', 'Meta Ads', 'GA4', 'Looker Studio', 'Semrush', 'Figma', 'Notion'],
    certs: [
      { name: 'Google Analytics 4 Certification', year: '2024' },
      { name: 'HubSpot Inbound Marketing', year: '2023' },
      { name: 'Google Ads Search & Display', year: '2022' },
      { name: 'Professional Scrum Product Owner I', year: '2021' }
    ],
    extras: 'Mentor bij Female Tech Leaders\nVrijwilliger bij Stichting Groei & Co'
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
      const stored = localStorage.getItem(STORAGE_KEY);
      if (!stored) return clone(DEMO);
      const saved = JSON.parse(stored);
      if (!saved || typeof saved !== 'object' || !saved.person || typeof saved.person !== 'object') return clone(DEMO);
      return normalizeState(saved, { demo: saved.demo === true });
    } catch (err){
      return clone(DEMO);
    }
  }

  function period(a, b, current){
    const end = current ? 'heden' : b;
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
  // Kleur donkerder maken voor leesbare tekst op wit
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

  let state = loadState();
  let saveTimer = null;
  let fitFrame = null;
  let lastFocus = null;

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
      <div class="photo-prev">${state.photo ? `<img src="${state.photo}" alt="Profielfoto">` : esc(initials(state.person.name))}</div>
      <div class="photo-actions">
        <button type="button" class="btn btn-ghost" data-action="pick-photo">Foto kiezen</button>
        ${state.photo ? '<button type="button" class="btn btn-danger" data-action="clear-photo">Verwijderen</button>' : ''}
        <span class="hint">Optioneel · wordt alleen in het Premium-template gebruikt. Wordt lokaal opgeslagen.</span>
      </div>
      <input type="file" id="photoInput" accept="image/*" hidden>
    </div>`;
  }

  function designCard(){
    return `<section class="design-card" aria-label="Ontwerp">
      <div class="design-head">
        <h2>Ontwerp</h2>
        <button type="button" class="link-btn" data-action="load-demo">Voorbeelddata laden</button>
      </div>

      <div class="tpl-grid">
        ${[
          ['premium', 'Premium', 'Met zijbalk'],
          ['editorial', 'Editorial', 'Elegant'],
          ['ats', 'ATS', 'Simpel &amp; veilig']
        ].map(([id, name, sub]) => {
          const on = state.template === id;
          return `<button type="button" class="tpl${on ? ' active' : ''}" data-template="${id}" aria-pressed="${on}">
            <span class="tpl-mini ${id}"></span>
            <b>${name}</b><small>${sub}</small>
          </button>`;
        }).join('')}
      </div>

      <div class="accent-row">
        <span class="lbl">Accent</span>
        ${ACCENTS.map(c => {
          const on = state.accent.toLowerCase() === c;
          return `<button type="button" class="swatch${on ? ' active' : ''}" data-accent="${c}" style="background:${c}" aria-label="Accentkleur ${c}" aria-pressed="${on}"></button>`;
        }).join('')}
        <label class="accent-custom" title="Eigen kleur">
          <input type="color" id="accentCustom" value="${state.accent}" aria-label="Eigen accentkleur">
        </label>
      </div>
    </section>`;
  }

  function demoBanner(){
    if (!state.demo) return '';
    return `<div class="demo-banner" role="status">
      <div>
        <b>Voorbeeldmodus</b>
        <span>Je bekijkt het voorbeeld-CV van Sanne de Vries.</span>
      </div>
      <button type="button" class="btn btn-ink btn-sm" data-action="start-own">Begin met je eigen CV</button>
    </div>`;
  }

  function personalSection(){
    const p = state.person;
    return `<details class="card" data-key="personal">
      ${cardHead('01', 'Persoonlijk &amp; profiel')}
      <div class="card-body">
        ${photoBlock()}
        <div class="grid-2">
          ${field('Volledige naam', 'person.name', p.name, { ph: 'Sanne de Vries', maxlength: 120, autocomplete: 'name' })}
          ${field('Functietitel', 'person.role', p.role, { ph: 'Senior Marketing Manager', maxlength: 120 })}
          ${field('E-mail', 'person.email', p.email, { type: 'email', ph: 'naam@email.nl', maxlength: 140, autocomplete: 'email' })}
          ${field('Telefoon', 'person.phone', p.phone, { type: 'tel', ph: '+31 6 12 34 56 78', maxlength: 60, autocomplete: 'tel' })}
          ${field('Locatie', 'person.location', p.location, { ph: 'Amsterdam, Nederland', maxlength: 120 })}
          ${field('Website', 'person.website', p.website, { ph: 'jouwnaam.nl', maxlength: 160 })}
          ${field('LinkedIn', 'person.linkedin', p.linkedin, { ph: 'linkedin.com/in/jouwprofiel', maxlength: 160 })}
        </div>
        <div class="grid-2" style="margin-top:10px;">
          ${field('Profielschets', 'person.summary', p.summary, { type: 'textarea', rows: 4, maxlength: 1500, ph: 'Vertel in 3–4 zinnen wie je bent, wat je sterk maakt en wat je zoekt.', hint: 'Tip: begin met je rol en ervaring, eindig met een concreet resultaat.' })}
        </div>
      </div>
    </details>`;
  }

  function experienceSection(){
    return `<details class="card" data-key="experience">
      ${cardHead('02', 'Werkervaring')}
      <div class="card-body">
        ${state.experience.map((job, i) => `
          <div class="item">
            <div class="item-head">
              <span>Ervaring ${String(i + 1).padStart(2, '0')}</span>
              <button type="button" class="icon-btn" data-action="del-exp" data-index="${i}" aria-label="Ervaring ${i + 1} verwijderen">${ICONS.trash}</button>
            </div>
            <div class="grid-2">
              ${field('Functietitel', `experience.${i}.role`, job.role, { ph: 'Marketing Manager', maxlength: 160 })}
              ${field('Bedrijf', `experience.${i}.company`, job.company, { ph: 'Bedrijfsnaam', maxlength: 160 })}
              ${field('Locatie', `experience.${i}.location`, job.location, { ph: 'Amsterdam', maxlength: 120 })}
              ${field('Periode start', `experience.${i}.start`, job.start, { ph: '2021', maxlength: 40 })}
              ${field('Periode eind', `experience.${i}.end`, job.end, { ph: '2024', maxlength: 40, disabled: !!job.current })}
            </div>
            <label class="check"><input type="checkbox" data-path="experience.${i}.current" ${job.current ? 'checked' : ''}> Huidige functie</label>
            <div style="margin-top:10px;">
              ${field('Beschrijving · één punt per regel', `experience.${i}.bullets`, job.bullets, { type: 'textarea', rows: 3, maxlength: 4000, ph: 'Behaalde resultaten, verantwoordelijkheden, cijfers…', hint: 'Begin elk punt met een werkwoord en voeg cijfers toe waar het kan.' })}
            </div>
          </div>
        `).join('')}
        <button type="button" class="add-btn" data-action="add-exp">+ Werkervaring toevoegen</button>
      </div>
    </details>`;
  }

  function educationSection(){
    return `<details class="card" data-key="education">
      ${cardHead('03', 'Opleiding')}
      <div class="card-body">
        ${state.education.map((edu, i) => `
          <div class="item">
            <div class="item-head">
              <span>Opleiding ${String(i + 1).padStart(2, '0')}</span>
              <button type="button" class="icon-btn" data-action="del-edu" data-index="${i}" aria-label="Opleiding ${i + 1} verwijderen">${ICONS.trash}</button>
            </div>
            <div class="grid-2">
              ${field('Diploma / titel', `education.${i}.degree`, edu.degree, { ph: 'MSc Marketing Management', maxlength: 160 })}
              ${field('Instelling', `education.${i}.school`, edu.school, { ph: 'Universiteit van Amsterdam', maxlength: 160 })}
              ${field('Start', `education.${i}.start`, edu.start, { ph: '2013', maxlength: 40 })}
              ${field('Eind', `education.${i}.end`, edu.end, { ph: '2015', maxlength: 40 })}
              ${field('Bijzonderheid (optioneel)', `education.${i}.note`, edu.note, { ph: 'Cum laude', maxlength: 120 })}
            </div>
          </div>
        `).join('')}
        <button type="button" class="add-btn" data-action="add-edu">+ Opleiding toevoegen</button>
      </div>
    </details>`;
  }

  function skillsSection(){
    return `<details class="card" data-key="skills">
      ${cardHead('04', 'Vaardigheden')}
      <div class="card-body">
        <div class="chips-box" data-chips="skills">
          ${state.skills.map((s, i) => `<span class="chip">${esc(s)}<button type="button" data-action="del-skill" data-index="${i}" aria-label="${esc(s)} verwijderen">×</button></span>`).join('')}
          <input id="skillInput" placeholder="Typ een vaardigheid en druk op Enter" aria-label="Vaardigheid toevoegen" maxlength="80">
        </div>
        <p class="hint" style="margin-top:7px;font-size:.64rem;color:var(--muted);">Druk op Enter of komma om toe te voegen. Houd het bij 8–10 sterke vaardigheden.</p>
      </div>
    </details>`;
  }

  function languagesSection(){
    return `<details class="card" data-key="languages">
      ${cardHead('05', 'Talen')}
      <div class="card-body">
        ${state.languages.map((l, i) => `
          <div class="lang-row">
            <input data-path="languages.${i}.name" value="${esc(l.name)}" placeholder="Taal" aria-label="Taal ${i + 1}" maxlength="60">
            <select data-path="languages.${i}.level" aria-label="Niveau van taal ${i + 1}">
              ${Object.entries(LEVELS).sort((a, b) => Number(b[0]) - Number(a[0])).map(([v, label]) => `<option value="${v}" ${Number(l.level) === Number(v) ? 'selected' : ''}>${label}</option>`).join('')}
            </select>
            <button type="button" class="icon-btn" data-action="del-lang" data-index="${i}" aria-label="Taal ${i + 1} verwijderen">${ICONS.trash}</button>
          </div>
        `).join('')}
        <button type="button" class="add-btn" data-action="add-lang" style="margin-top:10px;">+ Taal toevoegen</button>
      </div>
    </details>`;
  }

  function toolsSection(){
    return `<details class="card" data-key="tools">
      ${cardHead('06', 'Tools &amp; software')}
      <div class="card-body">
        <div class="chips-box" data-chips="tools">
          ${state.tools.map((s, i) => `<span class="chip">${esc(s)}<button type="button" data-action="del-tool" data-index="${i}" aria-label="${esc(s)} verwijderen">×</button></span>`).join('')}
          <input id="toolInput" placeholder="Bijv. Figma, Excel, Jira…" aria-label="Tool toevoegen" maxlength="80">
        </div>
      </div>
    </details>`;
  }

  function certsSection(){
    return `<details class="card" data-key="certs">
      ${cardHead('07', 'Certificaten')}
      <div class="card-body">
        ${state.certs.map((c, i) => `
          <div class="cert-row">
            <input data-path="certs.${i}.name" value="${esc(c.name)}" placeholder="Naam certificaat" aria-label="Certificaat ${i + 1}" maxlength="140">
            <input data-path="certs.${i}.year" value="${esc(c.year)}" placeholder="Jaar" aria-label="Jaar van certificaat ${i + 1}" maxlength="20">
            <button type="button" class="icon-btn" data-action="del-cert" data-index="${i}" aria-label="Certificaat ${i + 1} verwijderen">${ICONS.trash}</button>
          </div>
        `).join('')}
        <button type="button" class="add-btn" data-action="add-cert" style="margin-top:10px;">+ Certificaat toevoegen</button>
      </div>
    </details>`;
  }

  function extrasSection(){
    return `<details class="card" data-key="extras">
      ${cardHead('08', "Extra's")}
      <div class="card-body">
        ${field('Nevenactiviteiten, interesses, vrijwilligerswerk', 'extras', state.extras, { type: 'textarea', rows: 3, maxlength: 1500, ph: 'Mentor bij…\nVrijwilliger bij…', hint: 'Eén regel per item. Houd het kort en relevant.' })}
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
        <h1>Maak je CV</h1>
        <p>Vul je gegevens in — het voorbeeld past zich direct aan.</p>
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
          <button type="button" data-action="export-backup">Back-up opslaan</button>
          <span class="foot-sep" aria-hidden="true">·</span>
          <button type="button" data-action="import-backup">Back-up laden</button>
          <span class="foot-sep" aria-hidden="true">·</span>
          <button type="button" class="foot-danger" data-action="reset-all">Alles wissen</button>
        </div>
        <p>Je gegevens blijven lokaal in deze browser en worden nooit verstuurd.<br>
        <a href="voorbeeld/persoonlijke-website.html" target="_blank" rel="noopener">Bekijk een voorbeeld van een persoonlijke CV-website</a></p>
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
          <h3>${esc(j.role) || 'Functietitel'}</h3>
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
          <strong>${esc(e.degree) || 'Opleiding'}</strong>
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
          <h2>Talen</h2>
          <ul class="cvp-langs">${langs.map(l => `<li class="cvp-lang"><span>${esc(l.name)}</span><span class="cvp-dots">${[1, 2, 3, 4, 5].map(n => `<i class="${n <= Number(l.level) ? 'on' : ''}"></i>`).join('')}</span></li>`).join('')}</ul>
        </div>` : ''}

        ${state.tools.length ? `<div class="cvp-block"><h2>Tools</h2><p class="cvp-note">${state.tools.map(esc).join(' · ')}</p></div>` : ''}

        ${has(state.extras) ? `<div class="cvp-block"><h2>Extra's</h2><div class="cvp-note">${lines(state.extras).map(l => `<p>${esc(l)}</p>`).join('')}</div></div>` : ''}

        <div class="cvp-foot">Curriculum Vitae · ${new Date().getFullYear()}</div>
      </aside>

      <div class="cvp-main">
        <p class="cvp-eyebrow">Curriculum Vitae</p>
        <h1 class="cvp-name">${esc(p.name) || 'Jouw naam'}</h1>
        ${has(p.role) ? `<p class="cvp-role">${esc(p.role)}</p>` : ''}
        <div class="cvp-rule"></div>

        ${has(p.summary) ? `<div class="cvp-sec"><h2>Profiel</h2><p class="cvp-profile">${esc(p.summary)}</p></div>` : ''}

        ${state.experience.some(j => has(j.role) || has(j.company)) ? `<div class="cvp-sec"><h2>Werkervaring</h2>${jobsHTML(state.experience, 'cvp')}</div>` : ''}

        ${state.education.some(e => has(e.degree) || has(e.school)) ? `<div class="cvp-sec"><h2>Opleiding</h2>${educationHTML(state.education, 'cvp')}</div>` : ''}

        ${state.certs.some(c => has(c.name)) ? `<div class="cvp-sec"><h2>Certificaten</h2><div class="cvp-certs">${certsHTML('cvp')}</div></div>` : ''}
      </div>
    </div>`;
  }

  function editorialTemplate(){
    const p = state.person;
    const contacts = [p.location, p.phone, p.email, p.linkedin, p.website].filter(has);

    return `<div class="cv-editorial">
      <header class="cve-top">
        <div>
          <h1 class="cve-name">${esc(p.name) || 'Jouw naam'}</h1>
          ${has(p.role) ? `<p class="cve-role">${esc(p.role)}</p>` : ''}
        </div>
        ${contacts.length ? `<div class="cve-contact">${contacts.map(c => `<div>${esc(c)}</div>`).join('')}</div>` : ''}
      </header>

      ${has(p.summary) ? `<section class="cve-sec"><h2><i>01</i> Profiel</h2><p class="cve-profile">${esc(p.summary)}</p></section>` : ''}

      ${state.experience.some(j => has(j.role) || has(j.company)) ? `<section class="cve-sec"><h2><i>02</i> Werkervaring</h2>${jobsHTML(state.experience, 'cve')}</section>` : ''}

      ${state.education.some(e => has(e.degree) || has(e.school)) ? `<section class="cve-sec"><h2><i>03</i> Opleiding</h2>${educationHTML(state.education, 'cve')}</section>` : ''}

      ${state.skills.length ? `<section class="cve-sec"><h2><i>04</i> Vaardigheden</h2><div class="cve-chips">${state.skills.map(s => `<span>${esc(s)}</span>`).join('')}</div></section>` : ''}

      <div class="cve-bottom">
        ${state.certs.some(c => has(c.name)) ? `<section class="cve-sec"><h2><i>05</i> Certificaten</h2><div class="cve-certs">${certsHTML('cve')}</div></section>` : '<div></div>'}
        ${state.languages.some(l => has(l.name)) ? `<section class="cve-sec"><h2><i>06</i> Talen</h2><div class="cve-langs">${state.languages.filter(l => has(l.name)).map(l => `<div>${esc(l.name)} <span>${LEVELS[l.level] || ''}</span></div>`).join('')}</div></section>` : ''}
      </div>

      ${has(state.extras) ? `<section class="cve-sec"><h2><i>07</i> Extra's</h2><div class="cve-certs">${lines(state.extras).map(l => `<div><span class="cve-cert-name">${esc(l)}</span></div>`).join('')}</div></section>` : ''}
    </div>`;
  }

  function atsTemplate(){
    const p = state.person;
    const contact = [p.location, p.phone, p.email, p.linkedin, p.website].filter(has);
    const skills = [
      state.skills.length ? `<div class="ats-skill"><b>Vaardigheden</b><span>${state.skills.map(esc).join(', ')}</span></div>` : '',
      state.tools.length ? `<div class="ats-skill"><b>Tools</b><span>${state.tools.map(esc).join(', ')}</span></div>` : '',
      state.languages.some(l => has(l.name)) ? `<div class="ats-skill"><b>Talen</b><span>${state.languages.filter(l => has(l.name)).map(l => `${esc(l.name)} (${LEVELS[l.level] || ''})`).join(', ')}</span></div>` : ''
    ].join('');

    return `<div class="cv-ats">
      <header class="ats-head">
        <h1 class="ats-name">${esc(p.name) || 'Jouw naam'}</h1>
        ${has(p.role) ? `<p class="ats-role">${esc(p.role)}</p>` : ''}
        ${contact.length ? `<p class="ats-contact">${contact.map(c => `<span>${esc(c)}</span>`).join('')}</p>` : ''}
      </header>

      ${has(p.summary) ? `<section class="ats-sec"><h2>Profiel</h2><p>${esc(p.summary)}</p></section>` : ''}

      ${state.experience.some(j => has(j.role) || has(j.company)) ? `<section class="ats-sec"><h2>Werkervaring</h2>
        ${state.experience.filter(j => has(j.role) || has(j.company)).map(j => {
          const when = period(j.start, j.end, j.current);
          const company = [j.company, j.location].filter(has).join(' · ');
          return `<div class="ats-job">
            <div class="ats-job-head"><h3>${esc(j.role) || 'Functietitel'}</h3>${when ? `<span class="ats-when">${esc(when)}</span>` : ''}</div>
            ${company ? `<p class="ats-company">${esc(company)}</p>` : ''}
            ${lines(j.bullets).length ? `<ul>${lines(j.bullets).map(b => `<li>${esc(b)}</li>`).join('')}</ul>` : ''}
          </div>`;
        }).join('')}
      </section>` : ''}

      ${state.education.some(e => has(e.degree) || has(e.school)) ? `<section class="ats-sec"><h2>Opleiding</h2>
        ${state.education.filter(e => has(e.degree) || has(e.school)).map(e => {
          const when = period(e.start, e.end, false);
          return `<div class="ats-edu">
            <div><strong>${esc(e.degree) || 'Opleiding'}</strong><span>${esc([e.school, e.note].filter(has).join(' · '))}</span></div>
            ${when ? `<span class="ats-when">${esc(when)}</span>` : ''}
          </div>`;
        }).join('')}
      </section>` : ''}

      ${skills ? `<section class="ats-sec"><h2>Vaardigheden</h2>${skills}</section>` : ''}

      ${state.certs.some(c => has(c.name)) ? `<section class="ats-sec"><h2>Certificaten</h2><ul class="ats-certs">${state.certs.filter(c => has(c.name)).map(c => `<li>${esc(c.name)}${has(c.year) ? ` — ${esc(c.year)}` : ''}</li>`).join('')}</ul></section>` : ''}

      ${has(state.extras) ? `<section class="ats-sec"><h2>Extra's</h2><ul class="ats-certs">${lines(state.extras).map(l => `<li>${esc(l)}</li>`).join('')}</ul></section>` : ''}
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
    info.textContent = `A4 · ${pages} pagina${pages > 1 ? "'s" : ''}`;
    info.classList.toggle('warn', pages > 1);
    info.title = pages > 1 ? 'Je CV is langer dan één A4. Inkorten wordt aangeraden.' : 'Past op één A4.';
    document.documentElement.dataset.cvPages = String(pages);
    document.documentElement.dataset.cvHeight = String(paper.offsetHeight);
    return pages;
  }

  function renderPreview(){
    const templates = { premium: premiumTemplate, editorial: editorialTemplate, ats: atsTemplate };
    const build = templates[state.template] || premiumTemplate;
    paper.style.setProperty('--accent', state.accent);
    paper.style.setProperty('--accent-soft', hexToRgba(state.accent, .12));
    paper.style.setProperty('--accent-line', hexToRgba(state.accent, .35));
    paper.style.setProperty('--accent-ink', shade(state.accent, -.18));
    paper.innerHTML = build();
    fit();
    updatePageInfo();
  }

  /* ============================================================
     8. STATE BIJWERKEN & OPSLAAN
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
    label.textContent = mode === 'saving' ? 'Opslaan…' : mode === 'error' ? 'Niet opgeslagen' : 'Opgeslagen';
  }

  function saveState(){
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      return 'ok';
    } catch (err){
      // Fotobestand te groot? Probeer zonder foto.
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
    if (result === 'fail') toast('Opslaan mislukt — de browseropslag is vol of geblokkeerd. Maak een back-up.');
    else if (result === 'nophoto') toast('De foto paste niet in de opslag. De rest van je CV is bewaard.');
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
        if (!state.demo && !confirm('Je huidige gegevens wissen en met een leeg CV beginnen?')) return;
        resetToEmpty();
        toast('Leeg CV klaar — vul links je gegevens in.');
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
        toast('Foto verwijderd.');
        break;

      case 'load-demo': {
        if (!state.demo && !confirm('Voorbeelddata laden? Je huidige gegevens worden overschreven.')) return;
        const tpl = state.template, acc = state.accent;
        state = clone(DEMO);
        state.template = tpl;
        state.accent = acc;
        renderEditor(); renderPreview(); saveNow();
        toast('Voorbeelddata geladen.');
        break;
      }
      case 'reset-all':
        if (confirm('Alles wissen en met een leeg CV beginnen?')){
          resetToEmpty();
          toast('Leeg CV aangemaakt. Vul je gegevens in.');
        }
        break;

      case 'export-backup':
        exportBackup();
        break;
      case 'import-backup':
        pickBackup();
        break;
    }
  }

  /* ============================================================
     10. FOTO, BACK-UP & IMPORT
     ============================================================ */
  function handlePhoto(file){
    if (!file.type.startsWith('image/')){ toast('Kies een afbeeldingsbestand.'); return; }
    if (file.size > MAX_PHOTO_BYTES){ toast('Deze afbeelding is te groot (max. 25 MB).'); return; }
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
      toast('Foto toegevoegd.');
    };
    img.onerror = () => { URL.revokeObjectURL(url); toast('Deze afbeelding kon niet worden gelezen.'); };
    img.src = url;
  }

  function exportBackup(){
    const payload = { app: 'cv-studio', version: 1, exportedAt: new Date().toISOString(), state };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cv-studio-${slugify(state.person.name)}-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    toast('Back-up gedownload.');
  }

  function importBackupFile(file){
    if (file.size > 6 * 1024 * 1024){ toast('Dit bestand is te groot (max. 6 MB).'); return; }
    const reader = new FileReader();
    reader.onload = () => {
      let parsed;
      try {
        parsed = JSON.parse(String(reader.result));
      } catch (err){
        toast('Dit is geen geldig back-upbestand.');
        return;
      }
      const source = parsed && parsed.app === 'cv-studio' && parsed.state ? parsed.state : parsed;
      if (!source || typeof source !== 'object' || !source.person || typeof source.person !== 'object'){
        toast('Dit is geen geldig CV Studio-bestand.');
        return;
      }
      if (!confirm('Back-up laden? Je huidige gegevens worden overschreven.')) return;
      state = normalizeState(source, { demo: false });
      renderEditor({ keepOpen: false });
      renderPreview();
      saveNow();
      toast('Back-up geladen.');
    };
    reader.onerror = () => toast('Het bestand kon niet worden gelezen.');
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
      state.template = tpl.dataset.template;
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

  // Chips toevoegen met Enter, komma of puntkomma; Backspace verwijdert de laatste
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
        toast('Maximaal 30 items per lijst.');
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
     12. TOPBAR, PRINT & MOBIEL
     ============================================================ */
  function openPrintModal(){
    renderPreview();
    const pages = pageCount();
    const status = $('#printStatus');
    status.textContent = pages > 1
      ? `Let op: je CV is ${pages} pagina's lang. Kort wat in voor één A4.`
      : 'Je CV past op één A4.';
    status.classList.toggle('warn', pages > 1);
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

  $('#pdfBtn').addEventListener('click', openPrintModal);
  $('#confirmPrint').addEventListener('click', () => {
    closePrintModal();
    renderPreview();
    setTimeout(() => window.print(), 80);
  });
  printModal.addEventListener('click', e => {
    if (e.target.closest('[data-close-modal]')) closePrintModal();
  });
  document.addEventListener('keydown', e => {
    if (!printModal.classList.contains('open')) return;
    if (e.key === 'Escape'){ closePrintModal(); return; }
    if (e.key === 'Tab'){
      const focusables = [...printModal.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')]
        .filter(el => !el.disabled && el.offsetParent !== null);
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first){ e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last){ e.preventDefault(); first.focus(); }
    }
  });

  $('#clearBtn').addEventListener('click', () => {
    if (!confirm('Alle gegevens wissen en met een leeg CV beginnen?')) return;
    resetToEmpty();
    toast('Leeg CV aangemaakt. Vul je gegevens in.');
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
     13. START
     ============================================================ */
  renderEditor({ keepOpen: false });
  renderPreview();
  requestAnimationFrame(() => { fit(); });
  window.addEventListener('load', () => fit());
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => fit());
})();
