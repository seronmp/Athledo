(function (root) {
  const translations = {
    it: {
      title: 'Piano settimanale ricorrente', description: 'Gli allenamenti si ripetono ogni settimana e sono condivisi con gli amministratori della società.',
      day: 'Giorno', start: 'Dalle', end: 'Alle', from: 'Valido dal (facoltativo)', until: 'fino al (facoltativo)',
      since: 'dal', to: 'fino al', noPeriod: 'Periodo non salvato: eseguire piano-periodo.sql in Supabase.', team: 'Squadra', facility: 'Campo o palestra',
      add: 'Aggiungi allenamento', save: 'Salva modifiche', cancel: 'Annulla', edit: 'Modifica', remove: 'Elimina',
      empty: 'Nessun allenamento nel piano.', confirm: 'Eliminare questo allenamento?',
      invalid: 'Controlla giorno, orari, date, squadra e struttura. La fine deve essere successiva all’inizio.',
      loadError: 'Impossibile caricare il piano. Verifica la configurazione Supabase e riprova.',
      saveError: 'Impossibile salvare. I dati non sono stati confermati; riprova.',
      refreshError: 'Modifica salvata, ma impossibile aggiornare il piano. Ricarica la sezione.',
      days: ['Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato', 'Domenica']
    },
    de: {
      title: 'Wiederkehrender Wochenplan', description: 'Die Trainings wiederholen sich jede Woche und sind für die Vereinsadministratoren sichtbar.',
      day: 'Tag', start: 'Von', end: 'Bis', from: 'Gültig ab (optional)', until: 'bis einschließlich (optional)',
      since: 'ab', to: 'bis', noPeriod: 'Zeitraum nicht gespeichert: bitte piano-periodo.sql in Supabase ausführen.', team: 'Mannschaft', facility: 'Platz oder Halle',
      add: 'Training hinzufügen', save: 'Änderungen speichern', cancel: 'Abbrechen', edit: 'Bearbeiten', remove: 'Löschen',
      empty: 'Noch keine Trainings im Wochenplan.', confirm: 'Dieses Training löschen?',
      invalid: 'Bitte Tag, Uhrzeiten, Zeitraum, Mannschaft und Anlage prüfen. Das Ende muss nach dem Beginn liegen.',
      loadError: 'Der Wochenplan konnte nicht geladen werden. Bitte Supabase-Konfiguration prüfen und erneut versuchen.',
      saveError: 'Speichern fehlgeschlagen. Die Änderung wurde nicht bestätigt; bitte erneut versuchen.',
      refreshError: 'Änderung gespeichert, aber der Wochenplan konnte nicht aktualisiert werden. Bitte den Bereich erneut öffnen.',
      days: ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag']
    }
  };

  const FIELDS = ['giorno', 'inizio', 'fine', 'squadra', 'struttura', 'data_inizio', 'data_fine'];

  function validate(values) {
    const giorno = Number(values.giorno);
    const squadra = String(values.squadra || '').trim();
    const struttura = String(values.struttura || '').trim();
    const validTime = value => /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
    if (!Number.isInteger(giorno) || giorno < 1 || giorno > 7 ||
        !validTime(values.inizio) || !validTime(values.fine) || values.inizio >= values.fine ||
        !squadra || squadra.length > 150 || !struttura || struttura.length > 150) return null;
    const validDate = value => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));
    const { data_inizio, data_fine } = values;
    if ((data_inizio && !validDate(data_inizio)) || (data_fine && !validDate(data_fine)) ||
        (data_inizio && data_fine && data_fine < data_inizio)) return null;
    const result = { giorno, inizio: values.inizio, fine: values.fine, squadra, struttura };
    if (data_inizio) result.data_inizio = data_inizio;
    if (data_fine) result.data_fine = data_fine;
    if (values.id) result.id = values.id;
    return result;
  }

  function mount(container, { client, code, getLang, getRole, onEntries }) {
    container.innerHTML = `
      <div class="bg-white p-5 rounded-xl shadow-sm border border-slate-200 space-y-4">
        <h3 data-plan-text="title" class="text-base font-bold"></h3>
        <p data-plan-text="description" class="text-sm text-slate-600"></p>
        <form class="grid grid-cols-1 md:grid-cols-3 gap-3">
          <label class="text-sm"><span data-plan-text="day"></span><select name="giorno" required class="block w-full p-2 border rounded-lg"></select></label>
          <label class="text-sm"><span data-plan-text="start"></span><input name="inizio" type="time" required class="block w-full p-2 border rounded-lg"></label>
          <label class="text-sm"><span data-plan-text="end"></span><input name="fine" type="time" required class="block w-full p-2 border rounded-lg"></label>
          <label class="text-sm"><span data-plan-text="team"></span><input name="squadra" maxlength="150" required class="block w-full p-2 border rounded-lg"></label>
          <label class="text-sm"><span data-plan-text="from"></span><input name="data_inizio" type="date" class="block w-full p-2 border rounded-lg"></label>
          <label class="text-sm"><span data-plan-text="until"></span><input name="data_fine" type="date" class="block w-full p-2 border rounded-lg"></label>
          <label class="text-sm"><span data-plan-text="facility"></span><input name="struttura" maxlength="150" required class="block w-full p-2 border rounded-lg"></label>
          <select name="sezione_id" aria-label="Sektion" class="hidden w-full p-2 border rounded-lg"></select>
          <div class="flex items-end gap-2"><button type="submit" class="px-4 py-2 bg-emerald-600 text-white rounded-lg"></button>
            <button type="button" data-plan-cancel class="hidden px-4 py-2 border rounded-lg"></button></div>
        </form>
        <p data-plan-status role="status" aria-live="polite" class="text-sm text-rose-700"></p>
        <ul data-plan-list class="divide-y divide-slate-200"></ul>
        <p data-plan-empty class="hidden text-sm text-slate-600"></p>
      </div>`;
    const form = container.querySelector('form');
    const list = container.querySelector('[data-plan-list]');
    const empty = container.querySelector('[data-plan-empty]');
    const status = container.querySelector('[data-plan-status]');
    const submit = form.querySelector('button[type="submit"]');
    const cancel = form.querySelector('[data-plan-cancel]');
    let entries = [];
    let loaded = false;
    let editId = null;
    let generation = 0;
    let busy = false;
    const t = () => translations[getLang()] || translations.de;
    const setStatus = key => { status.textContent = key ? t()[key] : ''; };

    async function call(action, data = {}) {
      const { data: result, error } = await client.rpc('piano_settimanale', {
        p_codice: code, p_azione: action, p_dati: data
      });
      if (error) throw error;
      return result;
    }

    const fillSection = value => {
      const select = form.elements.sezione_id;
      if (select) root.AthledoSektion?.fill(select, getRole?.(), getLang(), value === undefined ? select.value : value);
    };

    function reset() {
      editId = null;
      form.reset();
      fillSection();
      cancel.classList.add('hidden');
      submit.textContent = t().add;
    }

    const day = value => value.split('-').reverse().join('.');
    function period({ data_inizio, data_fine }) {
      if (data_inizio && data_fine) return ` · ${day(data_inizio)} – ${day(data_fine)}`;
      if (data_inizio) return ` · ${t().since} ${day(data_inizio)}`;
      return data_fine ? ` · ${t().to} ${day(data_fine)}` : '';
    }

    function render() {
      onEntries?.(entries);
      list.replaceChildren();
      empty.classList.toggle('hidden', !loaded || entries.length !== 0);
      for (const entry of entries) {
        const row = document.createElement('li');
        row.className = 'flex flex-wrap items-center gap-3 py-3';
        const details = document.createElement('span');
        details.className = 'flex-1 min-w-[12rem] text-sm';
        details.textContent = `${t().days[entry.giorno - 1]} · ${entry.inizio}–${entry.fine} · ${entry.squadra} · ${entry.struttura}${period(entry)}`;
        const edit = document.createElement('button');
        edit.type = 'button';
        edit.className = 'px-3 py-1 border rounded-lg text-sm';
        edit.textContent = t().edit;
        edit.disabled = busy;
        edit.addEventListener('click', () => {
          editId = entry.id;
          for (const name of FIELDS) form.elements[name].value = entry[name] || '';
          fillSection(entry.sezione_id);
          submit.textContent = t().save;
          cancel.classList.remove('hidden');
          setStatus('');
        });
        const remove = document.createElement('button');
        remove.type = 'button';
        remove.className = 'px-3 py-1 border rounded-lg text-sm';
        remove.textContent = t().remove;
        remove.disabled = busy;
        remove.addEventListener('click', () => {
          if (root.confirm(t().confirm)) mutate('elimina', { id: entry.id });
        });
        row.append(details, edit, remove);
        list.append(row);
      }
    }

    function redraw() {
      container.querySelectorAll('[data-plan-text]').forEach(element => {
        element.textContent = t()[element.dataset.planText];
      });
      const select = form.elements.giorno;
      const selected = select.value;
      select.replaceChildren(...t().days.map((day, index) => {
        const option = document.createElement('option');
        option.value = String(index + 1);
        option.textContent = day;
        return option;
      }));
      if (selected) select.value = selected;
      fillSection();
      submit.textContent = editId === null ? t().add : t().save;
      cancel.textContent = t().cancel;
      empty.textContent = t().empty;
      render();
    }

    async function load() {
      if (busy) return false;
      const current = ++generation;
      try {
        const result = await call('elenco');
        if (current !== generation) return false;
        if (!Array.isArray(result)) throw new Error('Invalid weekly plan response');
        entries = result;
        loaded = true;
        setStatus('');
        render();
        return true;
      } catch (error) {
        if (current !== generation) return false;
        console.error('Caricamento piano settimanale fallito:', error);
        entries = [];
        loaded = false;
        render();
        setStatus('loadError');
        return false;
      }
    }

    async function mutate(action, data) {
      if (busy) return;
      const current = ++generation;
      busy = true;
      submit.disabled = true;
      render();
      try {
        await call(action, data);
        if (current !== generation) return;
        reset();
        try {
          const result = await call('elenco');
          if (current !== generation) return;
          if (!Array.isArray(result)) throw new Error('Invalid weekly plan response');
          entries = result;
          loaded = true;
          // Ein alter Datenbankstand ignoriert den Zeitraum stillschweigend: darauf hinweisen.
          const lost = action === 'salva' && (data.data_inizio || data.data_fine) && !result.some(entry => 'data_inizio' in entry);
          setStatus(lost ? 'noPeriod' : '');
        } catch (error) {
          if (current !== generation) return;
          console.error('Aggiornamento piano settimanale fallito:', error);
          entries = [];
          loaded = false;
          setStatus('refreshError');
        }
      } catch (error) {
        if (current !== generation) return;
        console.error('Salvataggio piano settimanale fallito:', error);
        setStatus('saveError');
      } finally {
        if (generation === current) {
          busy = false;
          submit.disabled = false;
          render();
        }
      }
    }

    form.addEventListener('submit', event => {
      event.preventDefault();
      const values = {};
      for (const name of FIELDS) values[name] = form.elements[name].value;
      if (editId !== null) values.id = editId;
      const payload = validate(values);
      if (!payload) { setStatus('invalid'); return; }
      if (form.elements.sezione_id) payload.sezione_id = form.elements.sezione_id.value;
      // Leere Felder mitschicken, damit ein Zeitraum auch wieder entfernt werden kann.
      payload.data_inizio = values.data_inizio || '';
      payload.data_fine = values.data_fine || '';
      mutate('salva', payload);
    });
    cancel.addEventListener('click', () => { reset(); setStatus(''); });
    redraw();

    return {
      load,
      redraw,
      entries: () => entries,
      clear() {
        generation++;
        entries = [];
        loaded = false;
        busy = false;
        submit.disabled = false;
        reset();
        setStatus('');
        render();
      }
    };
  }

  const api = { validate, mount };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.AthledoPiano = api;
})(typeof window !== 'undefined' ? window : globalThis);
