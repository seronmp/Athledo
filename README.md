# Athledo
Application for Sports clubs

## Prova la piattaforma

Il sito pubblicato è su GitHub Pages:

- [Dashboard SPG Obervinschgau](https://seronmp.github.io/Athledo/?associazione=spg-obervinschgau)
- [Invio certificato per SPG Obervinschgau](https://seronmp.github.io/Athledo/certificato-mals.html?associazione=spg-obervinschgau)
- [Archivio certificati per SPG Obervinschgau](https://seronmp.github.io/Athledo/archivio-certificati.html?associazione=spg-obervinschgau)
- [Portale famiglie per SPG Obervinschgau](https://seronmp.github.io/Athledo/famiglie.html?associazione=spg-obervinschgau)

L'archivio richiede un account autorizzato per l'associazione. L'invio pubblico è disabilitato finché l'associazione non lo attiva. Usa solo dati fittizi per le prove.

### Anteprima Athledo Plus

Per provare il layout Plus in locale, avvia `python3 -m http.server 8000` nella cartella del progetto e apri [index-plus.html](http://localhost:8000/index-plus.html). Il login di questa pagina è solo dimostrativo e non verifica le credenziali; i nuovi moduli conservano i dati solo in memoria e i moduli campi e pulmini possono chiamare API locali. Usala solo in un ambiente di test, con dati fittizi e senza servizi locali reali.

## Certificati medici delle associazioni

Le pagine sono in tedesco:

- [Invio per i genitori](certificato-mals.html): nome atleta, genitore, email, scadenza e PDF fino a 5 MiB.
- [Archivio riservato](archivio-certificati.html): accesso Supabase, elenco delle scadenze e download. Le scadenze nei prossimi 30 giorni sono evidenziate; la data inserita deve essere verificata dall'associazione.

Il PDF e i dati sono salvati insieme nel database Supabase. Le funzioni di elenco e download verificano l'appartenenza dell'utente all'associazione richiesta. La pagina non consente ai genitori di consultare quanto inviato. L'invio pubblico è disabilitato inizialmente.

### Dashboard unificata

L'amministratore accede alla [dashboard](index.html) tramite il link dedicato alla propria associazione e usa l'account Supabase autorizzato per quella associazione. La schermata di login non mostra un elenco di associazioni; il link stabilisce il contesto e la dashboard verifica comunque il permesso prima di mostrare l'interfaccia. L'archivio incorporato condivide la sessione e continua a verificare i permessi sul server per elenco e download.

Su Cloudflare il percorso della dashboard è `/athledo/dashboard?associazione=CODICE`; su GitHub Pages è la pagina principale del progetto con lo stesso parametro. Usare il codice dell'associazione nel link dedicato; senza il parametro la dashboard non consente l'accesso. Le altre sezioni sono demo con dati di esempio: non inserire dati personali reali. I moduli campi e pulmini sono in sola visualizzazione e non chiamano le vecchie API locali. Gli utenti della precedente dashboard devono essere associati a un'associazione nella tabella degli amministratori per continuare ad accedere.

### Configurazione

1. Nel progetto Supabase configurato in `index.html`, eseguire [associazioni.sql](associazioni.sql) nel SQL Editor, se non è già stato eseguito. Non esporre lo schema `archivio_associazioni` tramite le API. Lo script precedente [certificati.sql](certificati.sql) è relativo al vecchio archivio ASV Mals e non è usato dalle nuove pagine; eventuali dati in quello schema non vengono migrati automaticamente.
2. Creare l'associazione e un account Supabase Auth per ciascun amministratore autorizzato. Nel SQL Editor, collegare all'associazione l'UUID dell'utente (visibile in Authentication > Users):

   ```sql
   insert into archivio_associazioni.associazioni (codice, nome)
   values ('spg-obervinschgau', 'SPG Obervinschgau')
   on conflict (codice) do nothing;

   insert into archivio_associazioni.amministratori (associazione_id, user_id)
   select id, 'UUID-DELL-UTENTE'::uuid
   from archivio_associazioni.associazioni
   where codice = 'spg-obervinschgau'
   on conflict do nothing;
   ```

   Sostituire l'UUID con quello reale. Verificare che sia stata inserita una riga nella tabella amministratori: se il codice non esiste, la `select` non inserisce nulla. Per revocare l'accesso, eliminare la relativa riga. Non usare la chiave service role nelle pagine web.
3. I link includono il codice dell'associazione; ad esempio, per SPG Obervinschgau:

   - Invio: `https://seronmp.github.io/Athledo/certificato-mals.html?associazione=spg-obervinschgau`
   - Archivio: `https://seronmp.github.io/Athledo/archivio-certificati.html?associazione=spg-obervinschgau`

   Per un'altra associazione usare il suo codice esatto nei due link. Il codice non è una password: i permessi sono verificati da Supabase. Senza codice valido le pagine non consentono l'invio o l'accesso.

   Su Cloudflare, il file [_redirects](_redirects) espone anche `/athledo/?associazione=spg-obervinschgau` per l'invio e `/athledo/archivio-certificati?associazione=spg-obervinschgau` per l'archivio. Il dominio deve indirizzare il percorso `/athledo/*` al progetto che pubblica i file statici. Verificare entrambi i percorsi dopo la pubblicazione; non sono supportati dal server locale Python.
4. Per una prova locale con dati fittizi, dalla cartella del progetto avviare `python3 -m http.server 8000` e aprire `http://localhost:8000/archivio-certificati.html?associazione=spg-obervinschgau`. L'archivio può essere provato anche con l'invio disabilitato. La prova completa dell'invio richiede l'attivazione temporanea, poi la disattivazione; usare solo dati fittizi in un ambiente di test, verificare gli account non autorizzati e rimuovere i dati di prova.
5. Pubblicare le pagine tramite HTTPS. Prima di aprire l'invio alle famiglie, completare le verifiche di seguito. Solo allora abilitare l'invio dal SQL Editor:

   ```sql
   update archivio_associazioni.associazioni
   set invio_attivo = true
   where codice = 'spg-obervinschgau';
   ```

   Per sospenderlo, impostare `invio_attivo = false` per la stessa associazione. Condividere il link della pagina di invio con le famiglie; l'archivio ha un indirizzo distinto.

### Prima dell'uso con dati reali

I certificati contengono dati sanitari, anche di minori. L'associazione deve definire e fornire ai genitori un'informativa privacy appropriata, stabilire base giuridica, tempi di conservazione e procedure di cancellazione, e verificare contratti, ubicazione dei dati e backup con il fornitore. Il riferimento all'informativa nella pagina va sostituito o integrato con un collegamento all'informativa effettiva.

L'endpoint di invio è pubblico: predisporre protezioni contro abuso e caricamenti massivi, limiti adeguati, monitoraggio, scansione dei file e gestione degli incidenti prima dell'attivazione. Il controllo della firma PDF non è una scansione antivirus. Verificare anche la sicurezza degli account amministratori (inclusa MFA), il ripristino dei backup, gli accessi e le modalità di cancellazione. Questa configurazione non costituisce da sola una garanzia di conformità GDPR.

## Portale famiglie

Il [portale per i genitori](famiglie.html) è in tedesco e usa il link con il codice dell'associazione: `https://seronmp.github.io/Athledo/famiglie.html?associazione=spg-obervinschgau` (su Cloudflare `/athledo/famiglie?associazione=CODICE`). I genitori creano un account (o accedono), inviano la richiesta per il proprio figlio e, dopo l'approvazione dell'associazione, vedono comunicazioni, appuntamenti e partite della squadra del figlio, con i convocati.

Configurazione: eseguire [portale-famiglie.sql](portale-famiglie.sql) nel SQL Editor dopo [associazioni.sql](associazioni.sql). Squadre, atleti, approvazioni delle richieste, comunicazioni, appuntamenti e partite (con convocati) si gestiscono dalla scheda "Familienportal" della [dashboard](index.html), implementata in [gestione.js](gestione.js). In alternativa, si possono inserire dal SQL Editor, ad esempio:

```sql
insert into archivio_associazioni.squadre (associazione_id, nome)
select id, 'U17' from archivio_associazioni.associazioni where codice = 'spg-obervinschgau';

insert into archivio_associazioni.atleti_portale (associazione_id, squadra_id, nome)
select s.associazione_id, s.id, 'Nome Cognome'
from archivio_associazioni.squadre s
join archivio_associazioni.associazioni a on a.id = s.associazione_id
where a.codice = 'spg-obervinschgau' and s.nome = 'U17';

-- Approvazione: collegare l'account del genitore all'atleta, poi segnare la richiesta
insert into archivio_associazioni.genitori_atleti (associazione_id, user_id, atleta_id)
values (1, 'UUID-DEL-GENITORE'::uuid, 1);
update archivio_associazioni.richieste_genitori set stato = 'approved' where id = 1;
```

Sostituire gli identificatori d'esempio con quelli reali. Usare solo dati fittizi finché la pagina non è stata verificata.

### Prova del portale famiglie

1. Eseguire [associazioni.sql](associazioni.sql) e [portale-famiglie.sql](portale-famiglie.sql) e creare l'associazione (passo 2 della configurazione sopra).
2. Avviare il server locale: `python3 -m http.server 8000`. In GitHub Codespaces `localhost:8000` non si apre dal proprio browser: usare la scheda "Porte" (Ports), aprire l'indirizzo inoltrato della porta 8000 (`https://NOME-CODESPACE-8000.app.github.dev/`) e aggiungere `famiglie.html?associazione=spg-obervinschgau`. Se GitHub chiede l'accesso, usare l'account proprietario del Codespace oppure impostare la porta come "Public" solo per la prova.
3. Creare l'utente genitore. Con un indirizzo fittizio senza casella e-mail: in Supabase, Authentication > Users > Add user > Create new user, con "Auto Confirm User" attivo (oppure disattivare temporaneamente "Confirm email" in Authentication > Providers > Email). Poi accedere con "Anmelden"; "Konto erstellen" serve solo se la conferma e-mail è disattivata o l'indirizzo è reale.
4. Inserire squadra, atleta, collegamento al genitore e contenuti di prova dal SQL Editor (sostituire il prefisso dell'e-mail del genitore):

   ```sql
   do $$
   declare
     v_ass bigint;
     v_user uuid;
     v_team bigint;
     v_atleta bigint;
     v_inhalt bigint;
   begin
     select id into v_ass from archivio_associazioni.associazioni where codice = 'spg-obervinschgau';
     select id into v_user from auth.users where email ilike 'eltern%' order by created_at desc limit 1;
     if v_ass is null or v_user is null then
       raise exception 'Associazione o utente non trovato';
     end if;

     insert into archivio_associazioni.squadre (associazione_id, nome)
     values (v_ass, 'U17') on conflict (associazione_id, nome) do nothing;
     select id into v_team from archivio_associazioni.squadre where associazione_id = v_ass and nome = 'U17';

     insert into archivio_associazioni.atleti_portale (associazione_id, squadra_id, nome)
     values (v_ass, v_team, 'Test Kind') returning id into v_atleta;

     insert into archivio_associazioni.genitori_atleti (associazione_id, user_id, atleta_id)
     values (v_ass, v_user, v_atleta);

     insert into archivio_associazioni.contenuti_squadra
       (associazione_id, squadra_id, tipo, titolo, descrizione, inizio, luogo)
     values (v_ass, v_team, 'match', 'Heimspiel', 'Testspiel', now() + interval '3 days', 'Mals')
     returning id into v_inhalt;

     insert into archivio_associazioni.convocazioni (associazione_id, contenuto_id, atleta_id)
     values (v_ass, v_inhalt, v_atleta);

     insert into archivio_associazioni.contenuti_squadra (associazione_id, squadra_id, tipo, titolo, descrizione)
     values (v_ass, v_team, 'message', 'Willkommen', 'Das ist eine Testmitteilung.');
   end $$;
   ```

5. Ricaricare la pagina: devono comparire "Test Kind (U17)", la partita con "Aufgeboten: Test Kind" e la comunicazione. Verificare anche: richiesta di un altro figlio ("in Prüfung"), un secondo account non approvato che non vede nulla, link senza codice o con codice non valido (accesso disabilitato) e uscita con "Abmelden".
6. Pulizia dei dati di prova: eliminare i contenuti, l'atleta, le richieste e la squadra di prova, poi l'utente da Authentication > Users:

   ```sql
   delete from archivio_associazioni.contenuti_squadra
   where squadra_id in (select id from archivio_associazioni.squadre where nome = 'U17');
   delete from archivio_associazioni.atleti_portale where nome = 'Test Kind';
   delete from archivio_associazioni.richieste_genitori;
   delete from archivio_associazioni.squadre where nome = 'U17';
   ```

   La riga su `richieste_genitori` cancella tutte le richieste: usarla solo se nel database ci sono soltanto dati di prova.

Test automatici (senza Supabase): `node --test tests/*.test.js`.

## Quote e pagamenti con Stripe

Le associazioni creano le quote per squadra dalla scheda "Beiträge" della [dashboard](index.html) ([pagamenti.js](pagamenti.js)); i genitori le vedono nel [portale famiglie](famiglie.html) e pagano con carta su una pagina ospitata da Stripe Checkout. I dati della carta non passano mai da queste pagine. Con Stripe Connect (account Express, un conto per associazione) l'importo viene trasferito all'account Stripe dell'associazione, che lo accredita sul suo conto bancario. L'importo è sempre letto dal database, non dal browser. Chi paga con bonifico può essere segnato come pagato a mano dalla dashboard.

I metodi di pagamento offerti (carta, SEPA, ecc.) si impostano nella Dashboard Stripe, in Impostazioni > Metodi di pagamento.

Configurazione (prova con account Stripe in modalità test):

1. Nel SQL Editor di Supabase eseguire [pagamenti.sql](pagamenti.sql), dopo [associazioni.sql](associazioni.sql) e [portale-famiglie.sql](portale-famiglie.sql).
2. Nella Dashboard Stripe (modalità test) attivare Connect. Poi installare la [Supabase CLI](https://supabase.com/docs/guides/cli), eseguire `supabase login` e `supabase link --project-ref qnwtpqwlovdwtjbuqppu`.
3. Impostare i segreti (mai nel repository né nelle pagine web). `ALLOWED_ORIGINS` elenca i siti da cui si può tornare dopo il pagamento, separati da virgola; per le prove in Codespaces aggiungere l'indirizzo inoltrato della porta 8000:

   ```
   supabase secrets set STRIPE_SECRET_KEY=sk_test_... ALLOWED_ORIGINS=https://seronmp.github.io
   ```

4. Pubblicare le funzioni in [supabase/functions](supabase/functions). Il webhook deve essere senza verifica JWT, perché Stripe non invia un token Supabase; la firma di Stripe è verificata nel codice:

   ```
   supabase functions deploy connect-onboarding
   supabase functions deploy create-checkout
   supabase functions deploy stripe-webhook --no-verify-jwt
   ```

5. Nella Dashboard Stripe > Sviluppatori > Webhook aggiungere l'endpoint `https://qnwtpqwlovdwtjbuqppu.supabase.co/functions/v1/stripe-webhook` (eventi del proprio account, non degli account collegati) per gli eventi `checkout.session.completed` e `checkout.session.async_payment_succeeded`. Copiare il segreto di firma e salvarlo: `supabase secrets set STRIPE_WEBHOOK_SECRET=whsec_...`.
6. Nella dashboard, scheda "Beiträge": "Mit Stripe verbinden" e completare la procedura (in modalità test Stripe offre dati di prova). Quando lo stato diventa "Aktiv", creare una quota per una squadra. Il genitore approvato la vede in [famiglie.html](famiglie.html) e può pagare con la carta di prova `4242 4242 4242 4242` (qualsiasi data futura e CVC). Dopo il pagamento il webhook segna la quota come pagata.

Con Connect la piattaforma risulta l'esercente per i pagamenti (addebiti con destinazione): rimborsi e contestazioni passano da Athledo. Prima dell'uso con denaro reale, far verificare con un consulente i termini Stripe, le commissioni, gli obblighi fiscali e le ricevute delle associazioni.

### App installabile sul telefono

Le pagine [famiglie.html](famiglie.html) e [index.html](index.html) caricano [pwa.js](pwa.js). Lo script crea il manifest dal link aperto (il codice dell'associazione resta nell'indirizzo di avvio), registra [sw.js](sw.js) e mostra in basso a destra il pulsante "App installieren". Su Android/Chrome apre la finestra di installazione; su iOS mostra le istruzioni "Condividi" > "Aggiungi alla schermata Home". L'installazione richiede HTTPS (ad esempio l'indirizzo inoltrato dello Codespace). Il service worker memorizza solo file statici dello stesso dominio (icone e `theme.css`) e mai le risposte di Supabase. Le icone `icon-192.png` e `icon-512.png` sono segnaposto e si possono sostituire con il logo. Su Cloudflare i file sono esposti da [_redirects](_redirects) sotto `/athledo/`.

### Struttura del progetto

- Pagine: [index.html](index.html) (dashboard), [index-plus.html](index-plus.html) (anteprima Plus), [index-v2.html](index-v2.html) (versione precedente), [certificato-mals.html](certificato-mals.html), [archivio-certificati.html](archivio-certificati.html), [famiglie.html](famiglie.html).
- Script e stile: [gestione.js](gestione.js) (gestione del portale famiglie), [pagamenti.js](pagamenti.js) (quote e pagamenti), [athledo-plus.js](athledo-plus.js), [pwa.js](pwa.js), [sw.js](sw.js), [theme.css](theme.css).
- Database Supabase: [associazioni.sql](associazioni.sql), [portale-famiglie.sql](portale-famiglie.sql), [pagamenti.sql](pagamenti.sql), [certificati.sql](certificati.sql) (vecchio archivio, non usato).
- Funzioni Supabase Edge per Stripe: [supabase/functions](supabase/functions) (`connect-onboarding`, `create-checkout`, `stripe-webhook`).
- Pubblicazione: [_redirects](_redirects) per Cloudflare, GitHub Pages per il sito pubblicato. Le modifiche locali (portale famiglie, app installabile, layout Plus, test) non sono ancora state inviate al repository, quindi il sito pubblicato ha ancora la versione precedente.

## Stato del progetto

### Completato

- Invio dei certificati medici da parte dei genitori ([certificato-mals.html](certificato-mals.html)), archivio riservato con download ([archivio-certificati.html](archivio-certificati.html)) e funzioni Supabase con verifica dei permessi ([associazioni.sql](associazioni.sql)).
- Dashboard unificata con accesso per associazione e archivio incorporato ([index.html](index.html)); le altre sezioni sono demo.
- Layout Plus ([athledo-plus.js](athledo-plus.js), [index-plus.html](index-plus.html)): Home, Appuntamenti con presenze, Bacheca e footer, con dati solo in memoria.
- Portale famiglie collegato a Supabase: accesso e registrazione, richiesta figlio, elenco figli, comunicazioni, appuntamenti e partite ([famiglie.html](famiglie.html), [portale-famiglie.sql](portale-famiglie.sql)).
- Gestione del portale famiglie nella dashboard (scheda "Familienportal"): squadre, atleti, approvazione richieste, comunicazioni, appuntamenti e partite con convocati ([gestione.js](gestione.js)).
- Quote e pagamenti: sezione Stripe Connect con quote per squadra, pagamento con carta dal portale famiglie, webhook e segnatura manuale dei bonifici (non ancora provato con Stripe, il database è stato verificato con PostgreSQL).
- Percorsi Cloudflare in [_redirects](_redirects) e test automatici in [tests](tests) (`node --test tests/*.test.js`).
- App installabile sul telefono: [pwa.js](pwa.js) crea il manifest dal link aperto (compreso il codice associazione), registra il service worker [sw.js](sw.js) e mostra il pulsante "App installieren" (su iOS con istruzioni per "Aggiungi alla schermata Home"). Icone in `icon-192.png` e `icon-512.png`; serve HTTPS. Il service worker non salva mai le risposte di Supabase.

### Da implementare

- Inviare al repository le modifiche locali (commit e push), verificare le pagine su GitHub Pages e Cloudflare e provare l'installazione dell'app da un telefono reale.
- Provare i pagamenti con l'account Stripe di prova: pubblicare le funzioni, impostare i segreti e il webhook (vedi "Quote e pagamenti con Stripe") e fare un pagamento di prova completo.
- Pagamenti: ricevute per i genitori, rimborsi dalla dashboard e quote per singolo atleta (oggi si creano per squadra).
- Collegare le sezioni demo della dashboard (atleti, tesoreria, campi, pulmini) a dati reali su Supabase; oggi i dati non vengono salvati.
- Appuntamenti, presenze e bacheca del layout Plus su Supabase, invece che in memoria.
- Pagine del footer Plus (`privacy.html`, `agb.html`, `kontakt.html`, `impressum.html`) e informativa privacy reale richiamata dalle pagine con dati sanitari.
- Unificare `index.html` e `index-plus.html`: i due file sono quasi identici e `index-v2.html` è una versione precedente.
- Test del portale famiglie con un vero progetto Supabase di prova, comprese conferma e-mail e utenti non autorizzati.
- Misure descritte in "Prima dell'uso con dati reali": protezioni contro abusi sull'invio, MFA, backup, scansione dei file.

### Idee e funzioni future

- **App installabile sul telefono (PWA):** estendere l'installazione a tutte le pagine (certificati, archivio) e aggiungere un uso offline più completo. Oggi il pulsante "App installieren" è in [famiglie.html](famiglie.html) e [index.html](index.html).
- Notifiche push o e-mail alle famiglie per nuove comunicazioni, appuntamenti e convocazioni.
- Risposta dei genitori a appuntamenti e partite (presente/assente) salvata su Supabase, visibile agli allenatori.
- Invio dei certificati medici direttamente dal portale famiglie, collegato al figlio già approvato, invece del link pubblico separato.
- Promemoria automatico sulla scadenza dei certificati, per i genitori e per l'associazione.
- Ruoli oltre all'amministratore, ad esempio allenatori che gestiscono solo la propria squadra.
- Messaggi bilingue (italiano e tedesco) per comunicazioni e appuntamenti, e interfaccia del portale famiglie in entrambe le lingue.
- Condivisione di comunicazioni e convocazioni su WhatsApp dal portale e dalla dashboard.
