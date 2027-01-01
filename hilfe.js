// „? Hilfe“: Suche in kurzen Anleitungen, mit Sprung in den passenden Bereich. Kein Chatbot, keine Daten.
(function (root) {
  // page, Reiter-ID (oder null), [Titel, Text, Suchwörter] auf Deutsch und Italienisch
  const topics = [
    ['index', null, ['Anmelden', 'Den Link des Vereins öffnen und mit E-Mail und Passwort anmelden.', 'login passwort link'], ['Accesso', 'Aprire il link dell’associazione e accedere con e-mail e password.', 'login password link']],
    ['index', 'tab-athletes', ['Mitglied hinzufügen oder importieren', 'Name und Team wählen und „+ Mitglied hinzufügen“. Für viele: „CSV importieren“ mit den Spalten Name;Mannschaft;E-Mail.', 'athlet spieler excel csv liste'], ['Aggiungere o importare soci', 'Inserire nome e squadra. Per molti: importare un CSV con le colonne Nome;Squadra;E-mail.', 'atleta excel csv elenco']],
    ['index', 'tab-athletes', ['Mitgliederkarte ausfüllen', 'Neben dem Namen „Karte“ öffnen: Trikotnummer, Größen, Kontakte und Attest.', 'trikot größe telefon notfall attest'], ['Scheda del socio', 'Accanto al nome aprire la scheda: numero maglia, taglie, contatti e certificato.', 'maglia taglia telefono certificato']],
    ['index', 'tab-manage', ['Eltern freigeben', 'Unter „Offene Anfragen“ prüfen, ein Kind zuordnen und freigeben.', 'anfrage registrierung familie'], ['Approvare i genitori', 'Nelle richieste aperte controllare, assegnare il figlio e approvare.', 'richiesta registrazione famiglia']],
    ['index', 'tab-board', ['Nachricht an Eltern (Pinnwand)', 'Vorlage wählen, [Klammern] ersetzen, veröffentlichen und über WhatsApp teilen. Die Pinnwand erscheint nicht im Elternportal.', 'whatsapp vorlage mitteilung'], ['Messaggio ai genitori (Pinnwand)', 'Scegliere un modello, sostituire le [parentesi], pubblicare e condividere su WhatsApp. Non compare nel portale famiglie.', 'whatsapp modello avviso comunicazione']],
    ['index', 'tab-coaches', ['Trainer, Sektionen und Mannschaften', 'Unter „Organisation“ Sektion oder Mannschaft anlegen und mit „+ Trainer“ zuweisen.', 'neu anlegen sektionsleiter verein'], ['Allenatori, sezioni e squadre', 'In “Organisation” creare sezione o squadra e assegnare con “+ Trainer”.', 'allenatore nuovo responsabile']],
    ['index', 'tab-coaches', ['Anwesenheit, Spiele und Neuigkeiten', 'Mannschaft wählen, dann Trainings, Spiele oder Neuigkeiten öffnen. Neuigkeiten sehen die Eltern im Portal.', 'aufgebot ergebnis training'], ['Presenze, partite e notizie', 'Scegliere la squadra, poi allenamenti, partite o notizie. I genitori vedono le notizie nel portale.', 'convocati risultato allenamento']],
    ['index', 'tab-facilities', ['Trainingszeiten und Kalender', 'Im Wochenplan Tag, Zeit, Mannschaft und Platz eintragen, auf Wunsch mit „Gültig ab“ und „bis“.', 'platz halle wochenplan wiederholen'], ['Orari di allenamento e calendario', 'Nel piano settimanale inserire giorno, ora, squadra e campo, se serve con data iniziale e finale.', 'campo palestra ripetere']],
    ['index', 'tab-facilities', ['Trainingsplan für WhatsApp', 'Unter dem Wochenplan Mannschaft und Zeitraum wählen, Vorschau erstellen und senden.', 'text nachricht woche'], ['Piano allenamenti per WhatsApp', 'Sotto il piano settimanale scegliere squadra e periodo, creare l’anteprima e inviare.', 'testo messaggio settimana']],
    ['index', 'tab-fleet', ['Kleinbus reservieren', '„+ Kleinbus“ legt ein Fahrzeug an; im Kalender eine Fahrt mit Zweck, Zeit und Fahrer eintragen.', 'bus fahrt fahrzeug'], ['Prenotare il pulmino', 'Con “+ Kleinbus” si crea il mezzo; nel calendario inserire viaggio, orario e autista.', 'bus mezzo viaggio autista']],
    ['index', 'tab-payments', ['Beiträge und Zahlungen', 'Beitrag mit Betrag, Fälligkeit und Team anlegen. Zahlung in Stripe oder am Konto prüfen und „Als bezahlt markieren“. Ohne Stripe IBAN selbst mitteilen.', 'quote überweisung iban rechnung geld'], ['Quote e pagamenti', 'Creare la quota con importo, scadenza e squadra. Controllare su Stripe o in banca e segnare come pagata. Senza Stripe comunicare l’IBAN.', 'bonifico iban soldi contributo']],
    ['index', 'tab-cassa', ['Kassabuch: Einnahmen, Ausgaben, Saldo', 'Zuerst den Anfangssaldo von Bank und Kasse eintragen. Bezahlte Beiträge kommen von selbst dazu, Ausgaben und andere Einnahmen unter „Neue Buchung“. Fehler stornieren.', 'kasse buchhaltung ausgabe sponsor saldo csv kassier'], ['Libro cassa: entrate, uscite, saldo', 'Inserire prima il saldo iniziale di banca e cassa. Le quote pagate entrano da sole, uscite e altre entrate con “Nuova registrazione”. Gli errori si annullano.', 'contabilità spesa sponsor saldo csv cassiere']],
    ['index', 'tab-sponsor', ['Sponsoren: Logos zeigen', 'Logo, Name, Webseite und Zeitraum eintragen. Die Logos erscheinen im Familienportal und auf der Pinnwand.', 'sponsor werbung logo banner'], ['Sponsor: mostrare i loghi', 'Inserire logo, nome, sito e periodo. I loghi compaiono nel portale famiglie e nella bacheca.', 'sponsor pubblicità logo banner']],
    ['index', 'tab-certificates', ['Ärztliche Atteste', 'Liste mit Ablaufdatum und Status, PDF herunterladen. Eltern können über den Einreich-Link hochladen.', 'zeugnis ablauf pdf'], ['Certificati medici', 'Elenco con scadenza e stato, scaricare il PDF. I genitori possono caricarlo dal link di invio.', 'scadenza visita pdf']],
    ['allenatori', null, ['Mannschaft wählen', 'Oben die Mannschaft wählen. Die Reiter zeigen Übersicht, Trainings, Spiele und Statistik.', 'trainer team'], null],
    ['allenatori', null, ['Anwesenheit erfassen', 'Reiter „Trainings“: Datum und Minuten eingeben, je Athlet Anwesend, Abwesend oder Entschuldigt wählen und speichern.', 'training entschuldigt fehlt'], null],
    ['allenatori', null, ['Spiel und Aufgebot', 'Reiter „Spiele“: Spiel wählen, Ergebnis eintragen, Aufgebot ankreuzen und speichern.', 'ergebnis aufstellung'], null],
    ['famiglie', null, ['Erstanmeldung', '„Konto erstellen“, E-Mail bestätigen, anmelden und unter „Meine Kinder“ Vor- und Nachname senden. Der Verein gibt das Kind frei.', 'registrieren passwort konto'], null],
    ['famiglie', 'tab-news', ['Neuigkeiten lesen', 'Mitteilungen für die Gruppe des Kindes.', 'nachricht info'], null],
    ['famiglie', 'tab-calendar', ['Termine und Spiele', 'Spiele mit Aufgebot und Tabelle.', 'kalender spiel'], null],
    ['famiglie', 'tab-fees', ['Beitrag bezahlen', 'Offene Beiträge stehen hier. Mit „Jetzt bezahlen“ online zahlen, sonst nach Angabe des Vereins überweisen.', 'zahlung quote überweisung'], null],
    ['famiglie', 'tab-family', ['Daten des Kindes und Attest', 'Daten ergänzen und speichern. Attest als PDF (max. 5 MB) mit Ablaufdatum hochladen, falls freigeschaltet.', 'adresse größe telefon attest hochladen'], null]
  ];

  const plain = value => value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss');

  // Alle Wörter der Anfrage müssen vorkommen.
  function search(page, query, lang) {
    const words = plain(query).split(/\s+/).filter(Boolean);
    return topics.filter(t => t[0] === page).map(([, tab, de, it]) => ({ tab, text: lang === 'it' && it ? it : de }))
      .filter(({ text }) => words.every(word => plain(text.join(' ')).includes(word)));
  }

  function mount() {
    const page = location.pathname.split('/').pop().replace('.html', '') || 'index';
    const name = ['allenatori', 'famiglie'].includes(page) ? page : 'index';
    const el = (tag, props = {}, ...children) => {
      const node = Object.assign(document.createElement(tag), props);
      node.append(...children);
      return node;
    };
    const pill = 'padding:8px 14px;border-radius:999px;border:1px solid #c9b8ee;background:#fff;color:#5b21b6;font:600 13px sans-serif;cursor:pointer;text-decoration:none';
    const button = el('button', { type: 'button', textContent: '? Hilfe',
      style: 'position:fixed;right:1rem;bottom:1rem;z-index:40;padding:10px 16px;border:0;border-radius:999px;background:#7c3aed;color:#fff;font:700 14px sans-serif;box-shadow:0 4px 14px rgba(0,0,0,.3);cursor:pointer' });
    button.onclick = () => {
      const lang = typeof currentLang === 'string' ? currentLang : 'de';
      const de = lang !== 'it';
      const dialog = el('dialog', { style: 'box-sizing:border-box;width:92%;max-width:520px;max-height:85vh;border:0;border-radius:16px;padding:18px;background:#fff;color:#22182f;font:14px sans-serif' });
      const input = el('input', { type: 'search', placeholder: de ? 'Was möchtest du tun? z. B. Trainer, Beitrag' : 'Cosa vuoi fare? es. allenatore, quota',
        style: 'box-sizing:border-box;width:100%;padding:10px 14px;border:1px solid #c9b8ee;border-radius:12px;font:16px sans-serif;background:#fff;color:#22182f' });
      input.setAttribute('aria-label', de ? 'Hilfe durchsuchen' : 'Cerca nell’aiuto');
      const list = el('div');
      const draw = () => {
        list.replaceChildren();
        for (const { tab, text } of search(name, input.value, lang)) {
          const target = tab && document.getElementById(tab);
          // Ausgeschaltete Module und fehlende Rechte blenden den Reiter aus, dann auch die Hilfe dazu.
          if (target && getComputedStyle(target).display === 'none') continue;
          const item = el('details', { style: 'border-top:1px solid #ded3f2;padding:8px 0' },
            el('summary', { textContent: text[0], style: 'cursor:pointer;font-weight:700' }), el('p', { textContent: text[1], style: 'margin:6px 0' }));
          // Nur anbieten, wenn der Reiter gerade sichtbar ist (angemeldet).
          if (target && target.getClientRects().length) {
            item.append(el('button', { type: 'button', textContent: de ? 'Bereich öffnen' : 'Apri la sezione', style: pill,
              onclick: () => { dialog.close(); target.click(); } }));
          }
          list.append(item);
        }
        if (!list.children.length) list.append(el('p', { textContent: de ? 'Nichts gefunden. Bitte ein anderes Wort versuchen.' : 'Nessun risultato. Prova un’altra parola.' }));
        if (list.children.length === 1 && list.firstChild.tagName === 'DETAILS') list.firstChild.open = true;
      };
      input.oninput = draw;
      dialog.append(el('h2', { textContent: de ? 'Hilfe' : 'Aiuto', style: 'margin:0 0 10px;font-size:18px;color:#22182f' }), input, list,
        el('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;margin-top:12px' },
          el('a', { href: 'funktionen.html', target: '_blank', rel: 'noopener', textContent: de ? 'Ganze Anleitung' : 'Guida completa (in tedesco)', style: pill }),
          el('button', { type: 'button', textContent: de ? 'Schließen' : 'Chiudi', style: pill, onclick: () => dialog.close() })));
      dialog.onclose = () => dialog.remove();
      document.body.append(dialog);
      draw();
      dialog.showModal();
      input.focus();
    };
    document.body.append(button);
  }

  const api = { search };
  if (typeof module !== 'undefined') module.exports = api;
  else if (window.top === window.self) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
    else mount();
  }
})(typeof window !== 'undefined' ? window : globalThis);
