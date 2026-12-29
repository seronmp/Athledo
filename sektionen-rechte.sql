-- Athledo: Sektionsleiter sehen und bearbeiten nur ihre Sektion.
-- Nach allen anderen Skripten (auch calendario.sql) ausführen. Kann wiederholt werden.
-- Hauptadministratoren (amministratori) behalten den vollen Zugriff.
-- sezione_id leer = gemeinsam genutzt (alle Sektionen sehen und buchen, nur der Hauptadmin ändert).
alter table archivio_associazioni.strutture add column if not exists sezione_id bigint references archivio_associazioni.sezioni(id) on delete set null;
alter table archivio_associazioni.mezzi add column if not exists sezione_id bigint references archivio_associazioni.sezioni(id) on delete set null;
alter table archivio_associazioni.piano_settimanale add column if not exists sezione_id bigint references archivio_associazioni.sezioni(id) on delete set null;
alter table archivio_associazioni.piano_settimanale add column if not exists data_inizio date;
alter table archivio_associazioni.piano_settimanale add column if not exists data_fine date;
alter table archivio_associazioni.prenotazioni add column if not exists sezione_id bigint references archivio_associazioni.sezioni(id) on delete set null;

create or replace function archivio_associazioni.ambito(p_codice text, out ass bigint, out admin boolean, out sezioni bigint[])
language plpgsql security definer set search_path = ''
as $$
begin
  select a.id into ass from archivio_associazioni.associazioni a where a.codice = p_codice;
  admin := exists (select 1 from archivio_associazioni.amministratori m where m.associazione_id = ass and m.user_id = auth.uid());
  select coalesce(array_agg(r.sezione_id order by r.sezione_id), '{}') into sezioni
    from archivio_associazioni.responsabili_sezione r where r.associazione_id = ass and r.user_id = auth.uid();
  if auth.uid() is null or ass is null or not (admin or cardinality(sezioni) > 0) then
    raise exception 'Accesso non autorizzato' using errcode = '42501';
  end if;
end;
$$;

-- Sektion für einen neuen oder geänderten Eintrag: Hauptadmin wählt frei, Sektionsleiter nur eigene.
create or replace function archivio_associazioni.sezione_scelta(p_ass bigint, p_admin boolean, p_sezioni bigint[], p_valore text)
returns bigint language plpgsql security definer set search_path = ''
as $$
declare v bigint := nullif(p_valore, '')::bigint;
begin
  if v is null and not p_admin then v := p_sezioni[1]; end if;
  if v is not null and (not (p_admin or v = any(p_sezioni)) or not exists (
      select 1 from archivio_associazioni.sezioni where id = v and associazione_id = p_ass)) then
    raise exception 'Accesso non autorizzato' using errcode = '42501';
  end if;
  return v;
end;
$$;
revoke all on function archivio_associazioni.ambito(text), archivio_associazioni.sezione_scelta(bigint, boolean, bigint[], text) from public, anon, authenticated;

create or replace function public.mio_ruolo(p_codice text) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare r record;
begin
  select * into r from archivio_associazioni.ambito(p_codice);
  return jsonb_build_object('ruolo', case when r.admin then 'admin' else 'sezione' end,
    'sezioni', coalesce((select jsonb_agg(jsonb_build_object('id', z.id, 'nome', z.nome) order by z.nome)
      from archivio_associazioni.sezioni z where z.associazione_id = r.ass and (r.admin or z.id = any(r.sezioni))), '[]'::jsonb));
end;
$$;
revoke all on function public.mio_ruolo(text) from public, anon, authenticated;
grant execute on function public.mio_ruolo(text) to authenticated;


create or replace function public.strutture_associazione(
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
      'id', s.id, 'nome', s.nome, 'tipo', s.tipo, 'note', s.note, 'sezione_id', s.sezione_id, 'modificabile', v_admin or coalesce(s.sezione_id = any(v_sez), false)
    ) order by s.nome, s.id), '[]'::jsonb)
    into v_elenco from archivio_associazioni.strutture s
    where s.associazione_id = v_associazione and (v_admin or s.sezione_id is null or s.sezione_id = any(v_sez));
    return v_elenco;
  elsif p_azione = 'salva' then
    v_id := nullif(p_dati->>'id', '')::bigint;
    v_sezione := archivio_associazioni.sezione_scelta(v_associazione, v_admin, v_sez, p_dati->>'sezione_id');
    if v_id is null then
      insert into archivio_associazioni.strutture (associazione_id, sezione_id, nome, tipo, note)
      values (v_associazione, v_sezione, trim(p_dati->>'nome'), p_dati->>'tipo', coalesce(p_dati->>'note', ''));
    else
      update archivio_associazioni.strutture
      set sezione_id = case when p_dati ? 'sezione_id' then v_sezione else sezione_id end,
          nome = trim(p_dati->>'nome'), tipo = p_dati->>'tipo', note = coalesce(p_dati->>'note', '')
      where id = v_id and associazione_id = v_associazione and (v_admin or sezione_id = any(v_sez));
      if not found then raise exception 'Struttura non disponibile'; end if;
    end if;
  elsif p_azione = 'elimina' then
    delete from archivio_associazioni.strutture
    where id = (p_dati->>'id')::bigint and associazione_id = v_associazione and (v_admin or sezione_id = any(v_sez));
    if not found then raise exception 'Struttura non disponibile'; end if;
  else
    raise exception 'Operazione non valida';
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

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

create or replace function public.portale_amministratore(
  p_codice text, p_azione text, p_dati jsonb default '{}'::jsonb
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_admin boolean;
  v_sez bigint[];
  v_sezione bigint;
  v_associazione bigint;
  v_squadra bigint;
  v_atleta bigint;
  v_contenuto bigint;
  v_chiave text;
  v_tipo text;
  v_richiesta archivio_associazioni.richieste_genitori%rowtype;
  v_result jsonb;
begin
  select r.ass, r.admin, r.sezioni into v_associazione, v_admin, v_sez from archivio_associazioni.ambito(p_codice) r;

  if not v_admin then
    if p_azione not in ('elenco', 'atleta', 'atleta_campo') then
      raise exception 'Accesso non autorizzato' using errcode = '42501';
    end if;
    if p_azione = 'atleta' and not exists (select 1 from archivio_associazioni.squadre
        where id = (p_dati->>'squadra_id')::bigint and associazione_id = v_associazione and sezione_id = any(v_sez))
      or p_azione = 'atleta_campo' and not exists (select 1 from archivio_associazioni.iscrizioni i
        join archivio_associazioni.squadre s on s.id = i.squadra_id
        where i.atleta_id = (p_dati->>'atleta_id')::bigint and i.associazione_id = v_associazione and s.sezione_id = any(v_sez)) then
      raise exception 'Accesso non autorizzato' using errcode = '42501';
    end if;
  end if;

  if p_azione = 'elenco' then
    select jsonb_build_object(
      'squadre', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'nome', s.nome) order by s.nome)
        from archivio_associazioni.squadre s where s.associazione_id = v_associazione and (v_admin or s.sezione_id = any(v_sez))), '[]'::jsonb),
      'atleti', coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'nome', a.nome, 'squadra_id', (select i.squadra_id from archivio_associazioni.iscrizioni i join archivio_associazioni.squadre s on s.id = i.squadra_id
            where i.atleta_id = a.id and (v_admin or s.sezione_id = any(v_sez)) order by (i.squadra_id = a.squadra_id) desc, i.squadra_id limit 1), 'campi', a.campi,
          'squadre_extra', coalesce((select jsonb_agg(x.squadra_id) from archivio_associazioni.atleti_squadre x
            join archivio_associazioni.squadre s on s.id = x.squadra_id
            where x.atleta_id = a.id and (v_admin or s.sezione_id = any(v_sez))), '[]'::jsonb)) order by a.nome)
        from archivio_associazioni.atleti_portale a where a.associazione_id = v_associazione and (v_admin or exists (
          select 1 from archivio_associazioni.iscrizioni i join archivio_associazioni.squadre s on s.id = i.squadra_id
          where i.atleta_id = a.id and s.sezione_id = any(v_sez)))), '[]'::jsonb),
      'campi', coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'chiave', f.chiave, 'nome_it', f.nome_it, 'nome_de', f.nome_de, 'tipo', f.tipo) order by f.id)
        from archivio_associazioni.campi_atleti f where f.associazione_id = v_associazione), '[]'::jsonb),
      'richieste', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'nome', r.nome_figlio, 'email', u.email) order by r.creato_il)
        from archivio_associazioni.richieste_genitori r join auth.users u on u.id = r.user_id
        where v_admin and r.associazione_id = v_associazione and r.stato = 'pending'), '[]'::jsonb),
      'contenuti', coalesce((select jsonb_agg(jsonb_build_object(
        'id', c.id, 'squadra_id', c.squadra_id, 'tipo', c.tipo, 'titolo', c.titolo,
        'descrizione', c.descrizione, 'inizio', c.inizio, 'luogo', c.luogo, 'risultato', c.risultato,
        'convocati', coalesce((select jsonb_agg(v.atleta_id) from archivio_associazioni.convocazioni v
          where v.contenuto_id = c.id and v.associazione_id = c.associazione_id), '[]'::jsonb)
        ) order by c.creato_il desc)
        from archivio_associazioni.contenuti_squadra c where c.associazione_id = v_associazione and (v_admin or exists (
          select 1 from archivio_associazioni.squadre s where s.id = c.squadra_id and s.sezione_id = any(v_sez)))), '[]'::jsonb)
    ) into v_result;
    return v_result;
  elsif p_azione = 'squadra' then
    insert into archivio_associazioni.squadre (associazione_id, nome)
    values (v_associazione, trim(p_dati->>'nome'));
  elsif p_azione = 'atleta' then
    v_squadra := (p_dati->>'squadra_id')::bigint;
    insert into archivio_associazioni.atleti_portale (associazione_id, squadra_id, nome)
    values (v_associazione, v_squadra, trim(p_dati->>'nome'));
  elsif p_azione = 'campo' then
    insert into archivio_associazioni.campi_atleti (associazione_id, chiave, nome_it, nome_de, tipo)
    values (v_associazione, p_dati->>'chiave', trim(p_dati->>'nome_it'), trim(coalesce(p_dati->>'nome_de', '')), p_dati->>'tipo');
  elsif p_azione = 'elimina_campo' then
    delete from archivio_associazioni.campi_atleti
    where id = (p_dati->>'id')::bigint and associazione_id = v_associazione
    returning chiave into v_chiave;
    if v_chiave is null then raise exception 'Campo non disponibile'; end if;
    update archivio_associazioni.atleti_portale set campi = campi - v_chiave
    where associazione_id = v_associazione;
  elsif p_azione = 'atleta_campo' then
    select f.tipo into v_tipo from archivio_associazioni.campi_atleti f
    where f.associazione_id = v_associazione and f.chiave = p_dati->>'chiave';
    if v_tipo is null then raise exception 'Campo non disponibile'; end if;
    if v_tipo = 'checkbox' then
      if jsonb_typeof(p_dati->'valore') <> 'boolean' then raise exception 'Valore non valido'; end if;
    elsif jsonb_typeof(p_dati->'valore') <> 'string' or length(p_dati->>'valore') > 200 then
      raise exception 'Valore non valido';
    end if;
    update archivio_associazioni.atleti_portale
    set campi = jsonb_set(campi, array[p_dati->>'chiave'], p_dati->'valore')
    where id = (p_dati->>'atleta_id')::bigint and associazione_id = v_associazione;
    if not found then raise exception 'Atleta non disponibile'; end if;
  elsif p_azione in ('approva', 'rifiuta') then
    select * into v_richiesta from archivio_associazioni.richieste_genitori
    where id = (p_dati->>'richiesta_id')::bigint and associazione_id = v_associazione and stato = 'pending'
    for update;
    if not found then raise exception 'Richiesta non disponibile'; end if;
    if p_azione = 'approva' then
      v_atleta := (p_dati->>'atleta_id')::bigint;
      insert into archivio_associazioni.genitori_atleti (associazione_id, user_id, atleta_id)
      values (v_associazione, v_richiesta.user_id, v_atleta) on conflict do nothing;
    end if;
    update archivio_associazioni.richieste_genitori
    set stato = case when p_azione = 'approva' then 'approved' else 'rejected' end
    where id = v_richiesta.id;
  elsif p_azione = 'contenuto' then
    v_squadra := (p_dati->>'squadra_id')::bigint;
    v_contenuto := nullif(p_dati->>'id', '')::bigint;
    if v_contenuto is null then
      insert into archivio_associazioni.contenuti_squadra
        (associazione_id, squadra_id, tipo, titolo, descrizione, inizio, luogo, risultato)
      values (v_associazione, v_squadra, p_dati->>'tipo', trim(p_dati->>'titolo'),
        coalesce(p_dati->>'descrizione', ''), nullif(p_dati->>'inizio', '')::timestamptz,
        coalesce(p_dati->>'luogo', ''), coalesce(p_dati->>'risultato', ''))
      returning id into v_contenuto;
    else
      update archivio_associazioni.contenuti_squadra
      set squadra_id = v_squadra, tipo = p_dati->>'tipo', titolo = trim(p_dati->>'titolo'),
        descrizione = coalesce(p_dati->>'descrizione', ''), inizio = nullif(p_dati->>'inizio', '')::timestamptz,
        luogo = coalesce(p_dati->>'luogo', ''), risultato = coalesce(p_dati->>'risultato', '')
      where id = v_contenuto and associazione_id = v_associazione;
      if not found then raise exception 'Contenuto non disponibile'; end if;
      delete from archivio_associazioni.convocazioni where contenuto_id = v_contenuto;
    end if;
    if p_dati->>'tipo' = 'match' then
      for v_atleta in select value::bigint from jsonb_array_elements_text(coalesce(p_dati->'convocati', '[]'::jsonb))
      loop
        if not exists (select 1 from archivio_associazioni.iscrizioni i
          where i.atleta_id = v_atleta and i.associazione_id = v_associazione and i.squadra_id = v_squadra) then
          raise exception 'Atleta non appartenente alla squadra';
        end if;
        insert into archivio_associazioni.convocazioni (associazione_id, contenuto_id, atleta_id)
        values (v_associazione, v_contenuto, v_atleta);
      end loop;
    end if;
  elsif p_azione = 'elimina_contenuto' then
    delete from archivio_associazioni.contenuti_squadra
    where id = (p_dati->>'id')::bigint and associazione_id = v_associazione;
    if not found then raise exception 'Contenuto non disponibile'; end if;
  else
    raise exception 'Operazione non valida';
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.gestione_atleti(
  p_codice text, p_azione text, p_dati jsonb default '{}'::jsonb
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_meine bigint[];
  v_haupt bigint;
  v_fremd boolean;
  v_admin boolean;
  v_sez bigint[];
  v_sezione bigint;
  v_ass bigint;
  v_atleta bigint;
  v_squadra bigint;
  v_extra bigint;
begin
  select r.ass, r.admin, r.sezioni into v_ass, v_admin, v_sez from archivio_associazioni.ambito(p_codice) r;

  select coalesce(array_agg(id), '{}') into v_meine from archivio_associazioni.squadre
    where associazione_id = v_ass and (v_admin or sezione_id = any(v_sez));

  if p_azione = 'elenco' then
    return coalesce((select jsonb_agg(jsonb_build_object(
        'id', a.id, 'nome', a.nome, 'squadra_id', h.haupt,
        'squadre_extra', coalesce((select jsonb_agg(x.squadra_id) from archivio_associazioni.atleti_squadre x
          where x.atleta_id = a.id and x.squadra_id = any(v_meine) and x.squadra_id <> h.haupt), '[]'),
        'taglia', coalesce(d.taglia, ''), 'taglia_pantaloni', coalesce(d.taglia_pantaloni, ''),
        'ordine_consegnato', coalesce(d.ordine_consegnato, false), 'ordine_pagato', coalesce(d.ordine_pagato, false),
        'genitori', coalesce((select jsonb_agg(jsonb_build_object('user_id', g.user_id, 'email', u.email))
          from archivio_associazioni.genitori_atleti g join auth.users u on u.id = g.user_id
          where g.atleta_id = a.id), '[]'),
        'certificati', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'scadenza', c.scadenza) order by c.scadenza desc)
          from archivio_associazioni.certificati c where c.atleta_id = a.id and c.associazione_id = v_ass), '[]')) order by a.nome)
      from archivio_associazioni.atleti_portale a
      left join archivio_associazioni.dati_atleti d on d.atleta_id = a.id
      cross join lateral (select i.squadra_id as haupt from archivio_associazioni.iscrizioni i
        where i.atleta_id = a.id and i.squadra_id = any(v_meine)
        order by (i.squadra_id = a.squadra_id) desc, i.squadra_id limit 1) h
      where a.associazione_id = v_ass), '[]');
  end if;

  select id into v_atleta from archivio_associazioni.atleti_portale
  where id = (p_dati->>'atleta_id')::bigint and associazione_id = v_ass for update;
  if v_atleta is null or not exists (select 1 from archivio_associazioni.iscrizioni
      where atleta_id = v_atleta and squadra_id = any(v_meine)) then
    raise exception 'Atleta non disponibile';
  end if;
  select squadra_id into v_haupt from archivio_associazioni.atleti_portale where id = v_atleta;
  v_fremd := not v_admin and exists (select 1 from archivio_associazioni.iscrizioni
    where atleta_id = v_atleta and not squadra_id = any(v_meine));
  -- Wer auch in einer anderen Sektion ist: Löschen und Eltern trennen nur durch den Hauptadmin.
  if v_fremd and p_azione in ('scollega_genitore', 'elimina_certificato', 'elimina_atleta') then
    raise exception 'Accesso non autorizzato' using errcode = '42501';
  end if;

  if p_azione = 'salva' then
    v_squadra := (p_dati->>'squadra_id')::bigint;
    if not v_admin and not coalesce(v_squadra = any(v_meine), false) then
      raise exception 'Accesso non autorizzato' using errcode = '42501';
    end if;
    -- Hauptmannschaft einer anderen Sektion bleibt unverändert.
    if v_admin or v_haupt = any(v_meine) then v_haupt := v_squadra; end if;
    update archivio_associazioni.atleti_portale set nome = case when v_fremd then nome else trim(p_dati->>'nome') end, squadra_id = v_haupt
    where id = v_atleta;
    delete from archivio_associazioni.atleti_squadre where atleta_id = v_atleta and squadra_id = any(v_meine);
    for v_extra in select value::bigint from jsonb_array_elements_text(coalesce(p_dati->'squadre_extra', '[]'))
        union select v_squadra loop
      if v_extra <> v_haupt then
        if not v_admin and not v_extra = any(v_meine) then
          raise exception 'Accesso non autorizzato' using errcode = '42501';
        end if;
        insert into archivio_associazioni.atleti_squadre (associazione_id, atleta_id, squadra_id)
        values (v_ass, v_atleta, v_extra) on conflict do nothing;
      end if;
    end loop;
    insert into archivio_associazioni.dati_atleti
      (atleta_id, associazione_id, taglia, taglia_pantaloni, ordine_consegnato, ordine_pagato)
    values (v_atleta, v_ass, trim(coalesce(p_dati->>'taglia', '')), trim(coalesce(p_dati->>'taglia_pantaloni', '')),
      coalesce((p_dati->>'ordine_consegnato')::boolean, false), coalesce((p_dati->>'ordine_pagato')::boolean, false))
    on conflict (atleta_id) do update set taglia = excluded.taglia, taglia_pantaloni = excluded.taglia_pantaloni,
      ordine_consegnato = excluded.ordine_consegnato, ordine_pagato = excluded.ordine_pagato, aggiornato_il = now();
  elsif p_azione = 'scollega_genitore' then
    delete from archivio_associazioni.genitori_atleti
    where atleta_id = v_atleta and user_id = (p_dati->>'user_id')::uuid;
  elsif p_azione = 'elimina_certificato' then
    delete from archivio_associazioni.certificati
    where id = (p_dati->>'id')::bigint and atleta_id = v_atleta and associazione_id = v_ass;
    if not found then raise exception 'Certificato non trovato'; end if;
  elsif p_azione = 'elimina_atleta' then
    -- Lo storico dei pagamenti non si cancella.
    if exists (select 1 from archivio_associazioni.quote_dovute
        where atleta_id = v_atleta and (stato = 'paid' or sessione_il > now() - interval '25 hours')) then
      raise exception 'Atleta con pagamenti';
    end if;
    delete from archivio_associazioni.quote_dovute where atleta_id = v_atleta;
    delete from archivio_associazioni.certificati where atleta_id = v_atleta;
    delete from archivio_associazioni.atleti_portale where id = v_atleta;
  else
    raise exception 'Operazione non valida';
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.strutture_associazione(text, text, jsonb) from public, anon, authenticated;
grant execute on function public.strutture_associazione(text, text, jsonb) to authenticated;
revoke all on function public.piano_settimanale(text, text, jsonb) from public, anon, authenticated;
grant execute on function public.piano_settimanale(text, text, jsonb) to authenticated;
revoke all on function public.calendario(text, text, jsonb) from public, anon, authenticated;
grant execute on function public.calendario(text, text, jsonb) to authenticated;
revoke all on function public.portale_amministratore(text, text, jsonb) from public, anon, authenticated;
grant execute on function public.portale_amministratore(text, text, jsonb) to authenticated;
revoke all on function public.gestione_atleti(text, text, jsonb) from public, anon, authenticated;
grant execute on function public.gestione_atleti(text, text, jsonb) to authenticated;

-- Trainerliste: Sektionsleitungen sehen nur die Trainer ihrer Mannschaften.
create or replace function public.sport_gestione(
  p_codice text, p_azione text, p_dati jsonb default '{}'::jsonb
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_ass bigint;
  v_admin boolean;
  v_sezioni bigint[];
  v_squadre bigint[];
  v_gestite bigint[];
  v_squadra bigint;
  v_sezione bigint;
  v_allenatore bigint;
  v_id bigint;
  v_user uuid;
  v_tipo text;
  v_presenza record;
begin
  select id into v_ass from archivio_associazioni.associazioni where codice = p_codice;
  v_admin := exists (select 1 from archivio_associazioni.amministratori
    where associazione_id = v_ass and user_id = auth.uid());
  select coalesce(array_agg(sezione_id), '{}') into v_sezioni
    from archivio_associazioni.responsabili_sezione
    where associazione_id = v_ass and user_id = auth.uid();
  -- v_gestite: squadre che l'utente amministra; v_squadre: anche quelle che allena.
  select coalesce(array_agg(id), '{}') into v_gestite from archivio_associazioni.squadre
    where associazione_id = v_ass and (v_admin or sezione_id = any(v_sezioni));
  select coalesce(array_agg(id), '{}') into v_squadre from archivio_associazioni.squadre s
    where s.associazione_id = v_ass and (s.id = any(v_gestite) or exists (
      select 1 from archivio_associazioni.allenatori_squadre x
      join archivio_associazioni.allenatori t on t.id = x.allenatore_id
      where x.squadra_id = s.id and t.user_id = auth.uid()));
  if auth.uid() is null or v_ass is null or not (v_admin or cardinality(v_sezioni) > 0 or exists (
      select 1 from archivio_associazioni.allenatori
      where associazione_id = v_ass and user_id = auth.uid())) then
    raise exception 'Accesso non autorizzato';
  end if;

  if p_azione = 'elenco' then
    return jsonb_build_object(
      'ruolo', case when v_admin then 'admin' when cardinality(v_sezioni) > 0 then 'sezione' else 'allenatore' end,
      'sezioni', coalesce((select jsonb_agg(jsonb_build_object('id', z.id, 'nome', z.nome) order by z.nome)
        from archivio_associazioni.sezioni z where z.associazione_id = v_ass and (v_admin or z.id = any(v_sezioni)
          or exists (select 1 from archivio_associazioni.squadre s where s.sezione_id = z.id and s.id = any(v_squadre)))), '[]'),
      'responsabili', case when v_admin then coalesce((select jsonb_agg(jsonb_build_object(
          'sezione_id', r.sezione_id, 'user_id', r.user_id, 'email', u.email) order by u.email)
        from archivio_associazioni.responsabili_sezione r join auth.users u on u.id = r.user_id
        where r.associazione_id = v_ass), '[]') else '[]' end,
      'squadre', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'nome', s.nome, 'sezione_id', s.sezione_id,
          'gestita', s.id = any(v_gestite)) order by s.nome)
        from archivio_associazioni.squadre s where s.id = any(v_squadre)), '[]'),
      -- Una riga per iscrizione: chi gioca in due squadre compare in entrambe.
      'atleti', coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'nome', a.nome, 'squadra_id', i.squadra_id) order by a.nome)
        from archivio_associazioni.iscrizioni i join archivio_associazioni.atleti_portale a on a.id = i.atleta_id
        where i.squadra_id = any(v_squadre)), '[]'),
      'allenatori', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'nome', t.nome, 'con_accesso', t.user_id is not null,
          'squadre', coalesce((select jsonb_agg(x.squadra_id) from archivio_associazioni.allenatori_squadre x
            where x.allenatore_id = t.id and x.squadra_id = any(v_squadre)), '[]')) order by t.nome)
        from archivio_associazioni.allenatori t where t.associazione_id = v_ass
          and (v_admin or t.user_id = auth.uid() or exists (select 1 from archivio_associazioni.allenatori_squadre x
            where x.allenatore_id = t.id and x.squadra_id = any(v_gestite)))), '[]'),
      'allenamenti', coalesce((select jsonb_agg(jsonb_build_object('id', l.id, 'squadra_id', l.squadra_id, 'data', l.data,
          'durata', l.durata_minuti, 'note', l.note, 'versione', l.versione,
          'presenze', coalesce((select jsonb_object_agg(p.atleta_id, p.stato)
            from archivio_associazioni.presenze p where p.allenamento_id = l.id), '{}')) order by l.data desc, l.id desc)
        from archivio_associazioni.allenamenti l where l.squadra_id = any(v_squadre)), '[]'),
      'contenuti', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'squadra_id', c.squadra_id, 'tipo', c.tipo,
          'titolo', c.titolo, 'descrizione', c.descrizione, 'inizio', c.inizio, 'luogo', c.luogo, 'risultato', c.risultato,
          'convocati', coalesce((select jsonb_agg(v.atleta_id) from archivio_associazioni.convocazioni v
            where v.contenuto_id = c.id), '[]')) order by c.inizio desc nulls last, c.creato_il desc)
        from archivio_associazioni.contenuti_squadra c where c.squadra_id = any(v_squadre)), '[]'));
  end if;

  if p_azione in ('sezione', 'squadra_sezione', 'responsabile', 'rimuovi_responsabile') then
    if not v_admin then raise exception 'Accesso non autorizzato'; end if;
    if p_azione = 'sezione' then
      insert into archivio_associazioni.sezioni (associazione_id, nome) values (v_ass, trim(p_dati->>'nome'));
    elsif p_azione = 'squadra_sezione' then
      -- La chiave esterna composta non copre questa colonna: verificare l'associazione qui.
      v_sezione := nullif(p_dati->>'sezione_id', '')::bigint;
      if v_sezione is not null and not exists (select 1 from archivio_associazioni.sezioni
          where id = v_sezione and associazione_id = v_ass) then
        raise exception 'Sezione non disponibile';
      end if;
      update archivio_associazioni.squadre set sezione_id = v_sezione
      where id = (p_dati->>'squadra_id')::bigint and associazione_id = v_ass;
      if not found then raise exception 'Squadra non disponibile'; end if;
    elsif p_azione = 'responsabile' then
      select id into v_user from auth.users
      where lower(email) = lower(trim(p_dati->>'email')) and email_confirmed_at is not null;
      if v_user is null then raise exception 'Utente non registrato'; end if;
      insert into archivio_associazioni.responsabili_sezione (associazione_id, sezione_id, user_id)
      values (v_ass, (p_dati->>'sezione_id')::bigint, v_user) on conflict do nothing;
    else
      delete from archivio_associazioni.responsabili_sezione
      where associazione_id = v_ass and sezione_id = (p_dati->>'sezione_id')::bigint
        and user_id = (p_dati->>'user_id')::uuid;
    end if;

  elsif p_azione = 'squadra' then
    v_sezione := nullif(p_dati->>'sezione_id', '')::bigint;
    if not (v_admin or coalesce(v_sezione = any(v_sezioni), false)) or (v_sezione is not null and not exists (
        select 1 from archivio_associazioni.sezioni where id = v_sezione and associazione_id = v_ass)) then
      raise exception 'Accesso non autorizzato';
    end if;
    insert into archivio_associazioni.squadre (associazione_id, sezione_id, nome)
    values (v_ass, v_sezione, trim(p_dati->>'nome'));

  elsif p_azione = 'allenatore' then
    v_squadra := (p_dati->>'squadra_id')::bigint;
    if not coalesce(v_squadra = any(v_gestite), false) then raise exception 'Accesso non autorizzato'; end if;
    v_allenatore := nullif(p_dati->>'allenatore_id', '')::bigint;
    if v_allenatore is null then
      if coalesce(trim(p_dati->>'email'), '') <> '' then
        select id into v_user from auth.users
        where lower(email) = lower(trim(p_dati->>'email')) and email_confirmed_at is not null;
        if v_user is null then raise exception 'Utente non registrato'; end if;
        select id into v_allenatore from archivio_associazioni.allenatori
        where associazione_id = v_ass and user_id = v_user;
      end if;
      if v_allenatore is null then
        insert into archivio_associazioni.allenatori (associazione_id, user_id, nome)
        values (v_ass, v_user, trim(p_dati->>'nome')) returning id into v_allenatore;
      end if;
    end if;
    insert into archivio_associazioni.allenatori_squadre (associazione_id, allenatore_id, squadra_id)
    values (v_ass, v_allenatore, v_squadra) on conflict do nothing;

  elsif p_azione = 'rimuovi_allenatore' then
    v_squadra := (p_dati->>'squadra_id')::bigint;
    if not coalesce(v_squadra = any(v_gestite), false) then raise exception 'Accesso non autorizzato'; end if;
    delete from archivio_associazioni.allenatori_squadre
    where squadra_id = v_squadra and allenatore_id = (p_dati->>'allenatore_id')::bigint;

  elsif p_azione = 'atleta' then
    v_squadra := (p_dati->>'squadra_id')::bigint;
    if not coalesce(v_squadra = any(v_gestite), false) then raise exception 'Accesso non autorizzato'; end if;
    insert into archivio_associazioni.atleti_portale (associazione_id, squadra_id, nome)
    values (v_ass, v_squadra, trim(p_dati->>'nome'));

  elsif p_azione = 'convocati' then
    v_id := (p_dati->>'id')::bigint;
    select squadra_id into v_squadra from archivio_associazioni.contenuti_squadra
    where id = v_id and tipo = 'match' and squadra_id = any(v_squadre) for update;
    if not found then raise exception 'Partita non disponibile'; end if;
    delete from archivio_associazioni.convocazioni where contenuto_id = v_id;
    for v_presenza in select value from jsonb_array_elements_text(coalesce(p_dati->'convocati', '[]')) loop
      if not exists (select 1 from archivio_associazioni.iscrizioni
          where atleta_id = v_presenza.value::bigint and squadra_id = v_squadra) then
        raise exception 'Atleta non appartenente alla squadra';
      end if;
      insert into archivio_associazioni.convocazioni (associazione_id, contenuto_id, atleta_id)
      values (v_ass, v_id, v_presenza.value::bigint);
    end loop;

  elsif p_azione = 'allenamento' then
    v_squadra := (p_dati->>'squadra_id')::bigint;
    if not coalesce(v_squadra = any(v_squadre), false) then raise exception 'Accesso non autorizzato'; end if;
    v_id := nullif(p_dati->>'id', '')::bigint;
    if v_id is null then
      insert into archivio_associazioni.allenamenti (associazione_id, squadra_id, data, durata_minuti, note)
      values (v_ass, v_squadra, (p_dati->>'data')::date, (p_dati->>'durata')::integer, coalesce(p_dati->>'note', ''))
      returning id into v_id;
    else
      -- La versione impedisce di sovrascrivere in silenzio le modifiche di un collega.
      update archivio_associazioni.allenamenti
      set data = (p_dati->>'data')::date, durata_minuti = (p_dati->>'durata')::integer,
        note = coalesce(p_dati->>'note', ''), versione = versione + 1
      where id = v_id and squadra_id = v_squadra and versione = (p_dati->>'versione')::integer;
      if not found then raise exception 'Modificato da un altro utente'; end if;
      delete from archivio_associazioni.presenze where allenamento_id = v_id;
    end if;
    for v_presenza in select key, value from jsonb_each_text(coalesce(p_dati->'presenze', '{}')) loop
      if not exists (select 1 from archivio_associazioni.iscrizioni
          where atleta_id = v_presenza.key::bigint and squadra_id = v_squadra) then
        raise exception 'Atleta non appartenente alla squadra';
      end if;
      insert into archivio_associazioni.presenze (associazione_id, allenamento_id, atleta_id, stato)
      values (v_ass, v_id, v_presenza.key::bigint, v_presenza.value);
    end loop;

  elsif p_azione = 'elimina_allenamento' then
    delete from archivio_associazioni.allenamenti
    where id = (p_dati->>'id')::bigint and squadra_id = any(v_squadre);
    if not found then raise exception 'Allenamento non disponibile'; end if;

  elsif p_azione = 'risultato' then
    if length(coalesce(p_dati->>'risultato', '')) > 100 then raise exception 'Dati non validi'; end if;
    update archivio_associazioni.contenuti_squadra set risultato = trim(coalesce(p_dati->>'risultato', ''))
    where id = (p_dati->>'id')::bigint and tipo = 'match' and squadra_id = any(v_squadre);
    if not found then raise exception 'Partita non disponibile'; end if;

  elsif p_azione = 'notizia' then
    -- Pubblicazione per una squadra o per tutte le squadre di una sezione.
    v_tipo := p_dati->>'tipo';
    if v_tipo is null or v_tipo not in ('message', 'event', 'match') then raise exception 'Dati non validi'; end if;
    v_squadra := nullif(p_dati->>'squadra_id', '')::bigint;
    v_sezione := nullif(p_dati->>'sezione_id', '')::bigint;
    if v_squadra is not null then
      if not coalesce(v_squadra = any(v_gestite), false) then raise exception 'Accesso non autorizzato'; end if;
    elsif v_tipo = 'match' or not coalesce(v_admin or v_sezione = any(v_sezioni), false) then
      raise exception 'Accesso non autorizzato';
    end if;
    insert into archivio_associazioni.contenuti_squadra
      (associazione_id, squadra_id, tipo, titolo, descrizione, inizio, luogo)
    select v_ass, s.id, v_tipo, trim(p_dati->>'titolo'), coalesce(p_dati->>'descrizione', ''),
      nullif(p_dati->>'inizio', '')::timestamptz, coalesce(p_dati->>'luogo', '')
    from archivio_associazioni.squadre s
    where s.associazione_id = v_ass and (s.id = v_squadra or (v_squadra is null and s.sezione_id = v_sezione));
    if not found then raise exception 'Nessuna squadra'; end if;

  elsif p_azione = 'elimina_notizia' then
    delete from archivio_associazioni.contenuti_squadra
    where id = (p_dati->>'id')::bigint and squadra_id = any(v_gestite);
    if not found then raise exception 'Contenuto non disponibile'; end if;
  else
    raise exception 'Operazione non valida';
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.sport_gestione(text, text, jsonb) from public, anon, authenticated;
grant execute on function public.sport_gestione(text, text, jsonb) to authenticated;
