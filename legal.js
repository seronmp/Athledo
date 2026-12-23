// Sprache aus ?lang=de|it, sonst Browsersprache. Ohne JavaScript bleiben beide sichtbar.
(() => {
  const asked = new URLSearchParams(location.search).get('lang');
  const lang = asked === 'it' || asked === 'de' ? asked : (navigator.language || '').startsWith('it') ? 'it' : 'de';
  document.documentElement.lang = lang;
  document.querySelectorAll('[data-lang]').forEach(el => { el.hidden = el.dataset.lang !== lang; });
})();
