// Auswahlliste für die Sektion eines Eintrags (leer = gemeinsam, nur für Hauptadmins).
(function (root) {
  function fill(select, role, lang, value) {
    const sections = role?.sezioni || [];
    const admin = role?.ruolo !== 'sezione';
    const options = [...(admin ? [{ id: '', nome: lang === 'it' ? 'Comune a tutte le sezioni' : 'Gemeinsam (alle Sektionen)' }] : []), ...sections];
    select.replaceChildren(...options.map(entry => {
      const option = document.createElement('option');
      option.value = String(entry.id);
      option.textContent = entry.nome;
      return option;
    }));
    if (value !== undefined) select.value = value === null ? '' : String(value);
    const needed = admin ? sections.length > 0 : sections.length > 1;
    select.classList.toggle('hidden', !needed);
  }
  const name = (role, id) => role?.sezioni?.find(s => s.id === id)?.nome || '';
  root.AthledoSektion = { fill, name };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.AthledoSektion;
})(typeof window !== 'undefined' ? window : globalThis);
