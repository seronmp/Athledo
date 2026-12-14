// Beiträge: Stripe-Verbindung, Beiträge pro Team anlegen und Zahlungsstatus. Berechtigungen prüft der Server.
(function (root) {
  const LABELS = {
    de: {
      title: 'Beiträge und Zahlungen',
      intro: 'Eltern zahlen online per Karte; das Geld wird über Stripe auf das Bankkonto des Vereins ausgezahlt.',
      stripe: 'Zahlungskonto (Stripe)',
      notConnected: 'Noch nicht verbunden. Ohne Verbindung können Eltern nicht online zahlen.',
      pending: 'Verbunden, aber noch nicht freigeschaltet. Bitte die Angaben bei Stripe vervollständigen.',
      active: 'Aktiv: Zahlungen werden auf das Bankkonto des Vereins ausgezahlt.',
      connect: 'Mit Stripe verbinden',
      complete: 'Angaben bei Stripe ergänzen',
      panel: 'Stripe-Übersicht öffnen',
      refresh: 'Status aktualisieren',
      newFee: 'Neuer Beitrag',
      feeTitle: 'Bezeichnung (z. B. Mitgliedsbeitrag 2027)',
      amount: 'Betrag in Euro',
      dueDate: 'Fällig am (optional)',
      team: 'Team',
      create: 'Für alle Athleten des Teams anlegen',
      fees: 'Angelegte Beiträge',
      noFees: 'Noch keine Beiträge.',
      noTeams: 'Bitte zuerst im Bereich Familienportal ein Team mit Athleten anlegen.',
      paid: 'bezahlt',
      open: 'offen',
      byCard: 'online',
      manual: 'manuell',
      markPaid: 'Als bezahlt markieren (Überweisung)',
      remove: 'Beitrag löschen',
      confirmPaid: 'Diese Zahlung manuell als eingegangen markieren?',
      confirmDelete: 'Diesen Beitrag für alle Athleten löschen?',
      invalid: 'Bitte Bezeichnung, Betrag (mindestens 1 €) und Team prüfen.',
      failed: 'Der Vorgang ist fehlgeschlagen. Bitte erneut versuchen.',
      loadFailed: 'Die Daten konnten nicht geladen werden.',
      of: 'von'
    },
    it: {
      title: 'Quote e pagamenti',
      intro: 'I genitori pagano online con carta; i fondi sono accreditati tramite Stripe sul conto bancario dell’associazione.',
      stripe: 'Conto di incasso (Stripe)',
      notConnected: 'Non ancora collegato. Senza collegamento i genitori non possono pagare online.',
      pending: 'Collegato, ma non ancora abilitato. Completa i dati su Stripe.',
      active: 'Attivo: i pagamenti sono accreditati sul conto bancario dell’associazione.',
      connect: 'Collega a Stripe',
      complete: 'Completa i dati su Stripe',
      panel: 'Apri il pannello Stripe',
      refresh: 'Aggiorna stato',
      newFee: 'Nuova quota',
      feeTitle: 'Descrizione (es. Quota associativa 2027)',
      amount: 'Importo in euro',
      dueDate: 'Scadenza (facoltativa)',
      team: 'Squadra',
      create: 'Crea per tutti gli atleti della squadra',
      fees: 'Quote create',
      noFees: 'Nessuna quota.',
      noTeams: 'Crea prima una squadra con atleti nella sezione Portale famiglie.',
      paid: 'pagato',
      open: 'da pagare',
      byCard: 'online',
      manual: 'manuale',
      markPaid: 'Segna come pagato (bonifico)',
      remove: 'Elimina quota',
      confirmPaid: 'Segnare manualmente questo pagamento come ricevuto?',
      confirmDelete: 'Eliminare questa quota per tutti gli atleti?',
      invalid: 'Controlla descrizione, importo (minimo 1 €) e squadra.',
      failed: 'Operazione non riuscita. Riprova.',
      loadFailed: 'Impossibile caricare i dati.',
      of: 'su'
    }
  };

  function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, char => (
      { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]
    ));
  }

  // Akzeptiert "12", "12,5", "12.50"; gibt Cent zurück (100 bis 1.000.000) oder null.
  function parseEuro(text) {
    const match = /^(\d{1,5})(?:[.,](\d{1,2}))?$/.exec(String(text || '').trim());
    if (!match) return null;
    const cents = Number(match[1]) * 100 + Number((match[2] || '').padEnd(2, '0') || 0);
    return cents >= 100 && cents <= 1000000 ? cents : null;
  }

  function formatEuro(cents, lang) {
    return new Intl.NumberFormat(lang === 'it' ? 'it-IT' : 'de-DE', { style: 'currency', currency: 'EUR' }).format(cents / 100);
  }

  function buildFeePayload(form) {
    const titolo = String(form.titolo || '').trim();
    const importo = parseEuro(form.importo);
    const squadra = Number(form.squadra_id);
    if (!titolo || titolo.length > 200 || importo === null || !Number.isInteger(squadra) || squadra <= 0) return null;
    if (form.scadenza && !/^\d{4}-\d{2}-\d{2}$/.test(form.scadenza)) return null;
    return { titolo, importo_centesimi: importo, squadra_id: squadra, scadenza: form.scadenza || '' };
  }

  const INPUT = 'w-full rounded border border-slate-300 text-sm p-2';
  const BUTTON = 'px-3 py-1.5 rounded-lg text-xs font-semibold';

  function render(data, teams, lang) {
    const t = LABELS[lang] || LABELS.de;
    const stripeText = !data.collegato ? t.notConnected : data.attivo ? t.active : t.pending;
    const stripeClass = data.attivo ? 'text-emerald-700' : 'text-amber-700';
    const fees = (data.quote || []).map(fee => {
      const paid = fee.dovute.filter(d => d.stato === 'paid').length;
      const rows = fee.dovute.map(d => `
        <li class="flex flex-wrap items-center gap-2 py-1" data-due="${escapeHtml(d.id)}">
          <span class="flex-1 min-w-[8rem]">${escapeHtml(d.atleta)}</span>
          <span class="${d.stato === 'paid' ? 'text-emerald-700' : 'text-amber-700'} font-semibold">${escapeHtml(t[d.stato])}${d.metodo ? ' (' + escapeHtml(d.metodo === 'stripe' ? t.byCard : t.manual) + ')' : ''}</span>
          ${d.stato === 'open' ? `<button type="button" data-action="mark-paid" class="${BUTTON} border border-slate-300">${escapeHtml(t.markPaid)}</button>` : ''}
        </li>`).join('');
      return `
        <li class="py-3" data-fee="${escapeHtml(fee.id)}">
          <div class="flex flex-wrap items-center gap-3">
            <p class="flex-1 min-w-[12rem] font-semibold text-sm">${escapeHtml(fee.titolo)} · ${escapeHtml(formatEuro(fee.importo_centesimi, lang))}${fee.scadenza ? ' · ' + escapeHtml(fee.scadenza) : ''}
              <span class="text-slate-500 font-normal">(${paid} ${escapeHtml(t.of)} ${fee.dovute.length} ${escapeHtml(t.paid)})</span></p>
            <button type="button" data-action="delete-fee" class="${BUTTON} bg-rose-600 text-white">${escapeHtml(t.remove)}</button>
          </div>
          <ul class="text-sm mt-2 divide-y">${rows}</ul>
        </li>`;
    }).join('');

    return `
      <div class="space-y-6">
        <div><h2 class="text-lg font-bold text-slate-800">${escapeHtml(t.title)}</h2><p class="text-sm text-slate-600">${escapeHtml(t.intro)}</p></div>
        <p id="gp-status" role="status" aria-live="polite" class="text-sm text-rose-700"></p>

        <section class="bg-white p-5 rounded-xl border border-slate-200 space-y-3">
          <h3 class="font-bold">${escapeHtml(t.stripe)}</h3>
          <p class="text-sm ${stripeClass}">${escapeHtml(stripeText)}</p>
          <div class="flex flex-wrap gap-2">
            ${data.attivo ? '' : `<button type="button" data-action="connect" class="${BUTTON} bg-emerald-600 text-white">${escapeHtml(data.collegato ? t.complete : t.connect)}</button>`}
            ${data.collegato ? `<button type="button" data-action="panel" class="${BUTTON} border border-slate-300">${escapeHtml(t.panel)}</button>` : ''}
            <button type="button" data-action="refresh" class="${BUTTON} border border-slate-300">${escapeHtml(t.refresh)}</button>
          </div>
        </section>

        <section class="bg-white p-5 rounded-xl border border-slate-200 space-y-3">
          <h3 class="font-bold">${escapeHtml(t.newFee)}</h3>
          ${teams.length ? `
          <form data-form="fee" class="grid md:grid-cols-2 gap-3">
            <label class="text-xs font-medium text-slate-600 md:col-span-2">${escapeHtml(t.feeTitle)}
              <input name="titolo" required maxlength="200" class="${INPUT}"></label>
            <label class="text-xs font-medium text-slate-600">${escapeHtml(t.amount)}
              <input name="importo" required inputmode="decimal" placeholder="50,00" class="${INPUT}"></label>
            <label class="text-xs font-medium text-slate-600">${escapeHtml(t.dueDate)}
              <input type="date" name="scadenza" class="${INPUT}"></label>
            <label class="text-xs font-medium text-slate-600">${escapeHtml(t.team)}
              <select name="squadra_id" class="${INPUT}">${teams.map(team => `<option value="${escapeHtml(team.id)}">${escapeHtml(team.nome)}</option>`).join('')}</select></label>
            <div class="flex items-end"><button class="${BUTTON} bg-emerald-600 text-white">${escapeHtml(t.create)}</button></div>
          </form>` : `<p class="text-sm text-slate-500">${escapeHtml(t.noTeams)}</p>`}
        </section>

        <section class="bg-white p-5 rounded-xl border border-slate-200">
          <h3 class="font-bold mb-2">${escapeHtml(t.fees)}</h3>
          ${fees ? `<ul class="divide-y">${fees}</ul>` : `<p class="text-sm text-slate-500">${escapeHtml(t.noFees)}</p>`}
        </section>
      </div>`;
  }

  function mount(container, { client, code, getLang }) {
    let data = { collegato: false, attivo: false, quote: [] };
    let teams = [];
    const lang = () => (getLang && getLang()) || 'de';
    const text = key => (LABELS[lang()] || LABELS.de)[key];

    async function call(action, dati) {
      const { data: result, error } = await client.rpc('pagamenti_amministratore', {
        p_codice: code, p_azione: action, p_dati: dati || {}
      });
      if (error) throw error;
      return result;
    }

    async function connectFunction(azione) {
      const ritorno = new URL(root.location.href);
      ritorno.hash = '';
      ritorno.searchParams.set('associazione', code);
      const { data: result, error } = await client.functions.invoke('connect-onboarding', {
        body: { codice: code, azione, ritorno: ritorno.href }
      });
      if (error) throw error;
      return result;
    }

    function draw() {
      container.innerHTML = render(data, teams, lang());
    }

    function say(message) {
      const status = container.querySelector('#gp-status');
      if (status) status.textContent = message || '';
    }

    async function reload(syncStripe) {
      try {
        if (syncStripe) await connectFunction('stato').catch(error => console.error('Stripe-Status:', error));
        const [fees, overview] = await Promise.all([
          call('elenco'),
          client.rpc('portale_amministratore', { p_codice: code, p_azione: 'elenco', p_dati: {} })
        ]);
        if (overview.error) throw overview.error;
        data = fees;
        teams = (overview.data.squadre || []).filter(team =>
          (overview.data.atleti || []).some(athlete => athlete.squadra_id === team.id));
        draw();
      } catch (error) {
        console.error('Beiträge laden fehlgeschlagen:', error);
        say(text('loadFailed'));
      }
    }

    async function run(action, dati, invalid) {
      if (invalid) { say(text('invalid')); return; }
      try {
        await call(action, dati);
        await reload(false);
      } catch (error) {
        console.error('Beiträge fehlgeschlagen:', error);
        say(text('failed'));
      }
    }

    async function openStripe(azione) {
      try {
        const result = await connectFunction(azione);
        if (typeof result.url === 'string' && /^https:\/\/(connect|dashboard)\.stripe\.com\//.test(result.url)) {
          root.location.assign(result.url);
        } else {
          say(text('failed'));
        }
      } catch (error) {
        console.error('Stripe fehlgeschlagen:', error);
        say(text('failed'));
      }
    }

    container.addEventListener('submit', event => {
      const form = event.target.closest('form[data-form="fee"]');
      if (!form) return;
      event.preventDefault();
      const payload = buildFeePayload(Object.fromEntries(new FormData(form).entries()));
      run('quota', payload, !payload);
    });

    container.addEventListener('click', event => {
      const button = event.target.closest('button[data-action]');
      if (!button) return;
      const action = button.dataset.action;
      if (action === 'connect') openStripe('collega');
      else if (action === 'panel') openStripe('pannello');
      else if (action === 'refresh') reload(true);
      else if (action === 'mark-paid') {
        if (root.confirm(text('confirmPaid'))) run('segna_pagato', { id: Number(button.closest('[data-due]').dataset.due) });
      } else if (action === 'delete-fee') {
        if (root.confirm(text('confirmDelete'))) run('elimina_quota', { id: Number(button.closest('[data-fee]').dataset.fee) });
      }
    });

    return { reload: () => reload(true), redraw: draw };
  }

  const api = { escapeHtml, parseEuro, formatEuro, buildFeePayload, render, mount };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.AthledoPagamenti = api;
})(typeof window !== 'undefined' ? window : globalThis);
