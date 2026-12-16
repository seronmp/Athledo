(function (root) {
  const messages = {
    de: {
      invalid: 'Bitte Bezeichnung und Betrag zwischen 1 und 10.000 Euro prüfen.',
      account_missing: 'Für diesen Verein ist noch kein Standard-Sandbox-Konto zugeordnet. Bitte den Plattformadministrator kontaktieren.',
      account_type: 'Das zugeordnete Stripe-Konto ist kein Standard-Konto.',
      sandbox_warning: 'Stripe meldet dieses Konto als nicht für Zahlungen freigeschaltet. Testzahlungen könnten dennoch funktionieren; die Freischaltung im Live-Modus wird dadurch nicht bestätigt.',
      sandbox_required: 'Stripe-Sandbox ist nicht eingerichtet.',
      failed: 'Der Link konnte nicht bestätigt werden. Bitte vor einem erneuten Versuch die Stripe-Dashboard-Links prüfen.',
      copied: 'Link kopiert.',
      copy_failed: 'Kopieren fehlgeschlagen. Bitte den Link im Feld auswählen und kopieren.'
    },
    it: {
      invalid: 'Controlla la descrizione e l’importo tra 1 e 10.000 euro.',
      account_missing: 'Nessun conto Standard sandbox è associato a questa associazione. Contatta l’amministratore della piattaforma.',
      account_type: 'Il conto Stripe associato non è un conto Standard.',
      sandbox_warning: 'Stripe segnala che il conto non è abilitato ai pagamenti. I pagamenti di prova potrebbero comunque funzionare; questo non conferma l’abilitazione in modalità live.',
      sandbox_required: 'La sandbox Stripe non è configurata.',
      failed: 'Impossibile confermare il link. Controlla i link nella dashboard Stripe prima di riprovare.',
      copied: 'Link copiato.',
      copy_failed: 'Copia non riuscita. Seleziona e copia il link nel campo.'
    }
  };

  function mount({ client, code, getLang }) {
    const form = document.getElementById('stripe-link-form');
    const result = document.getElementById('stripe-link-result');
    const status = document.getElementById('stripe-link-status');
    const output = document.getElementById('stripe-link-url');
    const submit = document.getElementById('stripe-link-submit');
    let attempt;
    let generation = 0;
    const text = key => (messages[getLang()] || messages.de)[key] || (messages[getLang()] || messages.de).failed;

    function clear() {
      generation++;
      attempt = undefined;
      form.reset();
      output.value = '';
      result.classList.add('hidden');
      status.textContent = '';
    }

    form.addEventListener('input', () => { attempt = undefined; });
    form.addEventListener('submit', async event => {
      event.preventDefault();
      const title = form.elements.titolo.value.trim();
      const amount = root.AthledoPagamenti.parseEuro(form.elements.importo.value);
      status.textContent = '';
      result.classList.add('hidden');
      output.value = '';
      if (!title || title.length > 150 || amount === null) {
        status.textContent = text('invalid');
        return;
      }
      if (!attempt) attempt = root.crypto.randomUUID();
      const current = generation;
      submit.disabled = true;
      try {
        const { data, error } = await client.functions.invoke('crea-link-generale', {
          body: { codice: code, titolo: title, centesimi: amount, richiesta: attempt }
        });
        if (current !== generation) return;
        if (error) {
          let reason = 'failed';
          if (error.context instanceof Response) {
            try {
              const details = await error.context.json();
              if (current !== generation) return;
              if (typeof details.error === 'string') reason = details.error;
            } catch (parseError) {
              console.error('Stripe error response invalid:', parseError);
            }
          }
          status.textContent = text(reason);
          console.error('Stripe link creation failed:', error);
          return;
        }
        const url = new URL(data.url);
        if (url.protocol !== 'https:' || url.hostname !== 'buy.stripe.com') throw new Error('Invalid Stripe URL');
        output.value = url.href;
        result.classList.remove('hidden');
        if (data.charges_enabled === false) status.textContent = text('sandbox_warning');
        attempt = undefined;
      } catch (error) {
        if (current !== generation) return;
        console.error('Stripe link creation failed:', error);
        status.textContent = text('failed');
      } finally {
        submit.disabled = false;
      }
    });

    document.getElementById('stripe-link-copy').addEventListener('click', async () => {
      try {
        await root.navigator.clipboard.writeText(output.value);
        status.textContent = text('copied');
      } catch (error) {
        console.error('Copy failed:', error);
        status.textContent = text('copy_failed');
        output.select();
      }
    });

    return { clear };
  }

  root.AthledoStripeLinks = { mount };
})(window);
