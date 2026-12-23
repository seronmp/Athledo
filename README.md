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

Per provare il layout Plus in locale, avvia `python3 -m http.server 8000` nella cartella del progetto e apri `http://localhost:8000/index-plus.html?associazione=CODICE`. L'accesso richiede un account amministratore Supabase autorizzato per l'associazione. La Home offre accessi rapidi ad appuntamenti, bacheca e certificati; i suoi contatori e i nuovi moduli sono dimostrativi e i dati sono conservati solo in memoria. Piano settimanale ed elenco strutture sono salvati su Supabase; i pulmini restano in sola visualizzazione. Usare dati fittizi nelle aree demo.

## Certificati medici delle associazioni

Le pagine sono in tedesco:

- [Invio per i genitori](certificato-mals.html): nome atleta, genitore, email, scadenza e PDF fino a 5 MiB.
- [Archivio riservato](archivio-certificati.html): accesso Supabase, elenco delle scadenze e download. Le scadenze nei prossimi 30 giorni sono evidenziate; la data inserita deve essere verificata dall'associazione.

Il PDF e i dati sono salvati insieme nel database Supabase. Le funzioni di elenco e download verificano l'appartenenza dell'utente all'associazione richiesta. La pagina non consente ai genitori di consultare quanto inviato. L'invio pubblico è disabilitato inizialmente.
Il genitore deve inserire la data di scadenza riportata sul certificato; l'archivio segnala i certificati scaduti e quelli in scadenza entro 30 giorni. L'associazione deve verificare la data inserita.

### Dashboard unificata

L'amministratore accede alla [dashboard](index.html) tramite il link dedicato alla propria associazione e usa l'account Supabase autorizzato per quella associazione. La schermata di login non mostra un elenco di associazioni; il link stabilisce il contesto e la dashboard verifica comunque il permesso prima di mostrare l'interfaccia. L'archivio incorporato condivide la sessione e continua a verificare i permessi sul server per elenco e download.

Su Cloudflare il percorso della dashboard è `/athledo/dashboard?associazione=CODICE`; su GitHub Pages è la pagina principale del progetto con lo stesso parametro. Usare il codice dell'associazione nel link dedicato; senza il parametro la dashboard non consente l'accesso. A parte l'archivio certificati, il portale famiglie, i pagamenti, il piano settimanale e l'elenco strutture, le sezioni sono demo: non inserire dati personali reali. I pulmini sono in sola visualizzazione. Gli utenti della precedente dashboard devono essere associati a un'associazione nella tabella degli amministratori per continuare ad accedere.

La tesoreria usa le quote salvate su Supabase: segnare una quota come pagata registra il pagamento manuale e aggiorna l'elenco. Il pulsante CSV esporta le quote salvate come pagate (manuali e Stripe) e le sessioni pagate tramite link nell'account Stripe Standard associato, inclusi eventuali link non creati da Athledo.

Il CSV riporta gli importi lordi nella più piccola unità della valuta e, per l'euro, anche come importo decimale; non riconcilia rimborsi o commissioni e usa la data di creazione del checkout Stripe, non la data effettiva del pagamento. Verificare i movimenti nella dashboard Stripe. I link generali non identificano automaticamente l'atleta. L'esportazione richiede entrambi i sistemi configurati e si interrompe se uno non è disponibile, senza scaricare un elenco parziale.

### Piano settimanale e messaggio WhatsApp

Eseguire [piano-settimanale.sql](piano-settimanale.sql) e [strutture.sql](strutture.sql) nel SQL Editor dopo [associazioni.sql](associazioni.sql). Nella scheda Campi e palestre, gli amministratori autorizzati possono aggiungere, modificare ed eliminare allenamenti ricorrenti per giorno, orario, squadra e struttura; il piano viene condiviso solo con gli amministratori della stessa associazione. L'orario di fine deve essere successivo all'inizio nello stesso giorno; non è previsto il controllo delle sovrapposizioni. Anche le strutture, distinte tra estive e invernali, sono condivise solo con gli amministratori della stessa associazione. La lista è indipendente dal piano settimanale e dal selettore WhatsApp: rinominare o eliminare una struttura non aggiorna il piano esistente.

Per WhatsApp, compilare squadra, struttura e orario e generare l'anteprima. Il testo può essere modificato prima di aprire WhatsApp; l'invio va confermato lì. Il messaggio non viene salvato nel piano.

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

### Copia dei certificati su Google Drive

I PDF sono salvati nel database Supabase (`archivio_associazioni.certificati`, colonna `pdf`). Ogni associazione può collegare il proprio account Google dall'archivio ("Mit Google Drive verbinden"); i certificati si copiano poi, singolarmente o tutti insieme, in una cartella creata da Athledo. L'originale resta in Supabase.

1. Eseguire di nuovo [associazioni.sql](associazioni.sql) (aggiunge `drive_file_id` e `su_drive`) e poi [google-drive.sql](google-drive.sql).
2. In Google Cloud creare un client OAuth "Applicazione web" con lo scope `drive.file` e, come URI di reindirizzamento autorizzato, l'indirizzo della funzione `https://<progetto>.supabase.co/functions/v1/google-drive`.
3. Configurare i segreti Supabase `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI` (lo stesso URI), `DRIVE_STATE_SECRET` (stringa casuale lunga) e `ALLOWED_ORIGINS` con l'origine della dashboard.
4. Pubblicare la funzione senza verifica JWT, perché il ritorno di Google non porta un token Supabase (le azioni POST verificano comunque utente e ruolo):

   ```
   supabase functions deploy google-drive --no-verify-jwt
   ```

Il refresh token resta solo nel database e non è leggibile dal frontend. Con lo scope `drive.file` Athledo vede soltanto i file che ha creato.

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

### Link di pagamento generali (solo sandbox)

La scheda "Zahlungslinks" di [index-plus.html](index-plus.html) permette a un amministratore autorizzato di creare e copiare un link Stripe con importo fisso da 1 a 10.000 euro. Il link è **riutilizzabile**: chiunque lo riceve può pagare più volte. Non identifica un atleta e non aggiorna automaticamente le quote; verificare i pagamenti nel conto Stripe dell'associazione. Non inserire dati personali nella descrizione.

La funzione crea prodotto, prezzo e link direttamente sull'account Standard collegato, senza commissione della piattaforma. Accetta solo una chiave Stripe di test e pagamenti con carta. Il collegamento Stripe va gestito dalla piattaforma; la mappatura è separata dai precedenti account Express e non li modifica.

Configurazione per la prova:

1. Verificare in Stripe sandbox che il conto dell'associazione sia **Standard** e collegato alla piattaforma. Copiare l'ID del conto (`acct_...`) dalla dashboard Stripe, senza condividere chiavi o link di onboarding. In sandbox Stripe può consentire pagamenti di prova anche se il conto non risulta abilitato: verificare con un pagamento di prova. Questo non conferma l'abilitazione del conto live.
2. Nel SQL Editor Supabase eseguire [stripe-link-account.sql](stripe-link-account.sql) dopo [associazioni.sql](associazioni.sql). Solo l'amministratore del progetto Supabase deve associare il conto verificato all'associazione:

   ```sql
   insert into archivio_associazioni.stripe_link_accounts (associazione_id, stripe_account_id)
   select id, 'acct_INSERIRE_ID_REALE'
   from archivio_associazioni.associazioni
   where codice = 'spg-obervinschgau'
   on conflict do nothing;

   -- Verificare codice e ID inseriti: un codice inesistente o un conflitto non inserisce nulla.
   select a.codice, s.stripe_account_id
   from archivio_associazioni.associazioni a
   join archivio_associazioni.stripe_link_accounts s on s.associazione_id = a.id
   where a.codice = 'spg-obervinschgau';
   ```

   Non sovrascrivere una mappatura esistente senza prima riconciliare il relativo conto e i link creati.
3. Configurare il segreto Supabase `STRIPE_SECRET_KEY` con una chiave sandbox della piattaforma; non inserirla nel repository, nel frontend o in chat. Configurare `ALLOWED_ORIGINS` con le origini HTTPS ammesse, separate da virgola, inclusa quella usata per la prova.
4. Collegare la CLI Supabase al progetto e distribuire la funzione:

   ```
   supabase functions deploy crea-link-generale
   supabase functions deploy esporta-pagamenti
   ```

5. Per l'esportazione, eseguire anche [pagamenti.sql](pagamenti.sql) aggiornato dopo [portale-famiglie.sql](portale-famiglie.sql). La funzione di esportazione usa la stessa chiave sandbox e lo stesso account Standard dei link; la configurazione live non è supportata.
6. Pubblicare anche le modifiche della pagina e degli script. Accedere a `index-plus.html?associazione=CODICE` con un amministratore autorizzato, creare il link e pagare nella sandbox con la carta di prova `4242 4242 4242 4242`, una data futura e un CVC qualsiasi. Verificare la transazione nel conto collegato e nel CSV, insieme a una quota di prova segnata come pagata. Questa prova completa richiede un progetto Supabase e Stripe sandbox configurati.

### Checkout precedente

L'integrazione precedente usa Express e destination charges, non Standard/direct charges: **non usarla per nuovi pagamenti**. La versione locale di `create-checkout` risponde con un errore 503; il blocco diventa effettivo solo dopo il deploy della funzione. Il deploy non chiude le sessioni già create: riconciliarle e gestirle in Stripe prima di riattivare pagamenti per le stesse quote. Conservare il webhook legacy per gli eventi ancora in transito. I link generali descritti sopra non utilizzano questo webhook e non segnano quote come pagate.

### App installabile sul telefono

Le pagine [famiglie.html](famiglie.html) e [index.html](index.html) caricano [pwa.js](pwa.js). Lo script crea il manifest dal link aperto (il codice dell'associazione resta nell'indirizzo di avvio), registra [sw.js](sw.js) e mostra in basso a destra il pulsante "App installieren". Su Android/Chrome apre la finestra di installazione; su iOS mostra le istruzioni "Condividi" > "Aggiungi alla schermata Home". L'installazione richiede HTTPS (ad esempio l'indirizzo inoltrato dello Codespace). Il service worker memorizza solo file statici dello stesso dominio (icone e `theme.css`) e mai le risposte di Supabase. Le icone `icon-192.png` e `icon-512.png` sono segnaposto e si possono sostituire con il logo. Su Cloudflare i file sono esposti da [_redirects](_redirects) sotto `/athledo/`.

### Struttura del progetto

- Pagine: [index.html](index.html) (dashboard), [index-plus.html](index-plus.html) (anteprima Plus), [index-v2.html](index-v2.html) (versione precedente), [certificato-mals.html](certificato-mals.html), [archivio-certificati.html](archivio-certificati.html), [famiglie.html](famiglie.html).
- Script e stile: [gestione.js](gestione.js), [pagamenti.js](pagamenti.js), [stripe-links.js](stripe-links.js), [piano-settimanale.js](piano-settimanale.js), [whatsapp-preview.js](whatsapp-preview.js), [athledo-plus.js](athledo-plus.js), [pwa.js](pwa.js), [sw.js](sw.js), [theme.css](theme.css).
- Database Supabase: [associazioni.sql](associazioni.sql), [portale-famiglie.sql](portale-famiglie.sql), [pagamenti.sql](pagamenti.sql), [stripe-link-account.sql](stripe-link-account.sql), [piano-settimanale.sql](piano-settimanale.sql), [certificati.sql](certificati.sql) (vecchio archivio, non usato).
- Funzioni Supabase Edge per Stripe: [supabase/functions](supabase/functions) (`crea-link-generale`, `esporta-pagamenti` e le funzioni legacy `connect-onboarding`, `create-checkout`, `stripe-webhook`).
- Pubblicazione: [_redirects](_redirects) per Cloudflare, GitHub Pages per il sito pubblicato. Le versioni correnti delle pagine statiche e delle funzioni Supabase sono pubblicate; verificare i percorsi Cloudflare nel browser dopo l'eventuale challenge di sicurezza.

## Stato del progetto

### Completato

- Invio dei certificati medici da parte dei genitori ([certificato-mals.html](certificato-mals.html)), archivio riservato con download ([archivio-certificati.html](archivio-certificati.html)) e funzioni Supabase con verifica dei permessi ([associazioni.sql](associazioni.sql)).
- Dashboard unificata con accesso per associazione e archivio incorporato ([index.html](index.html)); le altre sezioni sono demo.
- Layout Plus ([athledo-plus.js](athledo-plus.js), [index-plus.html](index-plus.html)): Home, Appuntamenti con presenze, Bacheca e footer, con dati solo in memoria.
- Portale famiglie collegato a Supabase: accesso e registrazione, richiesta figlio, elenco figli, comunicazioni, appuntamenti e partite ([famiglie.html](famiglie.html), [portale-famiglie.sql](portale-famiglie.sql)).
- Gestione del portale famiglie nella dashboard (scheda "Familienportal"): squadre, atleti, approvazione richieste, comunicazioni, appuntamenti e partite con convocati ([gestione.js](gestione.js)).
- Link Stripe sandbox riutilizzabili con importo fisso nella dashboard Plus; funzioni e schema Supabase sono distribuiti. Completare il test end-to-end con Stripe sandbox prima dell'uso.
- Percorsi Cloudflare in [_redirects](_redirects) e test automatici in [tests](tests) (`node --test tests/*.test.js`).
- App installabile sul telefono: [pwa.js](pwa.js) crea il manifest dal link aperto (compreso il codice associazione), registra il service worker [sw.js](sw.js) e mostra il pulsante "App installieren" (su iOS con istruzioni per "Aggiungi alla schermata Home"). Icone in `icon-192.png` e `icon-512.png`; serve HTTPS. Il service worker non salva mai le risposte di Supabase.

### Da implementare

- Verificare i percorsi su GitHub Pages e Cloudflare nel browser e provare l'installazione dell'app da un telefono reale.
- Provare i pagamenti con l'account Stripe di prova (vedi "Quote e pagamenti con Stripe") e completare un pagamento end-to-end.
- Pagamenti: ricevute per i genitori, rimborsi dalla dashboard e quote per singolo atleta (oggi si creano per squadra).
- Collegare le sezioni demo della dashboard (atleti e pulmini) a dati reali su Supabase; oggi i dati non vengono salvati.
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

## Sezioni e allenatori

1. Nel SQL Editor eseguire [sezioni-allenatori.sql](sezioni-allenatori.sql) dopo [associazioni.sql](associazioni.sql) e [portale-famiglie.sql](portale-famiglie.sql).
2. Pagina: `allenatori.html?associazione=CODICE`, anche come scheda della dashboard.
3. Ruoli: l'amministratore dell'associazione gestisce tutto; il responsabile di sezione solo le squadre della sua sezione; l'allenatore solo le squadre assegnate (allenamenti, presenze, risultati, convocati). Responsabili e allenatori si registrano prima su quella pagina e confermano l'e-mail, poi vengono collegati tramite e-mail.
4. I nomi delle squadre sono unici per associazione (per esempio "U10 Calcio", "U10 Tennis").

Test SQL (su un database di prova con lo schema `auth` simulato): `psql -f tests/sezioni-allenatori.test.sql`.

## Scheda del figlio

Eseguire [scheda-figlio.sql](scheda-figlio.sql) nel SQL Editor. Il genitore approvato aggiorna i dati del figlio nella scheda "Meine Kinder"; l'amministratore li legge in `allenatori.html`, scheda Organizzazione. Il caricamento del certificato con login segue lo stesso interruttore dell'invio pubblico (`invio_attivo`, vedi sopra) e il PDF compare nell'archivio certificati.


## Classifiche

`classifiche.sql` aggiunge la classifica per squadra. I dati sono una fotografia importata a mano e non si aggiornano da soli.

## Dati delle associazioni

`testi-associazione.sql` permette agli amministratori di inserire dati e testi propri (`verein-bearbeiten.html?associazione=…`); la pagina pubblica è `verein.html?associazione=…`.

## Gestione atleti

Eseguire nel SQL Editor di Supabase, in ordine: `portale-famiglie.sql`, `pagamenti.sql`, `sezioni-allenatori.sql`, `scheda-figlio.sql`, `gestione-atleti.sql`.

- Scheda "Atleti" (solo amministratori): taglie, ordine ricevuto/pagato, squadra principale e squadre aggiuntive, correzione di inserimenti errati. Un atleta con pagamenti non si elimina.
- A ogni quota si può associare un link `https://buy.stripe.com/…`: i genitori interessati vedono "Jetzt bezahlen". L'incasso si controlla su Stripe e la quota si segna pagata a mano.
- Una quota può indicare la "squadra dopo il pagamento": quando la quota risulta pagata, l'atleta passa automaticamente in quella squadra.
