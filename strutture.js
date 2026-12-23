(function (root) {
  function validate(values) {
    const nome = String(values.nome || '').trim();
    const note = String(values.note || '').trim();
    if (!nome || nome.length > 150 || !['summer', 'winter'].includes(values.tipo) || note.length > 1000) return null;
    const result = { nome, tipo: values.tipo, note };
    if (values.id) result.id = values.id;
    return result;
  }

  function mount({ client, code, getSeason, setSeason, translate, getRole }) {
    const section = document.getElementById('facility-section');
    const fillSection = value => { if (section) root.AthledoSektion?.fill(section, getRole?.(), 'de', value ?? section.value); };
    const form = document.getElementById('facility-form');
    const id = document.getElementById('facility-id');
    const name = document.getElementById('facility-name');
    const type = document.getElementById('facility-type');
    const notes = document.getElementById('facility-schedule');
    const title = document.getElementById('facility-form-title');
    const submit = document.getElementById('facility-submit-btn');
    const cancel = document.getElementById('facility-cancel-btn');
    const status = document.getElementById('facility-status');
    const tbody = document.getElementById('facilities-tbody');
    let entries = [];
    let loaded = false;
    let busy = false;
    let generation = 0;
    let statusKey = '';

    function setStatus(key) {
      statusKey = key;
      status.textContent = key ? translate(key) : '';
    }

    function enable(enabled) {
      form.querySelectorAll('input, select, button').forEach(element => { element.disabled = !enabled; });
    }

    function reset() {
      form.reset();
      id.value = '';
      fillSection();
      cancel.classList.add('hidden');
      title.textContent = translate('facility_add');
      submit.textContent = translate('save');
    }

    async function call(action, data = {}) {
      const { data: result, error } = await client.rpc('strutture_associazione', {
        p_codice: code, p_azione: action, p_dati: data
      });
      if (error) throw error;
      return result;
    }

    function render() {
      tbody.replaceChildren();
      if (!loaded) return;
      const filtered = entries.filter(entry => entry.tipo === getSeason());
      if (!filtered.length) {
        const row = document.createElement('tr');
        const cell = document.createElement('td');
        cell.colSpan = 4;
        cell.className = 'p-4 text-center text-slate-400';
        cell.textContent = translate('no_facilities');
        row.append(cell);
        tbody.append(row);
        return;
      }
      for (const entry of filtered) {
        const row = document.createElement('tr');
        const owner = root.AthledoSektion?.name(getRole?.(), entry.sezione_id);
        for (const text of [owner ? `${entry.nome} · ${owner}` : entry.nome, translate(entry.tipo), entry.note || '-']) {
          const cell = document.createElement('td');
          cell.className = 'p-3 border-r';
          cell.textContent = text;
          row.append(cell);
        }
        const actions = document.createElement('td');
        actions.className = 'p-3 text-right space-x-2';
        const edit = document.createElement('button');
        edit.type = 'button';
        edit.className = 'text-emerald-600 font-semibold';
        edit.textContent = translate('edit');
        edit.disabled = busy;
        edit.addEventListener('click', () => {
          id.value = entry.id;
          name.value = entry.nome;
          type.value = entry.tipo;
          notes.value = entry.note;
          fillSection(entry.sezione_id);
          title.textContent = translate('facility_edit');
          submit.textContent = translate('update');
          cancel.classList.remove('hidden');
          setStatus('');
          name.focus();
        });
        const remove = document.createElement('button');
        remove.type = 'button';
        remove.className = 'text-rose-600 font-semibold';
        remove.textContent = translate('delete');
        remove.disabled = busy;
        remove.addEventListener('click', () => {
          if (root.confirm(translate('delete_facility_confirm'))) mutate('elimina', { id: entry.id });
        });
        if (entry.modificabile !== false) actions.append(edit, remove);
        row.append(actions);
        tbody.append(row);
      }
    }

    async function load() {
      if (busy) return;
      const current = ++generation;
      enable(false);
      try {
        const result = await call('elenco');
        if (current !== generation) return;
        if (!Array.isArray(result)) throw new Error('Invalid facility response');
        entries = result;
        loaded = true;
        setStatus('');
        enable(true);
      } catch (error) {
        if (current !== generation) return;
        console.error('Caricamento strutture fallito:', error);
        entries = [];
        loaded = false;
        setStatus('load_facility_error');
      }
      if (current === generation) render();
    }

    async function mutate(action, data) {
      if (busy || !loaded) return;
      const current = ++generation;
      busy = true;
      enable(false);
      render();
      try {
        await call(action, data);
        if (current !== generation) return;
        reset();
        if (action === 'salva') setSeason(data.tipo);
        try {
          const result = await call('elenco');
          if (current !== generation) return;
          if (!Array.isArray(result)) throw new Error('Invalid facility response');
          entries = result;
          loaded = true;
          setStatus('');
        } catch (error) {
          if (current !== generation) return;
          console.error('Aggiornamento strutture fallito:', error);
          entries = [];
          loaded = false;
          setStatus('refresh_facility_error');
        }
      } catch (error) {
        if (current !== generation) return;
        console.error('Modifica strutture fallita:', error);
        setStatus(action === 'elimina' ? 'delete_facility_error' : 'save_facility_error');
      } finally {
        if (current === generation) {
          busy = false;
          enable(loaded);
          render();
        }
      }
    }

    form.addEventListener('submit', event => {
      event.preventDefault();
      const payload = validate({ id: id.value, nome: name.value, tipo: type.value, note: notes.value });
      if (!payload) { setStatus('invalid_facility'); return; }
      if (section) payload.sezione_id = section.value;
      mutate('salva', payload);
    });
    cancel.addEventListener('click', () => { reset(); setStatus(''); });
    enable(false);

    return {
      load,
      redraw() {
        fillSection();
        title.textContent = translate(id.value ? 'facility_edit' : 'facility_add');
        submit.textContent = translate(id.value ? 'update' : 'save');
        setStatus(statusKey);
        render();
      },
      render,
      clear() {
        generation++;
        entries = [];
        loaded = false;
        busy = false;
        reset();
        setStatus('');
        enable(false);
        render();
      }
    };
  }

  const api = { validate, mount };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.AthledoStrutture = api;
})(typeof window !== 'undefined' ? window : globalThis);
