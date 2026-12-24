/* Folio Pro template bundle static mirror.
   Used only by static builds with no backend reachable (GitHub Pages). Server deployments
   block this path and serve protected/pro.js exclusively to Pro accounts via /api/pro/bundle.js. */
(function(){
  'use strict';
  const templates = {};
  const DESTRUCTURE = 'const { state, esc, has, lines, period, initials, LEVELS, contactItems, jobsHTML, educationHTML, certsHTML, slugify } = ctx;';
  templates.modern = function(ctx){
    const { state, esc, has, lines, period, initials, LEVELS, contactItems, jobsHTML, educationHTML, certsHTML, slugify } = ctx;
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

  templates.bold = function(ctx){
    const { state, esc, has, lines, period, initials, LEVELS, contactItems, jobsHTML, educationHTML, certsHTML, slugify } = ctx;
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
          ${state.photo ? `<div class="cvb-photo"><img src="${state.photo}" alt=""></div>` : `<div class="cvb-mono">${esc(initials(p.name))}</div>`}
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

  templates.minimal = function(ctx){
    const { state, esc, has, lines, period, initials, LEVELS, contactItems, jobsHTML, educationHTML, certsHTML, slugify } = ctx;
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

  templates.elegant = function(ctx){
    const { state, esc, has, lines, period, initials, LEVELS, contactItems, jobsHTML, educationHTML, certsHTML, slugify } = ctx;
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

  templates.tech = function(ctx){
    const { state, esc, has, lines, period, initials, LEVELS, contactItems, jobsHTML, educationHTML, certsHTML, slugify } = ctx;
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

  templates.executive = function(ctx){
    const { state, esc, has, lines, period, initials, LEVELS, contactItems, jobsHTML, educationHTML, certsHTML, slugify } = ctx;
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

  templates.creative = function(ctx){
    const { state, esc, has, lines, period, initials, LEVELS, contactItems, jobsHTML, educationHTML, certsHTML, slugify } = ctx;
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

  window.FolioProBundle = { templates };
})();
