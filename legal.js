// Sprache aus ?lang=de|it, sonst Browsersprache. Ohne JavaScript bleiben beide sichtbar.
(() => {
  const asked = new URLSearchParams(location.search).get('lang');
  const lang = asked === 'it' || asked === 'de' ? asked : (navigator.language || '').startsWith('it') ? 'it' : 'de';
  document.documentElement.lang = lang;
  document.querySelectorAll('[data-lang]').forEach(el => { el.hidden = el.dataset.lang !== lang; });
})();

(async () => {
  const marks = document.querySelectorAll('[data-verein-partei]');
  const code = new URLSearchParams(location.search).get('associazione');
  if (!marks.length || !code) return;
  try {
    const response = await fetch('https://qnwtpqwlovdwtjbuqppu.supabase.co/rest/v1/rpc/testi_associazione', {
      method: 'POST', body: JSON.stringify({ p_codice: code }),
      headers: { apikey: 'sb_publishable_Jzvgwbb7TDlq_8U2dZPyww_hcjNvvV4', 'Content-Type': 'application/json' }
    });
    const data = response.ok && await response.json();
    if (!data || !data.indirizzo) return;
    const text = [data.nome, data.indirizzo, data.codice_fiscale].filter(Boolean).join(', ');
    marks.forEach(mark => mark.replaceWith(document.createTextNode(text)));
  } catch (error) { /* Platzhalter bleibt stehen. */ }
})();
