-- Athledo: Kalender für Sportanlagen und Kleinbusse.
-- Nach associazioni.sql, strutture.sql, piano-settimanale.sql und portale-famiglie.sql ausführen.
create table if not exists archivio_associazioni.mezzi (
  id bigint generated always as identity primary key,
  associazione_id bigint not null references archivio_associazioni.associazioni(id) on delete cascade,
  nome text not null check (length(trim(nome)) between 1 and 150),
  targa text not null default '' check (length(targa) <= 20),
  posti smallint not null default 9 check (posti between 1 and 60),
  note text not null default '' check (length(note) <= 1000)
);
create table if not exists archivio_associazioni.prenotazioni (
  id bigint generated always as identity primary key,
  associazione_id bigint not null references archivio_associazioni.associazioni(id) on delete cascade,
  struttura_id bigint references archivio_associazioni.strutture(id) on delete cascade,
  mezzo_id bigint references archivio_associazioni.mezzi(id) on delete cascade,
  data date not null,
  inizio time not null,
  fine time not null,
  titolo text not null check (length(trim(titolo)) between 1 and 150),
  autista text not null default '' check (length(autista) <= 150),
  note text not null default '' check (length(note) <= 1000),
  check (inizio < fine),
  check (num_nonnulls(struttura_id, mezzo_id) = 1)
);
create index if not exists prenotazioni_data on archivio_associazioni.prenotazioni (associazione_id, data);

alter table archivio_associazioni.mezzi enable row level security;
alter table archivio_associazioni.prenotazioni enable row level security;
revoke all on archivio_associazioni.mezzi, archivio_associazioni.prenotazioni from public, anon, authenticated;

create or replace function public.calendario(
  p_codice text, p_azione text, p_dati jsonb default '{}'::jsonb
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v bigint;
  v_id bigint;
  v_struttura bigint;
  v_mezzo bigint;
  v_data date;
  v_inizio time;
  v_fine time;
begin
  select a.id into v
  from archivio_associazioni.associazioni a
  join archivio_associazioni.amministratori m on m.associazione_id = a.id
  where a.codice = p_codice and m.user_id = auth.uid();
  if v is null then
    raise exception 'Accesso non autorizzato' using errcode = '42501';
  end if;
  v_id := nullif(p_dati->>'id', '')::bigint;

  if p_azione = 'elenco' then
    return jsonb_build_object(
      'strutture', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'nome', nome) order by nome, id), '[]'::jsonb)
                    from archivio_associazioni.strutture where associazione_id = v),
      'mezzi', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'nome', nome, 'targa', targa, 'posti', posti, 'note', note) order by nome, id), '[]'::jsonb)
                from archivio_associazioni.mezzi where associazione_id = v),
      'squadre', (select coalesce(jsonb_agg(nome order by nome), '[]'::jsonb)
                  from archivio_associazioni.squadre where associazione_id = v),
      'piano', (select coalesce(jsonb_agg(jsonb_build_object('giorno', giorno, 'inizio', to_char(inizio, 'HH24:MI'),
                  'fine', to_char(fine, 'HH24:MI'), 'squadra', squadra, 'struttura', struttura)), '[]'::jsonb)
                from archivio_associazioni.piano_settimanale where associazione_id = v),
      'prenotazioni', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'struttura_id', struttura_id, 'mezzo_id', mezzo_id,
                  'data', data, 'inizio', to_char(inizio, 'HH24:MI'), 'fine', to_char(fine, 'HH24:MI'),
                  'titolo', titolo, 'autista', autista, 'note', note) order by data, inizio, id), '[]'::jsonb)
                from archivio_associazioni.prenotazioni
                where associazione_id = v and data between (p_dati->>'da')::date and (p_dati->>'a')::date));

  elsif p_azione = 'salva' then
    v_struttura := nullif(p_dati->>'struttura_id', '')::bigint;
    v_mezzo := nullif(p_dati->>'mezzo_id', '')::bigint;
    v_data := (p_dati->>'data')::date;
    v_inizio := (p_dati->>'inizio')::time;
    v_fine := (p_dati->>'fine')::time;
    if v_struttura is not null and not exists (select 1 from archivio_associazioni.strutture where id = v_struttura and associazione_id = v)
       or v_mezzo is not null and not exists (select 1 from archivio_associazioni.mezzi where id = v_mezzo and associazione_id = v) then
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
    if v_id is null then
      insert into archivio_associazioni.prenotazioni (associazione_id, struttura_id, mezzo_id, data, inizio, fine, titolo, autista, note)
      values (v, v_struttura, v_mezzo, v_data, v_inizio, v_fine, trim(p_dati->>'titolo'),
              coalesce(p_dati->>'autista', ''), coalesce(p_dati->>'note', ''));
    else
      update archivio_associazioni.prenotazioni
      set struttura_id = v_struttura, mezzo_id = v_mezzo, data = v_data, inizio = v_inizio, fine = v_fine,
          titolo = trim(p_dati->>'titolo'), autista = coalesce(p_dati->>'autista', ''), note = coalesce(p_dati->>'note', '')
      where id = v_id and associazione_id = v;
      if not found then raise exception 'Prenotazione non disponibile'; end if;
    end if;
  elsif p_azione = 'elimina' then
    delete from archivio_associazioni.prenotazioni where id = v_id and associazione_id = v;
    if not found then raise exception 'Prenotazione non disponibile'; end if;

  elsif p_azione = 'salva_mezzo' then
    if v_id is null then
      insert into archivio_associazioni.mezzi (associazione_id, nome, targa, posti, note)
      values (v, trim(p_dati->>'nome'), upper(trim(coalesce(p_dati->>'targa', ''))), (p_dati->>'posti')::smallint, coalesce(p_dati->>'note', ''));
    else
      update archivio_associazioni.mezzi
      set nome = trim(p_dati->>'nome'), targa = upper(trim(coalesce(p_dati->>'targa', ''))),
          posti = (p_dati->>'posti')::smallint, note = coalesce(p_dati->>'note', '')
      where id = v_id and associazione_id = v;
      if not found then raise exception 'Mezzo non disponibile'; end if;
    end if;
  elsif p_azione = 'elimina_mezzo' then
    delete from archivio_associazioni.mezzi where id = v_id and associazione_id = v;
    if not found then raise exception 'Mezzo non disponibile'; end if;
  else
    raise exception 'Operazione non valida';
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.calendario(text, text, jsonb) from public, anon, authenticated;
grant execute on function public.calendario(text, text, jsonb) to authenticated;
