// Verwaltung für Teams, Athleten, Elternanfragen und Mitteilungen/Termine/Spiele.
// Nutzt ausschließlich die Funktion portale_amministratore; die Berechtigung wird serverseitig geprüft.
(function (root) {
  const LABELS = {
    de: {
      title: 'Verwaltung des Familienportals',
      intro: 'Teams, Athleten und Freigaben der Eltern. Mitteilungen, Termine und Spiele erscheinen im Familienportal.',
      requests: 'Offene Anfragen der Eltern',
      noRequests: 'Keine offenen Anfragen.',
      athleteChoice: 'Athlet zuordnen',
      choose: '– auswählen –',
      approve: 'Freigeben',
      reject: 'Ablehnen',
      teams: 'Teams',
      teamName: 'Name des Teams',
      addTeam: 'Team hinzufügen',
      noTeams: 'Noch keine Teams.',
      athletes: 'Athleten',
      athleteName: 'Name des Athleten',
      team: 'Team',
      addAthlete: 'Athlet hinzufügen',
      noAthletes: 'Noch keine Athleten.',
      content: 'Mitteilungen, Termine und Spiele',
      type: 'Art',
      message: 'Mitteilung',
      event: 'Termin',
      match: 'Spiel',
      titleField: 'Titel',
      description: 'Beschreibung',
      start: 'Beginn',
      place: 'Ort',
      result: 'Ergebnis',
      callUps: 'Aufgebot',
      noAthletesInTeam: 'Keine Athleten in diesem Team.',
      save: 'Speichern',
      cancel: 'Abbrechen',
      edit: 'Bearbeiten',
      remove: 'Löschen',
      noContent: 'Noch keine Inhalte.',
      confirmDelete: 'Diesen Inhalt wirklich löschen?',
      needTeam: 'Bitte zuerst ein Team anlegen.',
      invalid: 'Bitte die Angaben prüfen.',
      failed: 'Der Vorgang ist fehlgeschlagen. Bitte erneut versuchen.',
      loadFailed: 'Die Daten konnten nicht geladen werden.'
    },
    it: {
      title: 'Gestione del portale famiglie',
      intro: 'Squadre, atleti e approvazioni dei genitori. Comunicazioni, appuntamenti e partite compaiono nel portale famiglie.',
      requests: 'Richieste dei genitori in attesa',
      noRequests: 'Nessuna richiesta in attesa.',
      athleteChoice: 'Associa atleta',
      choose: '– scegli –',
      approve: 'Approva',
      reject: 'Rifiuta',
      teams: 'Squadre',
      teamName: 'Nome della squadra',
      addTeam: 'Aggiungi squadra',
      noTeams: 'Nessuna squadra.',
      athletes: 'Atleti',
      athleteName: "Nome dell'atleta",
      team: 'Squadra',
      addAthlete: 'Aggiungi atleta',
      noAthletes: 'Nessun atleta.',
      content: 'Comunicazioni, appuntamenti e partite',
      type: 'Tipo',
      message: 'Comunicazione',
      event: 'Appuntamento',
      match: 'Partita',
      titleField: 'Titolo',
      description: 'Descrizione',
      start: 'Inizio',
      place: 'Luogo',
      result: 'Risultato',
      callUps: 'Convocati',
      noAthletesInTeam: 'Nessun atleta in questa squadra.',
      save: 'Salva',
      cancel: 'Annulla',
      edit: 'Modifica',
      remove: 'Elimina',
      noContent: 'Nessun contenuto.',
      confirmDelete: 'Eliminare davvero questo contenuto?',
      needTeam: 'Crea prima una squadra.',
      invalid: 'Controlla i dati inseriti.',
      failed: 'Operazione non riuscita. Riprova.',
      loadFailed: 'Impossibile caricare i dati.'
    }
  };

  const TYPES = ['message', 'event', 'match'];

  function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, char => (
      { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]
    ));
  }

  function toIso(localValue) {
    if (!localValue) return '';
    const date = new Date(localValue);
    return Number.isNaN(date.getTime()) ? '' : date.toISOString();
  }

  function toLocalInput(iso) {
    if (!iso) return '';
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '';
    const two = number => String(number).padStart(2, '0');
    return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}T${two(date.getHours())}:${two(date.getMinutes())}`;
  }

  // Gleiche Grenzen wie die Tabelle contenuti_squadra; der Server prüft sie erneut.
  function buildContentPayload(form) {
    const titolo = String(form.titolo || '').trim();
    const descrizione = String(form.descrizione || '');
    const luogo = String(form.luogo || '').trim();
    const risultato = String(form.risultato || '').trim();
    const squadra = Number(form.squadra_id);
    if (!TYPES.includes(form.tipo) || !Number.isInteger(squadra) || squadra <= 0) return null;
    if (!titolo || titolo.length > 200 || descrizione.length > 4000 || luogo.length > 200 || risultato.length > 100) return null;
    const inizio = toIso(form.inizio);
    if (form.inizio && !inizio) return null;
    if (form.tipo !== 'message' && !inizio) return null;
    const dati = {
      squadra_id: squadra,
      tipo: form.tipo,
      titolo,
      descrizione,
      inizio: form.tipo === 'message' ? '' : inizio,
      luogo: form.tipo === 'message' ? '' : luogo,
      risultato: form.tipo === 'match' ? risultato : '',
      convocati: form.tipo === 'match' ? (form.convocati || []).map(Number).filter(Number.isInteger) : []
    };
    if (form.id) dati.id = Number(form.id);
    return dati;
  }

  function suggestAthlete(request, athletes) {
    const name = String(request.nome || '').trim().toLowerCase();
    const match = athletes.find(athlete => athlete.nome.trim().toLowerCase() === name);
    return match ? match.id : '';
  }

  function options(items, selected, placeholder) {
    const first = placeholder === undefined ? '' : `<option value="">${escapeHtml(placeholder)}</option>`;
    return first + items.map(item =>
      `<option value="${escapeHtml(item.id)}"${String(item.id) === String(selected) ? ' selected' : ''}>${escapeHtml(item.label)}</option>`
    ).join('');
  }

  function renderCallUps(athletes, teamId, selected, label, empty) {
    const members = athletes.filter(athlete => String(athlete.squadra_id) === String(teamId));
    if (!members.length) return `<p class="text-xs text-slate-500">${escapeHtml(empty)}</p>`;
    return `<fieldset class="space-y-1"><legend class="text-xs font-medium text-slate-600">${escapeHtml(label)}</legend>` +
      members.map(athlete => `<label class="flex items-center gap-2 text-sm"><input type="checkbox" name="convocati" value="${escapeHtml(athlete.id)}"${selected.map(String).includes(String(athlete.id)) ? ' checked' : ''}> ${escapeHtml(athlete.nome)}</label>`).join('') +
      '</fieldset>';
  }

  const INPUT = 'w-full rounded border border-slate-300 text-sm p-2';
  const BUTTON = 'px-3 py-1.5 rounded-lg text-xs font-semibold';

  function render(data, lang, editing) {
    const t = LABELS[lang] || LABELS.de;
    const teams = data.squadre || [];
    const athletes = data.atleti || [];
    const teamName = id => (teams.find(team => team.id === id) || {}).nome || '';
    const teamOptions = teams.map(team => ({ id: team.id, label: team.nome }));
    const current = editing || { tipo: 'message', squadra_id: teams[0] ? teams[0].id : '', convocati: [] };

    const requests = (data.richieste || []).map(request => `
      <li class="py-3 flex flex-wrap items-center gap-3" data-request="${escapeHtml(request.id)}">
        <div class="flex-1 min-w-[12rem]"><p class="font-semibold text-sm">${escapeHtml(request.nome)}</p><p class="text-xs text-slate-500">${escapeHtml(request.email)}</p></div>
        <select class="${INPUT} max-w-xs" data-role="athlete-choice" aria-label="${escapeHtml(t.athleteChoice)}">
          ${options(athletes.map(athlete => ({ id: athlete.id, label: `${athlete.nome} (${teamName(athlete.squadra_id)})` })), suggestAthlete(request, athletes), t.choose)}
        </select>
        <button type="button" data-action="approve" class="${BUTTON} bg-emerald-600 text-white">${escapeHtml(t.approve)}</button>
        <button type="button" data-action="reject" class="${BUTTON} bg-rose-600 text-white">${escapeHtml(t.reject)}</button>
      </li>`).join('');

    const contentRows = (data.contenuti || []).map(item => `
      <li class="py-3 flex flex-wrap items-start gap-3" data-content="${escapeHtml(item.id)}">
        <div class="flex-1 min-w-[12rem]">
          <p class="font-semibold text-sm">${escapeHtml(t[item.tipo] || item.tipo)}: ${escapeHtml(item.titolo)}</p>
          <p class="text-xs text-slate-500">${escapeHtml(teamName(item.squadra_id))}${item.inizio ? ' · ' + escapeHtml(new Date(item.inizio).toLocaleString(lang === 'it' ? 'it-IT' : 'de-DE')) : ''}${item.luogo ? ' · ' + escapeHtml(item.luogo) : ''}</p>
        </div>
        <button type="button" data-action="edit" class="${BUTTON} border border-slate-300">${escapeHtml(t.edit)}</button>
        <button type="button" data-action="delete" class="${BUTTON} bg-rose-600 text-white">${escapeHtml(t.remove)}</button>
      </li>`).join('');

    return `
      <div class="space-y-6">
        <div><h2 class="text-lg font-bold text-slate-800">${escapeHtml(t.title)}</h2><p class="text-sm text-slate-600">${escapeHtml(t.intro)}</p></div>
        <p id="gm-status" role="status" aria-live="polite" class="text-sm text-rose-700"></p>

        <section class="bg-white p-5 rounded-xl border border-slate-200">
          <h3 class="font-bold mb-2">${escapeHtml(t.requests)}</h3>
          ${requests ? `<ul class="divide-y">${requests}</ul>` : `<p class="text-sm text-slate-500">${escapeHtml(t.noRequests)}</p>`}
        </section>

        <div class="grid md:grid-cols-2 gap-6">
          <section class="bg-white p-5 rounded-xl border border-slate-200 space-y-3">
            <h3 class="font-bold">${escapeHtml(t.teams)}</h3>
            ${teams.length ? `<ul class="text-sm list-disc pl-5">${teams.map(team => `<li>${escapeHtml(team.nome)}</li>`).join('')}</ul>` : `<p class="text-sm text-slate-500">${escapeHtml(t.noTeams)}</p>`}
            <form data-form="team" class="flex gap-2">
              <input name="nome" required maxlength="150" class="${INPUT}" placeholder="${escapeHtml(t.teamName)}" aria-label="${escapeHtml(t.teamName)}">
              <button class="${BUTTON} bg-emerald-600 text-white whitespace-nowrap">${escapeHtml(t.addTeam)}</button>
            </form>
          </section>
          <section class="bg-white p-5 rounded-xl border border-slate-200 space-y-3">
            <h3 class="font-bold">${escapeHtml(t.athletes)}</h3>
            ${athletes.length ? `<ul class="text-sm list-disc pl-5 max-h-40 overflow-y-auto">${athletes.map(athlete => `<li>${escapeHtml(athlete.nome)} <span class="text-slate-500">(${escapeHtml(teamName(athlete.squadra_id))})</span></li>`).join('')}</ul>` : `<p class="text-sm text-slate-500">${escapeHtml(t.noAthletes)}</p>`}
            <form data-form="athlete" class="flex flex-wrap gap-2">
              <input name="nome" required maxlength="150" class="${INPUT} flex-1 min-w-[10rem]" placeholder="${escapeHtml(t.athleteName)}" aria-label="${escapeHtml(t.athleteName)}">
              <select name="squadra_id" required class="${INPUT} max-w-[10rem]" aria-label="${escapeHtml(t.team)}">${options(teamOptions, '', t.choose)}</select>
              <button class="${BUTTON} bg-emerald-600 text-white whitespace-nowrap">${escapeHtml(t.addAthlete)}</button>
            </form>
          </section>
        </div>

        <section class="bg-white p-5 rounded-xl border border-slate-200 space-y-4">
          <h3 class="font-bold">${escapeHtml(t.content)}</h3>
          ${teams.length ? `
          <form data-form="content" class="grid md:grid-cols-2 gap-3">
            <input type="hidden" name="id" value="${escapeHtml(current.id || '')}">
            <label class="text-xs font-medium text-slate-600">${escapeHtml(t.type)}
              <select name="tipo" class="${INPUT}">${TYPES.map(type => `<option value="${type}"${current.tipo === type ? ' selected' : ''}>${escapeHtml(t[type])}</option>`).join('')}</select></label>
            <label class="text-xs font-medium text-slate-600">${escapeHtml(t.team)}
              <select name="squadra_id" class="${INPUT}">${options(teamOptions, current.squadra_id)}</select></label>
            <label class="text-xs font-medium text-slate-600 md:col-span-2">${escapeHtml(t.titleField)}
              <input name="titolo" required maxlength="200" class="${INPUT}" value="${escapeHtml(current.titolo || '')}"></label>
            <label class="text-xs font-medium text-slate-600 md:col-span-2">${escapeHtml(t.description)}
              <textarea name="descrizione" rows="3" maxlength="4000" class="${INPUT}">${escapeHtml(current.descrizione || '')}</textarea></label>
            <div data-role="when" class="grid md:grid-cols-2 gap-3 md:col-span-2${current.tipo === 'message' ? ' hidden' : ''}">
              <label class="text-xs font-medium text-slate-600">${escapeHtml(t.start)}
                <input type="datetime-local" name="inizio" class="${INPUT}" value="${escapeHtml(toLocalInput(current.inizio))}"></label>
              <label class="text-xs font-medium text-slate-600">${escapeHtml(t.place)}
                <input name="luogo" maxlength="200" class="${INPUT}" value="${escapeHtml(current.luogo || '')}"></label>
            </div>
            <div data-role="match" class="md:col-span-2 space-y-3${current.tipo === 'match' ? '' : ' hidden'}">
              <label class="text-xs font-medium text-slate-600 block">${escapeHtml(t.result)}
                <input name="risultato" maxlength="100" class="${INPUT}" value="${escapeHtml(current.risultato || '')}"></label>
              <div data-role="callups">${renderCallUps(athletes, current.squadra_id, current.convocati || [], t.callUps, t.noAthletesInTeam)}</div>
            </div>
            <div class="md:col-span-2 flex gap-2">
              <button class="${BUTTON} bg-emerald-600 text-white">${escapeHtml(t.save)}</button>
              ${current.id ? `<button type="button" data-action="cancel-edit" class="${BUTTON} border border-slate-300">${escapeHtml(t.cancel)}</button>` : ''}
            </div>
          </form>` : `<p class="text-sm text-slate-500">${escapeHtml(t.needTeam)}</p>`}
          ${contentRows ? `<ul class="divide-y">${contentRows}</ul>` : `<p class="text-sm text-slate-500">${escapeHtml(t.noContent)}</p>`}
        </section>
      </div>`;
  }

  function mount(container, { client, code, getLang }) {
    let data = { squadre: [], atleti: [], richieste: [], contenuti: [] };
    let editing = null;
    const lang = () => (getLang && getLang()) || 'de';
    const text = key => (LABELS[lang()] || LABELS.de)[key];

    async function call(action, dati) {
      const { data: result, error } = await client.rpc('portale_amministratore', {
        p_codice: code, p_azione: action, p_dati: dati || {}
      });
      if (error) throw error;
      return result;
    }

    function draw() {
      container.innerHTML = render(data, lang(), editing);
    }

    function say(message) {
      const status = container.querySelector('#gm-status');
      if (status) status.textContent = message || '';
    }

    async function reload() {
      try {
        data = await call('elenco');
        draw();
      } catch (error) {
        console.error('Verwaltung laden fehlgeschlagen:', error);
        say(text('loadFailed'));
      }
    }

    async function run(action, dati, invalid) {
      if (invalid) { say(text('invalid')); return; }
      try {
        await call(action, dati);
        await reload();
      } catch (error) {
        console.error('Verwaltung fehlgeschlagen:', error);
        say(text('failed'));
      }
    }

    function formValues(form) {
      const values = Object.fromEntries(new FormData(form).entries());
      values.convocati = new FormData(form).getAll('convocati');
      return values;
    }

    container.addEventListener('submit', event => {
      const form = event.target.closest('form[data-form]');
      if (!form) return;
      event.preventDefault();
      const values = formValues(form);
      if (form.dataset.form === 'team') {
        const nome = String(values.nome || '').trim();
        run('squadra', { nome }, !nome);
      } else if (form.dataset.form === 'athlete') {
        const nome = String(values.nome || '').trim();
        run('atleta', { nome, squadra_id: Number(values.squadra_id) }, !nome || !values.squadra_id);
      } else if (form.dataset.form === 'content') {
        const payload = buildContentPayload(values);
        editing = null;
        run('contenuto', payload, !payload);
      }
    });

    container.addEventListener('change', event => {
      const form = event.target.closest('form[data-form="content"]');
      if (!form) return;
      if (event.target.name === 'tipo') {
        form.querySelector('[data-role="when"]').classList.toggle('hidden', event.target.value === 'message');
        form.querySelector('[data-role="match"]').classList.toggle('hidden', event.target.value !== 'match');
      }
      if (event.target.name === 'tipo' || event.target.name === 'squadra_id') {
        const t = LABELS[lang()] || LABELS.de;
        form.querySelector('[data-role="callups"]').innerHTML =
          renderCallUps(data.atleti || [], form.elements.squadra_id.value, [], t.callUps, t.noAthletesInTeam);
      }
    });

    container.addEventListener('click', event => {
      const button = event.target.closest('button[data-action]');
      if (!button) return;
      const requestRow = button.closest('[data-request]');
      const contentRow = button.closest('[data-content]');
      const action = button.dataset.action;
      if (requestRow && action === 'approve') {
        const athlete = requestRow.querySelector('[data-role="athlete-choice"]').value;
        run('approva', { richiesta_id: Number(requestRow.dataset.request), atleta_id: Number(athlete) }, !athlete);
      } else if (requestRow && action === 'reject') {
        run('rifiuta', { richiesta_id: Number(requestRow.dataset.request) });
      } else if (contentRow && action === 'edit') {
        editing = (data.contenuti || []).find(item => String(item.id) === contentRow.dataset.content) || null;
        draw();
        container.querySelector('form[data-form="content"]')?.scrollIntoView({ behavior: 'smooth' });
      } else if (contentRow && action === 'delete') {
        if (root.confirm(text('confirmDelete'))) run('elimina_contenuto', { id: Number(contentRow.dataset.content) });
      } else if (action === 'cancel-edit') {
        editing = null;
        draw();
      }
    });

    return { reload, redraw: draw };
  }

  const api = { escapeHtml, toIso, toLocalInput, buildContentPayload, suggestAthlete, render, renderCallUps, mount };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.AthledoGestione = api;
})(typeof window !== 'undefined' ? window : globalThis);
