# Athledo
Application for Sports clubs

## Certificati medici delle associazioni

Le pagine sono in tedesco:

- [Invio per i genitori](certificato-mals.html): nome atleta, genitore, email, scadenza e PDF fino a 5 MiB.
- [Archivio riservato](archivio-certificati.html): accesso Supabase, elenco delle scadenze e download. Le scadenze nei prossimi 30 giorni sono evidenziate; la data inserita deve essere verificata dall'associazione.

Il PDF e i dati sono salvati insieme nel database Supabase. Le funzioni di elenco e download verificano l'appartenenza dell'utente all'associazione richiesta. La pagina non consente ai genitori di consultare quanto inviato. L'invio pubblico è disabilitato inizialmente.

### Dashboard unificata

L'amministratore seleziona la propria associazione nella [dashboard](index.html) e accede con l'account Supabase autorizzato per quell'associazione. La dashboard verifica il permesso tramite la funzione dell'archivio prima di mostrare l'interfaccia; l'archivio incorporato condivide la sessione e continua a verificare i permessi sul server per elenco e download. Un account autorizzato per più associazioni può scegliere quella desiderata al successivo accesso.

Su Cloudflare il percorso della dashboard è `/athledo/dashboard`; su GitHub Pages è la pagina principale del progetto. Le altre sezioni sono demo con dati di esempio: non inserire dati personali reali. I moduli campi e pulmini sono in sola visualizzazione e non chiamano le vecchie API locali. Gli utenti della precedente dashboard devono essere associati a un'associazione nella tabella degli amministratori per continuare ad accedere.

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

   - Invio: `certificato-mals.html?associazione=spg-obervinschgau`
   - Archivio: `archivio-certificati.html?associazione=spg-obervinschgau`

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
