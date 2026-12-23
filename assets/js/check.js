/* ============================================================
   FOLIO — CV-check orders (check.html)
   Account-backed order flow: pick a package, get a REV-XXXXXXXX
   reference, pay by hand through Revolut, confirm the payment,
   wait for approval, send the CV in on-site and read the result.
   ============================================================ */
(() => {
  'use strict';

  const $ = sel => document.querySelector(sel);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const FALLBACK_REVOLUT = {
    link: 'https://revolut.me/vinced08',
    bank: 'Revolut',
    holder: 'Vince d',
    iban: 'NL78REVO4930565251'
  };
  const REF_RE = /^REV-[A-F0-9]{8}$/;

  const els = {
    panel: $('#checkPanel'),
    loading: $('#checkLoading'),
    gate: $('#checkGate'),
    staticBox: $('#checkStatic'),
    app: $('#checkApp'),
    user: $('#checkUser'),
    refresh: $('#checkRefresh'),
    empty: $('#checkEmpty'),
    notice: $('#checkNotice'),
    order: $('#checkOrder'),
    history: $('#checkHistory')
  };
  if (!els.panel) return;

  const state = {
    user: null,
    packages: [],
    revolut: { ...FALLBACK_REVOLUT },
    orders: [],
    loaded: false,
    busy: false,
    pendingPackage: '',
    notice: null,
    noticeTimer: null,
    editIntakeRef: ''
  };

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
    try {
      const res = await fetch(path, opts);
      let data = null;
      try { data = await res.json(); } catch (err){ data = null; }
      if (!data || typeof data !== 'object') data = { error: 'Onverwacht antwoord van de server. Probeer het opnieuw.' };
      return { ok: res.ok, status: res.status, data };
    } catch (err){
      return { ok: false, status: 0, data: { error: 'Geen verbinding met de Folio-server. Probeer het opnieuw.' } };
    } finally {
      clearTimeout(timer);
    }
  }

  function isStaticMode(){
    return document.documentElement.dataset.mode === 'static';
  }

  /* ---------- Notice / toast ---------- */

  function showNotice(message, kind){
    if (!els.notice) return;
    clearTimeout(state.noticeTimer);
    if (!message){ els.notice.hidden = true; els.notice.textContent = ''; return; }
    els.notice.textContent = message;
    els.notice.className = 'check-notice' + (kind ? ' is-' + kind : '');
    els.notice.hidden = false;
    state.notice = { message, kind: kind || 'info' };
    state.noticeTimer = setTimeout(() => {
      if (els.notice && els.notice.textContent === message) els.notice.hidden = true;
    }, kind === 'error' ? 9000 : 6000);
  }

  function showNoticePersistent(message, kind){
    if (!els.notice) return;
    clearTimeout(state.noticeTimer);
    els.notice.textContent = message || '';
    els.notice.className = 'check-notice' + (kind ? ' is-' + kind : '');
    els.notice.hidden = !message;
  }

  /* ---------- Copy ---------- */

  async function copyText(text){
    try {
      if (navigator.clipboard && window.isSecureContext){
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (err){ /* fall through to the textarea path */ }
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch (err){
      return false;
    }
  }

  /* ---------- Data loading ---------- */

  async function loadPackages(){
    const res = await api('/api/check/packages');
    if (res.ok){
      if (Array.isArray(res.data.packages)) state.packages = res.data.packages;
      if (res.data.revolut) state.revolut = { ...FALLBACK_REVOLUT, ...res.data.revolut };
    }
  }

  async function loadOrders(options = {}){
    if (!state.user) return false;
    if (!options.silent) els.refresh && (els.refresh.disabled = true);
    const res = await api('/api/check/orders');
    if (els.refresh) els.refresh.disabled = false;
    if (!res.ok){
      if (res.status === 401){
        state.user = null;
        state.orders = [];
        render();
        return false;
      }
      if (!options.silent) showNotice(res.data.error || 'Je CV-check kon niet worden geladen.', 'error');
      return false;
    }
    if (Array.isArray(res.data.packages) && !state.packages.length) state.packages = res.data.packages;
    if (res.data.revolut) state.revolut = { ...FALLBACK_REVOLUT, ...res.data.revolut };
    const rows = Array.isArray(res.data.orders) ? res.data.orders : [];
    state.orders = rows.slice().sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
    state.loaded = true;
    return true;
  }

  /* ---------- Status helpers ---------- */

  const ACTIVE_STATUSES = ['pending', 'submitted', 'approved'];

  function statusInfo(order){
    if (order.status === 'pending') return { key: 'pending', label: 'Wacht op betaling' };
    if (order.status === 'submitted') return { key: 'submitted', label: 'Betaling gemeld — wordt gecontroleerd' };
    if (order.status === 'approved'){
      return order.intakeAt
        ? { key: 'approved', label: 'CV ontvangen — in behandeling' }
        : { key: 'approved', label: 'Betaling goedgekeurd — stuur je CV' };
    }
    if (order.status === 'delivered') return { key: 'delivered', label: 'Resultaat klaar' };
    if (order.status === 'rejected') return { key: 'rejected', label: 'Afgewezen' };
    if (order.status === 'canceled') return { key: 'canceled', label: 'Geannuleerd' };
    return { key: 'pending', label: order.status || 'Onbekend' };
  }

  function statusBadge(order){
    const info = statusInfo(order);
    return `<span class="check-badge is-${esc(info.key)}">${esc(info.label)}</span>`;
  }

  function fmtDate(iso){
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleString('nl-NL', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  }

  function activeOrder(){
    return state.orders.find(o => ACTIVE_STATUSES.includes(o.status)) || null;
  }

  function packageLabel(order){
    if (order.packageLabel) return order.packageLabel;
    const pkg = state.packages.find(p => p.id === order.packageId);
    return pkg ? pkg.label : order.packageId;
  }

  function packageAmount(order){
    if (order.amountLabel) return order.amountLabel;
    const pkg = state.packages.find(p => p.id === order.packageId);
    return pkg ? pkg.amountLabel : '';
  }

  function primaryOrder(){
    const active = activeOrder();
    if (active) return active;
    const delivered = state.orders.find(o => o.status === 'delivered');
    if (delivered) return delivered;
    return state.orders[0] || null;
  }

  /* ---------- Rendering: active order ---------- */

  function renderPending(order){
    const rev = state.revolut;
    const amount = packageAmount(order) || '';
    return `
      <div class="check-step">
        <span class="check-step-num">1</span>
        <div>
          <h3>Betaal ${esc(amount)} met je referentiecode</h3>
          <p>Open Revolut, betaal <b>${esc(amount)}</b> aan <b>${esc(rev.holder || 'Vince d')}</b> en zet deze code in de omschrijving:</p>
          <div class="check-ref">
            <code class="check-ref-code" id="checkRefCode">${esc(order.reference)}</code>
            <button type="button" class="btn btn-ghost btn-sm" data-copy="${esc(order.reference)}">Kopieer code</button>
          </div>
          <div class="check-pay-actions">
            <a class="btn btn-gold" href="${esc(rev.link)}" target="_blank" rel="noopener">Betaal via Revolut <svg class="ico" aria-hidden="true"><use href="#i-arrow-up-right"></use></svg></a>
            <a class="btn btn-soft" href="#bestel" data-focus-confirm>Ik heb betaald</a>
          </div>
          <details class="check-bank">
            <summary>Liever een gewone bankoverschrijving?</summary>
            <dl>
              <div><dt>Naam</dt><dd>${esc(rev.holder || 'Vince d')}</dd></div>
              <div><dt>IBAN</dt><dd><code>${esc(rev.iban || 'NL78REVO4930565251')}</code> <button type="button" class="fx-link" data-copy="${esc(rev.iban || 'NL78REVO4930565251')}">Kopieer</button></dd></div>
              <div><dt>Bank</dt><dd>${esc(rev.bank || 'Revolut')}</dd></div>
              <div><dt>Bedrag</dt><dd>${esc(amount)}</dd></div>
              <div><dt>Omschrijving</dt><dd><code>${esc(order.reference)}</code></dd></div>
            </dl>
          </details>
        </div>
      </div>

      <form class="check-step check-confirm" id="checkConfirmForm" novalidate>
        <span class="check-step-num">2</span>
        <div>
          <h3>Heb je betaald? Meld het hier</h3>
          <p>Ik controleer de betaling met de hand. Zodra die binnen is, krijg je groen licht om je CV in te sturen.</p>
          <div class="check-grid">
            <label class="check-field">
              <span>Naam op je betaling <small>(optioneel)</small></span>
              <input type="text" name="payerName" maxlength="80" autocomplete="name" placeholder="Zoals je hebt betaald">
            </label>
            <label class="check-field">
              <span>Omschrijving of notitie <small>(optioneel)</small></span>
              <input type="text" name="payNote" maxlength="300" placeholder="Bijv. betaald via Bunq, 14:32">
            </label>
          </div>
          <div class="check-actions">
            <button type="submit" class="btn btn-gold" id="checkConfirmBtn">Ik heb betaald — controleer mijn betaling</button>
            <button type="button" class="btn btn-ghost btn-sm" id="checkCancelBtn">Bestelling annuleren</button>
          </div>
        </div>
      </form>`;
  }

  function renderSubmitted(order){
    const payer = [order.payerName ? `Naam: ${order.payerName}` : '', order.payNote ? `Notitie: ${order.payNote}` : ''].filter(Boolean).join(' · ');
    return `
      <div class="check-step">
        <span class="check-step-num">2</span>
        <div>
          <h3>Betaling gemeld</h3>
          <p>Ik controleer of <b>${esc(packageAmount(order))}</b> met code <code>${esc(order.reference)}</code> is binnengekomen. Zodra dat klopt, wordt dit scherm groen en kun je je CV hieronder invullen.</p>
          ${payer ? `<p class="check-meta">${esc(payer)} · gemeld ${esc(fmtDate(order.confirmedAt))}</p>` : `<p class="check-meta">Gemeld ${esc(fmtDate(order.confirmedAt))}</p>`}
          <p class="check-wait"><span class="check-wait-dot" aria-hidden="true"></span>Meestal binnen een paar uur. Pagina niet weg? Klik op “Vernieuw status”.</p>
        </div>
      </div>`;
  }

  function renderIntakeSummary(order){
    const note = order.intakeNote ? `<div class="check-meta"><b>Notitie:</b> ${esc(order.intakeNote)}</div>` : '';
    const vacancy = order.vacancyText
      ? `<details class="check-bank"><summary>Vacaturetekst</summary><pre class="check-pre">${esc(order.vacancyText)}</pre></details>`
      : '';
    return `
      <div class="check-step">
        <span class="check-step-num">3</span>
        <div>
          <h3>Je CV is ontvangen</h3>
          <p>Ik ben ermee bezig. Je krijgt bericht in je account zodra het commentaar en de herschreven versie klaar zijn. Je kunt je CV-tekst hieronder nog aanpassen zolang het resultaat niet klaar is.</p>
          ${note}
          <details class="check-bank" open>
            <summary>Mijn ingestuurde CV</summary>
            <pre class="check-pre">${esc(order.cvText)}</pre>
          </details>
          ${vacancy}
          <div class="check-actions">
            <button type="button" class="btn btn-soft btn-sm" data-edit-intake="${esc(order.reference)}">CV-tekst aanpassen</button>
          </div>
        </div>
      </div>`;
  }

  function renderIntakeForm(order){
    return `
      <form class="check-step check-intake" id="checkIntakeForm" novalidate>
        <span class="check-step-num">3</span>
        <div>
          <h3>Stuur je CV in</h3>
          <p>Plak de volledige tekst van je CV. Hoe completer, hoe scherper het commentaar. ${order.packageId === 'rush' ? 'Voor Spoed is de vacaturetekst belangrijk: daar stem ik de brief op af.' : 'Een vacature erbij is optioneel, maar maakt het commentaar gerichter.'}</p>
          <label class="check-field">
            <span>CV-tekst <small>(minimaal 30 tekens)</small></span>
            <textarea name="cvText" rows="12" required maxlength="12000" placeholder="Plak hier de tekst van je CV…">${esc(order.cvText || '')}</textarea>
          </label>
          <label class="check-field">
            <span>Vacaturetekst <small>(optioneel${order.packageId === 'rush' ? ', aanbevolen voor Spoed' : ''})</small></span>
            <textarea name="vacancyText" rows="5" maxlength="4000" placeholder="Plak hier de vacature waarop je solliciteert…">${esc(order.vacancyText || '')}</textarea>
          </label>
          <label class="check-field">
            <span>Notitie voor mij <small>(optioneel)</small></span>
            <textarea name="intakeNote" rows="3" maxlength="1500" placeholder="Bijv. twijfels over een rol, gewenste richting, deadline…">${esc(order.intakeNote || '')}</textarea>
          </label>
          <div class="check-actions">
            <button type="submit" class="btn btn-gold" id="checkIntakeBtn">Stuur mijn CV in</button>
            ${order.intakeAt ? `<button type="button" class="btn btn-ghost btn-sm" data-cancel-edit="${esc(order.reference)}">Annuleren</button>` : ''}
          </div>
        </div>
      </form>`;
  }

  function renderResult(order){
    const rewritten = order.rewritten
      ? `<div class="check-result-block">
          <div class="check-result-head">
            <h4>Herschreven CV</h4>
            <button type="button" class="btn btn-ghost btn-sm" data-copy-text="${esc(order.reference)}-rewritten">Kopieer</button>
          </div>
          <pre class="check-pre check-pre-result" id="checkText-${esc(order.reference)}-rewritten">${esc(order.rewritten)}</pre>
        </div>`
      : '';
    const feedback = order.feedback
      ? `<div class="check-result-block">
          <div class="check-result-head">
            <h4>Commentaar</h4>
            <button type="button" class="btn btn-ghost btn-sm" data-copy-text="${esc(order.reference)}-feedback">Kopieer</button>
          </div>
          <pre class="check-pre check-pre-result" id="checkText-${esc(order.reference)}-feedback">${esc(order.feedback)}</pre>
        </div>`
      : '';
    return `
      <div class="check-step check-step-result">
        <span class="check-step-num">4</span>
        <div>
          <h3>Je resultaat is klaar</h3>
          <p>Geleverd op ${esc(fmtDate(order.deliveredAt) || fmtDate(order.updatedAt))}. Pak het hieronder, of kopieer het zo in je CV-builder.</p>
          ${rewritten}
          ${feedback}
          <details class="check-bank">
            <summary>Mijn ingestuurde CV</summary>
            <pre class="check-pre">${esc(order.cvText)}</pre>
          </details>
        </div>
      </div>`;
  }

  function renderClosed(order){
    const reason = order.status === 'rejected'
      ? 'Deze bestelling is afgewezen. Er is niets in rekening gebracht via Folio. Wil je het opnieuw proberen, start dan een nieuwe bestelling.'
      : 'Deze bestelling is geannuleerd. Je kunt hierboven een nieuw pakket kiezen.';
    const msg = order.status === 'delivered' ? '' : `<p>${esc(reason)}</p>`;
    return `
      <div class="check-step">
        <span class="check-step-num">!</span>
        <div>
          <h3>${esc(statusInfo(order).label)}</h3>
          ${msg}
        </div>
      </div>`;
  }

  function renderOrderCard(order){
    if (!order) return '';
    const info = statusInfo(order);
    let body = '';
    if (order.status === 'pending'){
      body = renderPending(order);
    } else if (order.status === 'submitted'){
      body = renderSubmitted(order);
    } else if (order.status === 'approved'){
      const editing = state.editIntakeRef === order.reference;
      if (!order.intakeAt || editing) body = renderIntakeForm(order);
      else body = renderIntakeSummary(order);
    } else if (order.status === 'delivered'){
      body = renderResult(order);
    } else {
      body = renderClosed(order);
    }

    const created = fmtDate(order.createdAt);
    return `<article class="check-order" data-reference="${esc(order.reference)}" data-status="${esc(order.status)}">
      <header class="check-order-head">
        <div>
          <span class="check-kicker">CV-check · ${esc(packageLabel(order))} · ${esc(packageAmount(order))}</span>
          <div class="check-order-ref">
            <code>${esc(order.reference)}</code>
            <button type="button" class="check-copy-inline" data-copy="${esc(order.reference)}" aria-label="Kopieer referentiecode">Kopieer</button>
          </div>
        </div>
        <div class="check-order-status">
          ${statusBadge(order)}
          <small>Gestart ${esc(created)}</small>
        </div>
      </header>
      ${body}
    </article>`;
  }

  /* ---------- Rendering: history ---------- */

  function renderHistory(active){
    if (!els.history) return;
    const rows = state.orders.filter(o => !active || o.reference !== active.reference);
    if (!rows.length){
      els.history.hidden = true;
      els.history.innerHTML = '';
      return;
    }
    const items = rows.map(order => {
      const info = statusInfo(order);
      const delivered = order.status === 'delivered';
      return `<details class="check-history-item">
        <summary>
          <span class="check-history-main">
            <code>${esc(order.reference)}</code>
            <span>${esc(packageLabel(order))} · ${esc(packageAmount(order))}</span>
          </span>
          <span class="check-history-side">${statusBadge(order)}<small>${esc(fmtDate(order.createdAt))}</small></span>
        </summary>
        <div class="check-history-body">
          ${delivered ? renderResult({ ...order, deliveredAt: order.deliveredAt }).replace('check-step-result', 'check-history-result') : `<p class="check-meta">${esc(info.label)}${order.status === 'rejected' ? ' — je kunt een nieuwe bestelling starten.' : ''}</p>`}
        </div>
      </details>`;
    }).join('');
    els.history.innerHTML = `<h3 class="check-history-title">Eerdere bestellingen</h3>${items}`;
    els.history.hidden = false;
  }

  /* ---------- Rendering: root ---------- */

  function render(){
    if (isStaticMode()){
      els.loading.hidden = true;
      els.gate.hidden = true;
      els.app.hidden = true;
      els.staticBox.hidden = false;
      els.panel.dataset.state = 'static';
      els.panel.setAttribute('aria-busy', 'false');
      return;
    }

    if (!state.user){
      els.loading.hidden = true;
      els.staticBox.hidden = true;
      els.app.hidden = true;
      els.gate.hidden = false;
      els.panel.dataset.state = 'gate';
      els.panel.setAttribute('aria-busy', 'false');
      return;
    }

    if (!state.loaded){
      els.loading.hidden = false;
      els.gate.hidden = true;
      els.staticBox.hidden = true;
      els.app.hidden = true;
      els.panel.dataset.state = 'loading';
      els.panel.setAttribute('aria-busy', 'true');
      return;
    }

    els.loading.hidden = true;
    els.gate.hidden = true;
    els.staticBox.hidden = true;
    els.app.hidden = false;
    els.panel.dataset.state = 'app';
    els.panel.setAttribute('aria-busy', 'false');

    if (els.user) els.user.textContent = state.user.email || state.user.name || '';

    const order = primaryOrder();
    if (!order){
      els.empty.hidden = false;
      els.order.innerHTML = '';
      if (els.history){ els.history.hidden = true; els.history.innerHTML = ''; }
      return;
    }
    els.empty.hidden = true;
    els.order.innerHTML = renderOrderCard(order);

    const active = ACTIVE_STATUSES.includes(order.status) ? order : activeOrder();
    renderHistory(active || order);
  }

  /* ---------- Actions ---------- */

  async function startOrder(packageId){
    if (state.busy) return;
    if (isStaticMode()){
      showNoticePersistent('Deze statische kopie heeft geen server. Bestel je CV-check op https://folio-cv-builder.netlify.app/check.html.', 'info');
      return;
    }
    if (!state.user){
      state.pendingPackage = packageId;
      showNotice('Log eerst in of maak een gratis account. Daarna start ik je bestelling met dit pakket.', 'info');
      if (window.FolioAuth) window.FolioAuth.open('login');
      return;
    }
    state.busy = true;
    const buttons = [...document.querySelectorAll('[data-check-package]')];
    buttons.forEach(b => { if (b.dataset.checkPackage === packageId) b.disabled = true; });
    const res = await api('/api/check/start', { method: 'POST', body: { package: packageId } });
    state.busy = false;
    buttons.forEach(b => { b.disabled = false; });
    if (!res.ok){
      if (res.status === 409 && res.data.code === 'open_order'){
        showNotice(res.data.error || 'Je hebt al een lopende CV-check.', 'info');
        await loadOrders({ silent: true });
        render();
        scrollToOrder();
        return;
      }
      showNotice(res.data.error || 'Je bestelling kon niet worden gestart.', 'error');
      return;
    }
    state.editIntakeRef = '';
    showNotice(res.data.reused ? 'Je openstaande bestelling is bijgewerkt naar dit pakket.' : 'Bestelling aangemaakt. Je referentiecode staat hieronder.', 'success');
    await loadOrders({ silent: true });
    render();
    scrollToOrder();
  }

  function scrollToOrder(){
    const target = document.getElementById('bestel') || els.panel;
    try { target.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (err){ target.scrollIntoView(); }
  }

  async function confirmPayment(form){
    const order = activeOrder();
    if (!order || state.busy) return;
    const fd = new FormData(form);
    const payerName = String(fd.get('payerName') || '').trim();
    const payNote = String(fd.get('payNote') || '').trim();
    state.busy = true;
    const btn = document.getElementById('checkConfirmBtn');
    if (btn){ btn.disabled = true; btn.textContent = 'Bezig…'; }
    const res = await api('/api/check/confirm', { method: 'POST', body: { reference: order.reference, payerName, payNote } });
    state.busy = false;
    if (btn){ btn.disabled = false; btn.textContent = 'Ik heb betaald — controleer mijn betaling'; }
    if (!res.ok){
      showNotice(res.data.error || 'Je betaling kon niet worden gemeld.', 'error');
      await loadOrders({ silent: true });
      render();
      return;
    }
    showNotice(res.data.message || 'Betaling gemeld.', 'success');
    await loadOrders({ silent: true });
    render();
    scrollToOrder();
  }

  async function cancelOrder(reference){
    if (state.busy || !reference) return;
    if (!confirm('Bestelling annuleren?\n\nJe referentiecode vervalt. Je kunt daarna een nieuwe bestelling starten.')) return;
    state.busy = true;
    const res = await api('/api/check/cancel', { method: 'POST', body: { reference } });
    state.busy = false;
    if (!res.ok){
      showNotice(res.data.error || 'Annuleren lukte niet.', 'error');
      return;
    }
    showNotice('Bestelling geannuleerd. Je kunt een nieuw pakket kiezen.', 'info');
    await loadOrders({ silent: true });
    render();
  }

  async function submitIntake(form){
    const order = activeOrder();
    if (!order || state.busy) return;
    const fd = new FormData(form);
    const cvText = String(fd.get('cvText') || '').trim();
    const vacancyText = String(fd.get('vacancyText') || '').trim();
    const intakeNote = String(fd.get('intakeNote') || '').trim();
    if (cvText.length < 30){
      showNotice('Plak je CV-tekst (minimaal 30 tekens), dan kan ik aan de slag.', 'error');
      const field = form.querySelector('[name="cvText"]');
      if (field) field.focus();
      return;
    }
    state.busy = true;
    const btn = document.getElementById('checkIntakeBtn');
    if (btn){ btn.disabled = true; btn.textContent = 'Versturen…'; }
    const res = await api('/api/check/submit', { method: 'POST', body: { reference: order.reference, cvText, vacancyText, intakeNote } });
    state.busy = false;
    if (btn){ btn.disabled = false; btn.textContent = 'Stuur mijn CV in'; }
    if (!res.ok){
      showNotice(res.data.error || 'Je CV kon niet worden verstuurd.', 'error');
      return;
    }
    state.editIntakeRef = '';
    showNotice(res.data.message || 'CV-gegevens ontvangen.', 'success');
    await loadOrders({ silent: true });
    render();
    scrollToOrder();
  }

  /* ---------- Events ---------- */

  document.addEventListener('click', async e => {
    const pkgBtn = e.target.closest('[data-check-package]');
    if (pkgBtn){
      e.preventDefault();
      const pkg = pkgBtn.dataset.checkPackage;
      if (pkg) await startOrder(pkg);
      return;
    }

    const copyBtn = e.target.closest('[data-copy]');
    if (copyBtn){
      e.preventDefault();
      const ok = await copyText(copyBtn.dataset.copy || '');
      showNotice(ok ? 'Gekopieerd naar je klembord.' : 'Kopiëren lukte niet — selecteer de code en kopieer hem met de hand.', ok ? 'success' : 'error');
      return;
    }

    const copyTextBtn = e.target.closest('[data-copy-text]');
    if (copyTextBtn){
      e.preventDefault();
      const node = document.getElementById('checkText-' + copyTextBtn.dataset.copyText);
      if (!node) return;
      const ok = await copyText(node.textContent || '');
      showNotice(ok ? 'Gekopieerd naar je klembord.' : 'Kopiëren lukte niet — selecteer de tekst en kopieer hem met de hand.', ok ? 'success' : 'error');
      return;
    }

    const editBtn = e.target.closest('[data-edit-intake]');
    if (editBtn){
      e.preventDefault();
      state.editIntakeRef = editBtn.dataset.editIntake || '';
      render();
      const form = document.getElementById('checkIntakeForm');
      if (form) form.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    const cancelEditBtn = e.target.closest('[data-cancel-edit]');
    if (cancelEditBtn){
      e.preventDefault();
      state.editIntakeRef = '';
      render();
      return;
    }

    const focusConfirm = e.target.closest('[data-focus-confirm]');
    if (focusConfirm){
      e.preventDefault();
      const form = document.getElementById('checkConfirmForm');
      if (form){
        form.scrollIntoView({ behavior: 'smooth', block: 'center' });
        const first = form.querySelector('input');
        if (first) setTimeout(() => first.focus(), 280);
      }
      return;
    }

    const cancelBtn = e.target.closest('#checkCancelBtn');
    if (cancelBtn){
      e.preventDefault();
      const order = activeOrder();
      if (order) await cancelOrder(order.reference);
    }
  });

  document.addEventListener('submit', async e => {
    const confirmForm = e.target.closest('#checkConfirmForm');
    if (confirmForm){
      e.preventDefault();
      await confirmPayment(confirmForm);
      return;
    }
    const intakeForm = e.target.closest('#checkIntakeForm');
    if (intakeForm){
      e.preventDefault();
      await submitIntake(intakeForm);
    }
  });

  els.refresh && els.refresh.addEventListener('click', async () => {
    if (!state.user || state.busy) return;
    const ok = await loadOrders({ silent: true });
    if (ok){
      showNotice('Status vernieuwd.', 'info');
      render();
    }
  });

  /* Poll while a payment check is in flight so the customer sees approval
     without hammering the API. */
  setInterval(async () => {
    if (document.visibilityState !== 'visible' || !state.user || state.busy) return;
    const active = activeOrder();
    if (!active || active.status !== 'submitted') return;
    const ok = await loadOrders({ silent: true });
    if (ok) render();
  }, 20000);

  /* ---------- Auth wiring ---------- */

  let authBound = false;
  function bindAuth(){
    if (authBound) return;
    authBound = true;
    document.addEventListener('auth:updated', async () => {
      const before = state.user ? state.user.id : null;
      const user = window.FolioAuth ? window.FolioAuth.currentUser() : null;
      state.user = user;
      const after = user ? user.id : null;
      if (after !== before){
        state.orders = [];
        state.loaded = false;
        state.editIntakeRef = '';
        if (after){
          await loadOrders({ silent: true });
          render();
          if (state.pendingPackage){
            const pkg = state.pendingPackage;
            state.pendingPackage = '';
            await startOrder(pkg);
          }
        } else {
          render();
        }
      }
    });
  }

  async function init(){
    bindAuth();
    if (window.FolioAuth && window.FolioAuth.ready){
      try { await window.FolioAuth.ready; } catch (err){ /* handled below */ }
    }
    if (isStaticMode()){
      render();
      return;
    }
    state.user = window.FolioAuth ? window.FolioAuth.currentUser() : null;
    await loadPackages();
    if (state.user){
      await loadOrders({ silent: true });
    }
    render();
  }

  init();
})();
