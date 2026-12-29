-- Athledo: Zeitraum (von/bis) für wiederkehrende Trainings.
-- Nach sektionen-rechte.sql ausführen. Bestehende Trainings ohne Datum gelten weiter unbegrenzt.
begin;
alter table archivio_associazioni.piano_settimanale add column if not exists data_inizio date;
alter table archivio_associazioni.piano_settimanale add column if not exists data_fine date;
alter table archivio_associazioni.piano_settimanale drop constraint if exists piano_settimanale_periodo;
alter table archivio_associazioni.piano_settimanale add constraint piano_settimanale_periodo check (data_fine >= data_inizio);

create or replace function public.piano_settimanale(
  p_codice text, p_azione text, p_dati jsonb default '{}'::jsonb
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_admin boolean;
  v_sez bigint[];
  v_sezione bigint;
  v_associazione bigint;
  v_id bigint;
  v_elenco jsonb;
begin
  select r.ass, r.admin, r.sezioni into v_associazione, v_admin, v_sez from archivio_associazioni.ambito(p_codice) r;

  if p_azione = 'elenco' then
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', p.id, 'giorno', p.giorno,
      'inizio', to_char(p.inizio, 'HH24:MI'), 'fine', to_char(p.fine, 'HH24:MI'),
      'squadra', p.squadra, 'struttura', p.struttura, 'sezione_id', p.sezione_id,
      'data_inizio', p.data_inizio, 'data_fine', p.data_fine
    ) order by p.giorno, p.inizio, p.id), '[]'::jsonb)
    into v_elenco from archivio_associazioni.piano_settimanale p
    where p.associazione_id = v_associazione and (v_admin or p.sezione_id = any(v_sez));
    return v_elenco;
  elsif p_azione = 'salva' then
    v_id := nullif(p_dati->>'id', '')::bigint;
    v_sezione := archivio_associazioni.sezione_scelta(v_associazione, v_admin, v_sez, p_dati->>'sezione_id');
    if not v_admin and exists (select 1 from archivio_associazioni.strutture s where s.associazione_id = v_associazione
        and lower(trim(s.nome)) = lower(trim(p_dati->>'struttura')) and s.sezione_id <> all(v_sez)) then
      raise exception 'Accesso non autorizzato' using errcode = '42501';
    end if;
    if v_id is null then
      insert into archivio_associazioni.piano_settimanale
        (associazione_id, sezione_id, giorno, inizio, fine, squadra, struttura, data_inizio, data_fine)
      values (v_associazione, v_sezione, (p_dati->>'giorno')::smallint,
        (p_dati->>'inizio')::time, (p_dati->>'fine')::time,
        trim(p_dati->>'squadra'), trim(p_dati->>'struttura'),
        nullif(p_dati->>'data_inizio', '')::date, nullif(p_dati->>'data_fine', '')::date);
    else
      update archivio_associazioni.piano_settimanale
      set sezione_id = case when p_dati ? 'sezione_id' then v_sezione else sezione_id end,
          giorno = (p_dati->>'giorno')::smallint,
          inizio = (p_dati->>'inizio')::time, fine = (p_dati->>'fine')::time,
          squadra = trim(p_dati->>'squadra'), struttura = trim(p_dati->>'struttura'),
          data_inizio = case when p_dati ? 'data_inizio' then nullif(p_dati->>'data_inizio', '')::date else data_inizio end,
          data_fine = case when p_dati ? 'data_fine' then nullif(p_dati->>'data_fine', '')::date else data_fine end
      where id = v_id and associazione_id = v_associazione and (v_admin or sezione_id = any(v_sez));
      if not found then raise exception 'Allenamento non disponibile'; end if;
    end if;
  elsif p_azione = 'elimina' then
    delete from archivio_associazioni.piano_settimanale
    where id = (p_dati->>'id')::bigint and associazione_id = v_associazione and (v_admin or sezione_id = any(v_sez));
    if not found then raise exception 'Allenamento non disponibile'; end if;
  else
    raise exception 'Operazione non valida';
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.calendario(
  p_codice text, p_azione text, p_dati jsonb default '{}'::jsonb
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_admin boolean;
  v_sez bigint[];
  v_sezione bigint;
  v bigint;
  v_id bigint;
  v_struttura bigint;
  v_mezzo bigint;
  v_data date;
  v_inizio time;
  v_fine time;
begin
  select r.ass, r.admin, r.sezioni into v, v_admin, v_sez from archivio_associazioni.ambito(p_codice) r;
  v_id := nullif(p_dati->>'id', '')::bigint;

  if p_azione = 'elenco' then
    return jsonb_build_object(
      'strutture', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'nome', nome) order by nome, id), '[]'::jsonb)
                    from archivio_associazioni.strutture where associazione_id = v and (v_admin or sezione_id is null or sezione_id = any(v_sez))),
      'mezzi', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'nome', nome, 'targa', targa, 'posti', posti, 'note', note, 'sezione_id', sezione_id, 'modificabile', v_admin or coalesce(sezione_id = any(v_sez), false)) order by nome, id), '[]'::jsonb)
                from archivio_associazioni.mezzi where associazione_id = v and (v_admin or sezione_id is null or sezione_id = any(v_sez))),
      'squadre', (select coalesce(jsonb_agg(nome order by nome), '[]'::jsonb)
                  from archivio_associazioni.squadre where associazione_id = v and (v_admin or sezione_id = any(v_sez))),
      'piano', (select coalesce(jsonb_agg(jsonb_build_object('giorno', giorno, 'inizio', to_char(inizio, 'HH24:MI'),
                  'fine', to_char(fine, 'HH24:MI'), 'squadra', squadra, 'struttura', struttura,
                  'data_inizio', data_inizio, 'data_fine', data_fine)), '[]'::jsonb)
                from archivio_associazioni.piano_settimanale p where p.associazione_id = v and (v_admin or p.sezione_id = any(v_sez)
                  or exists (select 1 from archivio_associazioni.strutture s where s.associazione_id = v and s.sezione_id is null
                    and lower(trim(s.nome)) = lower(trim(p.struttura))))),
      'prenotazioni', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'struttura_id', struttura_id, 'mezzo_id', mezzo_id,
                  'data', data, 'inizio', to_char(inizio, 'HH24:MI'), 'fine', to_char(fine, 'HH24:MI'),
                  'titolo', titolo,
                  'autista', case when v_admin or coalesce(sezione_id = any(v_sez), false) then autista else '' end,
                  'note', case when v_admin or coalesce(sezione_id = any(v_sez), false) then note else '' end,
                  'modificabile', v_admin or coalesce(sezione_id = any(v_sez), false)) order by data, inizio, id), '[]'::jsonb)
                from archivio_associazioni.prenotazioni
                where associazione_id = v and data between (p_dati->>'da')::date and (p_dati->>'a')::date
                  and (v_admin
                    or struttura_id in (select id from archivio_associazioni.strutture where sezione_id is null or sezione_id = any(v_sez))
                    or mezzo_id in (select id from archivio_associazioni.mezzi where sezione_id is null or sezione_id = any(v_sez)))));

  elsif p_azione = 'salva' then
    v_struttura := nullif(p_dati->>'struttura_id', '')::bigint;
    v_mezzo := nullif(p_dati->>'mezzo_id', '')::bigint;
    v_data := (p_dati->>'data')::date;
    v_inizio := (p_dati->>'inizio')::time;
    v_fine := (p_dati->>'fine')::time;
    if v_struttura is not null and not exists (select 1 from archivio_associazioni.strutture where id = v_struttura and associazione_id = v
         and (v_admin or sezione_id is null or sezione_id = any(v_sez)))
       or v_mezzo is not null and not exists (select 1 from archivio_associazioni.mezzi where id = v_mezzo and associazione_id = v
         and (v_admin or sezione_id is null or sezione_id = any(v_sez))) then
      raise exception 'Risorsa non disponibile';
    end if;
    -- gleichzeitige Eingaben derselben Ressource nacheinander prüfen
    perform pg_advisory_xact_lock(hashtext('calendario'), v::int);
    if exists (select 1 from archivio_associazioni.prenotazioni p
               where p.associazione_id = v and p.data = v_data and p.id is distinct from v_id
                 and (p.struttura_id = v_struttura or p.mezzo_id = v_mezzo)
                 and p.inizio < v_fine and p.fine > v_inizio) then
      raise exception 'sovrapposta';
    end if;
    -- Sektion der Reservierung: die der Ressource, bei gemeinsamen die der buchenden Person
    v_sezione := coalesce((select sezione_id from archivio_associazioni.strutture where id = v_struttura),
      (select sezione_id from archivio_associazioni.mezzi where id = v_mezzo),
      case when v_admin then null else v_sez[1] end);
    if v_id is null then
      insert into archivio_associazioni.prenotazioni (sezione_id, associazione_id, struttura_id, mezzo_id, data, inizio, fine, titolo, autista, note)
      values (v_sezione, v, v_struttura, v_mezzo, v_data, v_inizio, v_fine, trim(p_dati->>'titolo'),
              coalesce(p_dati->>'autista', ''), coalesce(p_dati->>'note', ''));
    else
      update archivio_associazioni.prenotazioni
      set struttura_id = v_struttura, mezzo_id = v_mezzo, data = v_data, inizio = v_inizio, fine = v_fine,
          titolo = trim(p_dati->>'titolo'), sezione_id = case when v_admin then v_sezione else sezione_id end, autista = coalesce(p_dati->>'autista', ''), note = coalesce(p_dati->>'note', '')
      where id = v_id and associazione_id = v and (v_admin or sezione_id = any(v_sez));
      if not found then raise exception 'Prenotazione non disponibile'; end if;
    end if;
  elsif p_azione = 'elimina' then
    delete from archivio_associazioni.prenotazioni where id = v_id and associazione_id = v and (v_admin or sezione_id = any(v_sez));
    if not found then raise exception 'Prenotazione non disponibile'; end if;

  elsif p_azione = 'salva_mezzo' then
    v_sezione := archivio_associazioni.sezione_scelta(v, v_admin, v_sez, p_dati->>'sezione_id');
    if v_id is null then
      insert into archivio_associazioni.mezzi (sezione_id, associazione_id, nome, targa, posti, note)
      values (v_sezione, v, trim(p_dati->>'nome'), upper(trim(coalesce(p_dati->>'targa', ''))), (p_dati->>'posti')::smallint, coalesce(p_dati->>'note', ''));
    else
      update archivio_associazioni.mezzi
      set sezione_id = case when p_dati ? 'sezione_id' then v_sezione else sezione_id end,
          nome = trim(p_dati->>'nome'), targa = upper(trim(coalesce(p_dati->>'targa', ''))),
          posti = (p_dati->>'posti')::smallint, note = coalesce(p_dati->>'note', '')
      where id = v_id and associazione_id = v and (v_admin or sezione_id = any(v_sez));
      if not found then raise exception 'Mezzo non disponibile'; end if;
    end if;
  elsif p_azione = 'elimina_mezzo' then
    delete from archivio_associazioni.mezzi where id = v_id and associazione_id = v and (v_admin or sezione_id = any(v_sez));
    if not found then raise exception 'Mezzo non disponibile'; end if;
  else
    raise exception 'Operazione non valida';
  end if;
  return jsonb_build_object('ok', true);
end;
$$;
commit;
