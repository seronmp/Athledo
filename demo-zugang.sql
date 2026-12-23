-- Athledo: Demo-Verein mit erfundenen Daten.
-- Vorher in Supabase unter Authentication > Users > Add user drei Konten anlegen
-- (mit "Auto Confirm User"): Verein, Trainer, Eltern. Die E-Mails unten anpassen.
-- Erneutes Ausführen setzt den Demo-Verein auf den Ausgangszustand zurück.
-- Betroffen ist nur der Verein mit dem Code 'demo'.
do $$
declare
  email_verein  text := 'demo-verein@seron-app.com';
  email_trainer text := 'demo-trainer@seron-app.com';
  email_eltern  text := 'demo-eltern@seron-app.com';
  u_verein uuid; u_trainer uuid; u_eltern uuid;
  v bigint; s_fussball bigint; s_tennis bigint;
  u10 bigint; u11 bigint; jug bigint;
  t bigint; l bigint; q bigint; m bigint;
  k1 bigint; k2 bigint;
  i int; n text; team bigint;
  pdf bytea := convert_to(E'%PDF-1.4\n% Demo-Attest ohne Inhalt\n%%EOF\n', 'UTF8');
begin
  select id into u_verein  from auth.users where lower(email) = lower(email_verein);
  select id into u_trainer from auth.users where lower(email) = lower(email_trainer);
  select id into u_eltern  from auth.users where lower(email) = lower(email_eltern);
  if u_verein is null or u_trainer is null or u_eltern is null then
    raise exception 'Bitte zuerst alle drei Konten unter Authentication > Users anlegen.';
  end if;

  insert into archivio_associazioni.associazioni (codice, nome)
  values ('demo', 'ASV Demo') on conflict (codice) do update set nome = excluded.nome, invio_attivo = false;
  select id into v from archivio_associazioni.associazioni where codice = 'demo';

  -- Alte Demo-Daten entfernen (nur dieser Verein)
  delete from archivio_associazioni.certificati where associazione_id = v;
  delete from archivio_associazioni.quote where associazione_id = v;
  delete from archivio_associazioni.allenamenti where associazione_id = v;
  delete from archivio_associazioni.contenuti_squadra where associazione_id = v;
  delete from archivio_associazioni.richieste_genitori where associazione_id = v;
  delete from archivio_associazioni.atleti_portale where associazione_id = v;
  delete from archivio_associazioni.allenatori where associazione_id = v;
  delete from archivio_associazioni.squadre where associazione_id = v;
  delete from archivio_associazioni.sezioni where associazione_id = v;
  delete from archivio_associazioni.campi_atleti where associazione_id = v;
  delete from archivio_associazioni.strutture where associazione_id = v;
  delete from archivio_associazioni.piano_settimanale where associazione_id = v;
  delete from archivio_associazioni.amministratori where associazione_id = v;

  insert into archivio_associazioni.amministratori (associazione_id, user_id) values (v, u_verein);

  insert into archivio_associazioni.sezioni (associazione_id, nome) values (v, 'Fußball') returning id into s_fussball;
  insert into archivio_associazioni.sezioni (associazione_id, nome) values (v, 'Tennis') returning id into s_tennis;
  insert into archivio_associazioni.squadre (associazione_id, sezione_id, nome) values (v, s_fussball, 'U10') returning id into u10;
  insert into archivio_associazioni.squadre (associazione_id, sezione_id, nome) values (v, s_fussball, 'U11') returning id into u11;
  insert into archivio_associazioni.squadre (associazione_id, sezione_id, nome) values (v, s_tennis, 'Tennis Jugend') returning id into jug;

  insert into archivio_associazioni.allenatori (associazione_id, user_id, nome) values (v, u_trainer, 'Trainer Demo') returning id into t;
  insert into archivio_associazioni.allenatori_squadre values (v, t, u10), (v, t, u11);

  i := 0;
  foreach n in array array['Lena Muster','Paul Muster','Anna Beispiel','Jonas Probe','Mia Test','Felix Vorlage',
      'Emma Modell','David Entwurf','Sara Skizze','Noah Fiktiv','Lea Erfunden','Tim Platzhalter'] loop
    i := i + 1;
    team := case when i = 2 then u11 when i <= 7 then u10 when i <= 10 then u11 else jug end;
    insert into archivio_associazioni.atleti_portale (associazione_id, squadra_id, nome) values (v, team, n) returning id into m;
    if i = 1 then k1 := m; end if;
    if i = 2 then k2 := m; end if;
    insert into archivio_associazioni.dati_atleti (atleta_id, associazione_id, taglia, taglia_pantaloni, ordine_consegnato, ordine_pagato)
    values (m, v, (array['128','140','152'])[1 + i % 3], (array['128','140','152'])[1 + i % 3], i % 2 = 0, i % 3 = 0);
    -- Atteste: einige gültig, einige bald fällig, einige abgelaufen
    insert into archivio_associazioni.certificati (associazione_id, atleta, genitore, email, scadenza, pdf, atleta_id)
    values (v, n, 'Demo Elternteil', email_eltern,
      current_date + case when i % 5 = 0 then -20 when i % 4 = 0 then 14 else 200 end, pdf, m);
  end loop;

  insert into archivio_associazioni.genitori_atleti (associazione_id, user_id, atleta_id) values (v, u_eltern, k1), (v, u_eltern, k2);
  insert into archivio_associazioni.richieste_genitori (associazione_id, user_id, nome_figlio) values (v, u_eltern, 'Ida Neu');

  -- Trainings der letzten vier Wochen
  foreach team in array array[u10, u11] loop
    for i in 1..4 loop
      insert into archivio_associazioni.allenamenti (associazione_id, squadra_id, data, durata_minuti, note)
      values (v, team, current_date - i * 7, 90, 'Passspiel und Abschluss') returning id into l;
      insert into archivio_associazioni.presenze (associazione_id, allenamento_id, atleta_id, stato)
      select v, l, a.id, case when (a.id + i) % 6 = 0 then 'assente' when (a.id + i) % 7 = 0 then 'giustificato' else 'presente' end
      from archivio_associazioni.atleti_portale a where a.squadra_id = team;
    end loop;
  end loop;

  -- Neuigkeiten, Termine, Spiele
  insert into archivio_associazioni.contenuti_squadra (associazione_id, squadra_id, tipo, titolo, descrizione, inizio, luogo)
  select v, s, 'message', 'Willkommen im neuen Jahr', 'Das erste Training findet wieder wie gewohnt statt.', null::timestamptz, ''
  from unnest(array[u10, u11, jug]) s
  union all
  select v, s, 'event', 'Hallenturnier', 'Treffpunkt 30 Minuten vor Beginn.', (current_date + 12) + time '09:00', 'Sporthalle'
  from unnest(array[u10, u11]) s;

  foreach team in array array[u10, u11] loop
    insert into archivio_associazioni.contenuti_squadra (associazione_id, squadra_id, tipo, titolo, inizio, luogo, risultato)
    values (v, team, 'match', 'ASV Demo – SV Beispieldorf', (current_date - 10) + time '10:30', 'Sportplatz', '3:1') returning id into m;
    insert into archivio_associazioni.convocazioni (associazione_id, contenuto_id, atleta_id)
    select v, m, id from archivio_associazioni.atleti_portale where squadra_id = team;
    insert into archivio_associazioni.contenuti_squadra (associazione_id, squadra_id, tipo, titolo, inizio, luogo)
    values (v, team, 'match', 'FC Musterberg – ASV Demo', (current_date + 20) + time '15:00', 'Musterberg');
  end loop;

  update archivio_associazioni.squadre set classifica = jsonb_build_object(
    'stand', to_char(current_date, 'DD.MM.YYYY'), 'eigene', 'ASV Demo',
    'righe', '[["SV Beispieldorf",6,5,0,1,21,8,15],["ASV Demo",6,4,1,1,17,9,13],["FC Musterberg",6,2,1,3,10,12,7],["SC Probe",6,0,0,6,3,22,0]]'::jsonb)
  where id in (u10, u11);

  -- Beiträge (ohne Zahlungslink, damit niemand echtes Geld bezahlt)
  insert into archivio_associazioni.quote (associazione_id, titolo, importo_centesimi, scadenza, squadra_id)
  values (v, 'Mitgliedsbeitrag U10', 15000, current_date + 30, u10) returning id into q;
  insert into archivio_associazioni.quote_dovute (associazione_id, quota_id, atleta_id)
  select v, q, id from archivio_associazioni.atleti_portale where squadra_id = u10;
  update archivio_associazioni.quote_dovute set stato = 'paid', metodo = 'manual', pagato_il = now()
  where quota_id = q and atleta_id % 2 = 0;

  insert into archivio_associazioni.strutture (associazione_id, nome, tipo, note) values
    (v, 'Sportplatz', 'summer', 'Mai bis Oktober'), (v, 'Sporthalle', 'winter', 'November bis April');
  insert into archivio_associazioni.piano_settimanale (associazione_id, giorno, inizio, fine, squadra, struttura) values
    (v, 2, '17:00', '18:30', 'U10', 'Sporthalle'), (v, 4, '17:00', '18:30', 'U11', 'Sporthalle'),
    (v, 5, '18:00', '19:30', 'Tennis Jugend', 'Sporthalle');

  -- Superadmin-Konten nach dem Zurücksetzen wieder verknüpfen (falls superadmin.sql genutzt wird)
  if to_regclass('archivio_associazioni.superadmin') is not null then
    insert into archivio_associazioni.amministratori (associazione_id, user_id)
    select v, user_id from archivio_associazioni.superadmin on conflict do nothing;
    insert into archivio_associazioni.genitori_atleti (associazione_id, user_id, atleta_id)
    select v, sa.user_id, k from archivio_associazioni.superadmin sa, unnest(array[k1, k2]) k on conflict do nothing;
  end if;

  -- Kalender (falls calendario.sql ausgeführt wurde)
  if to_regclass('archivio_associazioni.prenotazioni') is not null then
    delete from archivio_associazioni.mezzi where associazione_id = v;
    insert into archivio_associazioni.mezzi (associazione_id, nome, targa, posti)
    values (v, 'Demo-Bus 1', 'BZ DEMO1', 9) returning id into m;
    insert into archivio_associazioni.prenotazioni (associazione_id, mezzo_id, data, inizio, fine, titolo, autista)
    values (v, m, current_date + 2, '08:30', '13:00', 'U10 Hallenturnier', 'Trainer Demo');
    insert into archivio_associazioni.prenotazioni (associazione_id, struttura_id, data, inizio, fine, titolo)
    select v, id, current_date + 3, '18:30', '20:00', 'Freundschaftsspiel U11'
    from archivio_associazioni.strutture where associazione_id = v and nome = 'Sporthalle';
  end if;
end $$;
