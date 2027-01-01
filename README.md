# Athledo

Software per associazioni sportive con portale per i genitori, di seron srl (Malles Venosta).

Stato al 23.12.2026: **fase di prova**. Usare solo dati fittizi (vedi "Prima dell'uso con dati reali").

## Cosa fa

| Per chi | Pagina | Funzioni | Lingue |
|---|---|---|---|
| Associazione | [index.html](index.html) | Atleti, certificati, portale famiglie, quote, piano settimanale, strutture, calendario campi e pulmini, permessi per sezione, messaggi WhatsApp | DE, IT |
| Allenatori e sezioni | [allenatori.html](allenatori.html) | Sezioni, squadre, allenamenti e presenze, partite, convocati, risultati, statistiche, notizie | DE, IT |
| Genitori | [famiglie.html](famiglie.html) | Notizie, appuntamenti, partite, quote, dati e certificato del figlio | DE |

Indirizzo: `https://athledo.seron-app.com/` seguito da pagina e `?associazione=CODICE`.

## Cosa abbiamo fatto

- **Portale genitori:** layout allineato all'area associazioni; richiesta del figlio con approvazione; le notizie di una squadra compaiono ai genitori di quella squadra.
- **Sezioni e allenatori:** sezioni diverse (calcio, tennis ecc.), ruoli amministratore, responsabile di sezione e allenatore, lavoro in contemporanea.
- **Atleti:** modifica dei dati, taglie maglia e pantaloni, ordine ricevuto/pagato, più squadre per atleta, cancellazione di inserimenti errati, menu a tendina per la squadra.
- **Quote:** link di pagamento Stripe per quota; passaggio automatico alla squadra successiva quando la quota risulta pagata.
- **Partite:** scelta da menu a tendina, piccolo campo da calcio, vincitore evidenziato, classifiche importate. Squadre, partite e classifiche di SPG Obervinschgau preparate come script SQL (fonti VSS, lega, Clava Sports), non incluse nel repository.
- **Bacheca:** si possono riprendere notizie ed eventi di "Trainer & Sektionen" e condividerli su WhatsApp.
- **Aspetto:** colori viola, icone nel menu, logo testuale "athledo", icone dell'app "do".
- **Testi legali:** bozze di impressum, privacy, AGB, contratto di trattamento (AVV) e contatti.
- **Dati delle associazioni:** ogni associazione inserisce i propri dati e testi ([verein.html](verein.html), [verein-bearbeiten.html](verein-bearbeiten.html)).
- **Pulizia:** tolte le schede dimostrative (appuntamenti locali, vecchia scheda pulmini non funzionante, pagamenti doppi), i dati inventati e i testi fissi "SPG"; i contatori dei certificati sono calcolati dagli atleti.
- **Calendario:** vista settimanale e mensile per campi e pulmini, pulmini salvati nel database.
- **Permessi per sezione:** ogni responsabile di sezione vede solo il proprio comparto.
- **Accesso demo:** [demo-zugang.sql](demo-zugang.sql).
- **Materiale di presentazione:** PDF delle funzioni in tedesco (fuori dal repository) e presentazione DE/IT nel repository `seronmp/www.seron-app.com`.

## Calendario campi e pulmini

- **Dove:** dashboard, schede delle strutture sportive e dei pulmini.
- **Viste:** settimana e mese, con filtro per singolo campo o pulmino.
- **Inserimento:** clic su un'ora o un giorno (oppure "+ Eintragen"): risorsa, titolo, data, orario, note; per i pulmini anche l'autista. Clic su un inserimento per modificarlo o eliminarlo.
- **Pulmini:** si aggiungono con "+ Kleinbus" (nome, targa, posti).
- **Piano settimanale:** compare nel calendario campi con bordo tratteggiato, se il nome del campo coincide con quello della struttura. Prenotando sopra un allenamento viene chiesta conferma.
- **Sovrapposizioni:** due prenotazioni sullo stesso campo o pulmino vengono rifiutate.
- Visibile agli amministratori e ai responsabili di sezione, non ad allenatori e genitori.

## Permessi per sezione

| | Responsabile di sezione | Amministratore principale |
|---|---|---|
| Atleti, squadre, allenatori | solo la sua sezione | tutti |
| Campi, piano settimanale, pulmini, calendario | la sua sezione e quelli comuni | tutti |
| Quote, tesoreria, archivio certificati, richieste dei genitori, testi | no | sì |

- Campi e pulmini **senza sezione sono comuni**: tutti li vedono e li prenotano, solo l'amministratore principale li modifica.
- Delle prenotazioni altrui su risorse comuni si vedono orario e titolo, non note e autista.
- Un atleta iscritto in due sezioni compare a entrambi i responsabili; solo l'amministratore principale può eliminarlo o scollegare i genitori.
- Il controllo avviene nel database, non solo nella pagina.

## Società con più sezioni (esempio ASV Mals)

SPG Obervinschgau (`spg-obervinschgau`) è una comunità di gioco per il calcio; ASV Mals (`asv-mals`) è una società con più sezioni. Restano due associazioni separate: non inserire gli stessi giocatori in entrambe.

1. Eseguire gli script nell'ordine indicato sotto, fino a `sektionen-rechte.sql`.
2. In Supabase, Authentication > Users, creare un account confermato per l'amministratore principale e per ogni responsabile.
3. Nel SQL Editor, sostituendo l'e-mail (togliere `'Fußball',` se il calcio resta nella SPG):

   ```sql
   insert into archivio_associazioni.amministratori (associazione_id, user_id)
   select a.id, u.id
   from archivio_associazioni.associazioni a, auth.users u
   where a.codice = 'asv-mals' and lower(u.email) = lower('LA-TUA-EMAIL')
   on conflict do nothing;

   insert into archivio_associazioni.sezioni (associazione_id, nome)
   select a.id, s
   from archivio_associazioni.associazioni a,
        unnest(array['Fußball','Tennis','Badminton','Yosekan Budo']) s
   where a.codice = 'asv-mals'
   on conflict do nothing;
   ```

4. Aprire `https://athledo.seron-app.com/?associazione=asv-mals` con l'account principale, scheda "Trainer & Sektionen": con "Neue Mannschaft" creare le squadre nelle sezioni, sotto "Sektionsleiter" assegnare i responsabili tramite e-mail.
5. Assegnare la sezione a campi, pulmini e allenamenti del piano (le voci senza sezione restano comuni; i vecchi allenamenti non compaiono nell'elenco del responsabile finché non sono assegnati).
6. Il responsabile entra dallo stesso indirizzo con il proprio account e vede in alto il nome della sezione. Per provare, usare una finestra privata e un'e-mail diversa da quella dell'amministratore principale.

Fino all'autorizzazione scritta dell'associazione usare solo nomi inventati.

## Database: ordine degli script

Nel SQL Editor di Supabase, in quest'ordine:

1. `associazioni.sql`
2. `portale-famiglie.sql`
3. `sezioni-allenatori.sql`
4. `pagamenti.sql`
5. `scheda-figlio.sql`
6. `gestione-atleti.sql`
7. `piano-settimanale.sql`
8. `strutture.sql`
9. `classifiche.sql`
10. `testi-associazione.sql`
11. `calendario.sql` (calendario campi e pulmini)
12. `sektionen-rechte.sql` (permessi per sezione)
13. `piano-periodo.sql` (data iniziale e finale degli allenamenti ricorrenti)
14. `mitglieder-import.sql` (importazione CSV dei soci e scheda del socio; rieseguirlo dopo ogni nuova esecuzione di `sektionen-rechte.sql` o `gestione-atleti.sql`)

Facoltativi: `google-drive.sql`, `stripe-link-account.sql`.

## Accesso demo

1. In Supabase, Authentication > Users > Add user, creare con "Auto Confirm User": `demo-verein@seron-app.com`, `demo-trainer@seron-app.com`, `demo-eltern@seron-app.com`. Le password non vanno nel repository.
2. Eseguire [demo-zugang.sql](demo-zugang.sql). Per usare altre e-mail, modificarle all'inizio dello script.
3. Aprire `index.html`, `allenatori.html` o `famiglie.html` con `?associazione=demo`.

Rieseguire lo script riporta la demo allo stato iniziale (tocca solo l'associazione `demo`). Dopo una prova cambiare le password. Se compare "Bitte zuerst alle drei Konten … anlegen", almeno una delle tre e-mail manca in Authentication > Users.

## Superadmin

In [superadmin.sql](superadmin.sql) indicare e-mail e codici delle associazioni, poi eseguirlo. L'account vede in basso a sinistra il selettore Verein / Trainer / Eltern. L'area genitori ha un accesso separato: la prima volta bisogna accedere anche lì, con le stesse credenziali.

### Moduli per associazione e cambio associazione

Eseguire [moduli.sql](moduli.sql) dopo superadmin.sql. Il pulsante **Module** (solo superadmin) attiva o disattiva per ogni associazione: Beiträge, Familienportal, Kommunikation, Sport, Plätze & Hallen, Kleinbusse, Ärztliche Atteste. Preset: Nur Beiträge, Club, Komplett. Soci e squadre restano sempre attivi. I moduli spenti vengono nascosti, i dati restano salvati (non è un blocco lato database).

Chi ha un ruolo in più associazioni vede in basso a sinistra un menu per passare dall'una all'altra.

## Cosa resta da fare

- Provare la demo e tutte le pagine sul progetto Supabase reale.
- Completare i testi legali (dati societari, prezzi, durata, conservazione, regione dei dati) e farli verificare.
- Sicurezza: MFA per gli amministratori, cancellazione automatica dei certificati scaduti, backup, script e font ospitati in proprio, verifica indipendente.
- Decidere un solo punto per pubblicare le notizie ("Familienportal" oppure "Trainer & Sektionen").
- La bacheca è salvata solo nel browser.
- Calendario anche per allenatori e genitori (oggi solo amministratori e responsabili).
- Quote separate per sezione (oggi solo l'amministratore principale).
- Richieste dei genitori gestite anche dai responsabili di sezione.
- Pagamenti: conferma automatica, ricevute, rimborsi.
- Registrazione autonoma di nuove associazioni.
- Notifiche ai genitori, risposta presente/assente, portale genitori anche in italiano.

## Test

**Importazione soci:** nella scheda Mitglieder l'amministratore carica un CSV con intestazione `Name;Mannschaft;E-Mail` (e-mail facoltativa). I nomi già presenti nella squadra non vengono duplicati. L'e-mail è solo un dato di contatto: non collega il genitore, che va sempre approvato.

`node --test tests/*.test.js`. I file `tests/*.test.sql` richiedono un database PostgreSQL di prova con lo schema `auth` simulato.

## Certificati medici delle associazioni

Le pagine sono in tedesco:

- [Invio per i genitori](certificato-mals.html): nome atleta, genitore, email, scadenza e PDF fino a 5 MiB.
- [Archivio riservato](archivio-certificati.html): accesso Supabase, elenco delle scadenze e download. Le scadenze nei prossimi 30 giorni sono evidenziate; la data inserita deve essere verificata dall'associazione.

Il PDF e i dati sono salvati insieme nel database Supabase. Le funzioni di elenco e download verificano l'appartenenza dell'utente all'associazione richiesta. La pagina non consente ai genitori di consultare quanto inviato. L'invio pubblico è disabilitato inizialmente.
Il genitore deve inserire la data di scadenza riportata sul certificato; l'archivio segnala i certificati scaduti e quelli in scadenza entro 30 giorni. L'associazione deve verificare la data inserita.

### Dashboard unificata

L'amministratore accede alla [dashboard](index.html) tramite il link dedicato alla propria associazione e usa l'account Supabase autorizzato per quella associazione. La schermata di login non mostra un elenco di associazioni; il link stabilisce il contesto e la dashboard verifica comunque il permesso prima di mostrare l'interfaccia. L'archivio incorporato condivide la sessione e continua a verificare i permessi sul server per elenco e download.

La dashboard è la pagina principale, `https://athledo.seron-app.com/?associazione=CODICE`; la stessa versione resta disponibile anche su GitHub Pages. Senza il parametro la dashboard non consente l'accesso.

Nella scheda "Beiträge" segnare una quota come pagata registra il pagamento manuale. Il CSV esporta le quote pagate e, se configurate, le sessioni Stripe pagate tramite link. Riporta importi lordi, non riconcilia rimborsi o commissioni e usa la data di creazione del checkout; verificare i movimenti in Stripe.

### Piano settimanale e messaggio WhatsApp

Eseguire [piano-settimanale.sql](piano-settimanale.sql) e [strutture.sql](strutture.sql) nel SQL Editor dopo [associazioni.sql](associazioni.sql). Nella scheda Campi e palestre, gli amministratori autorizzati possono aggiungere, modificare ed eliminare allenamenti ricorrenti per giorno, orario, squadra e struttura; il piano è visibile agli amministratori dell'associazione e, per la propria sezione, ai responsabili. Ogni allenamento può avere una data iniziale e una finale (facoltative, comprese): nel calendario compare solo in quel periodo. L'orario di fine deve essere successivo all'inizio nello stesso giorno; non è previsto il controllo delle sovrapposizioni. Le strutture, distinte tra estive e invernali, seguono le regole dei permessi per sezione. La lista è indipendente dal piano settimanale e dal selettore WhatsApp: rinominare o eliminare una struttura non aggiorna il piano esistente.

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

   - Invio: `https://athledo.seron-app.com/certificato-mals.html?associazione=spg-obervinschgau`
   - Archivio: `https://athledo.seron-app.com/archivio-certificati.html?associazione=spg-obervinschgau`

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

Il [portale per i genitori](famiglie.html) è in tedesco e usa il link con il codice dell'associazione: `https://athledo.seron-app.com/famiglie.html?associazione=spg-obervinschgau`. I genitori creano un account (o accedono), inviano la richiesta per il proprio figlio e, dopo l'approvazione dell'associazione, vedono comunicazioni, appuntamenti e partite della squadra del figlio, con i convocati.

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

- Pagine: `index.html` (dashboard), `allenatori.html`, `famiglie.html`, `certificato-mals.html`, `archivio-certificati.html`, `verein.html`, `verein-bearbeiten.html`, pagine legali; `index-plus.html` e `index-v2.html` sono versioni precedenti.
- Script: file `.js` nella radice; stile in `theme.css` e `legal.css`.
- Database: file `.sql` nella radice; `certificati.sql` è il vecchio archivio, non usato.
- Funzioni Supabase Edge: [supabase/functions](supabase/functions).
- Pubblicazione: GitHub Pages e Cloudflare ([_redirects](_redirects)).

## Sezioni e allenatori

1. Nel SQL Editor eseguire [sezioni-allenatori.sql](sezioni-allenatori.sql) dopo [associazioni.sql](associazioni.sql) e [portale-famiglie.sql](portale-famiglie.sql).
2. Pagina: `allenatori.html?associazione=CODICE`, anche come scheda della dashboard.
3. Ruoli: l'amministratore dell'associazione gestisce tutto; il responsabile di sezione solo le squadre della sua sezione (anche nella dashboard, vedi "Permessi per sezione"); l'allenatore solo le squadre assegnate (allenamenti, presenze, risultati, convocati). Responsabili e allenatori si registrano prima su quella pagina e confermano l'e-mail, poi vengono collegati tramite e-mail.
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

- Scheda "Atleti" (amministratori; responsabili di sezione solo per i propri atleti): taglie, ordine ricevuto/pagato, squadra principale e squadre aggiuntive, correzione di inserimenti errati. Un atleta con pagamenti non si elimina.
- A ogni quota si può associare un link `https://buy.stripe.com/…`: i genitori interessati vedono "Jetzt bezahlen". L'incasso si controlla su Stripe e la quota si segna pagata a mano.
- Una quota può indicare la "squadra dopo il pagamento": quando la quota risulta pagata, l'atleta passa automaticamente in quella squadra.

## Kassabuch (libro cassa)

Eseguire [cassa.sql](cassa.sql) dopo pagamenti.sql, sektionen-rechte.sql e moduli.sql. La scheda **Kassabuch** è visibile solo agli amministratori principali ed è un modulo attivabile (`cassa`). Si inseriscono saldo iniziale di banca e contanti; le quote segnate come pagate entrano da sole (conto banca, modificabile), le altre entrate, le uscite e i giroconti si registrano a mano. Le registrazioni non si cancellano, si annullano. Riepilogo per categoria e sezione, esportazione CSV. Non è una contabilità fiscale: il formato del rendiconto va concordato con il commercialista.

## Sponsor

Eseguire [sponsor.sql](sponsor.sql) dopo cassa.sql. La scheda **Sponsoren** è solo per gli amministratori principali ed è un modulo attivabile (`sponsor`). Per ogni sponsor: nome, logo (ridotto nel browser e salvato nel database), sito facoltativo e periodo. I loghi attivi compaiono in fondo al portale famiglie (non nella scheda dei figli) e nella bacheca. Nessun tracciamento. L'incasso si registra nel libro cassa.
