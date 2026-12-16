-- Eseguire dopo associazioni.sql; non esporre lo schema privato tramite le API.
create table if not exists archivio_associazioni.piano_settimanale (
  id bigint generated always as identity primary key,
  associazione_id bigint not null references archivio_associazioni.associazioni(id) on delete cascade,
  giorno smallint not null check (giorno between 1 and 7),
  inizio time not null,
  fine time not null,
  squadra text not null check (length(trim(squadra)) between 1 and 150),
  struttura text not null check (length(trim(struttura)) between 1 and 150),
  check (inizio < fine)
);

alter table archivio_associazioni.piano_settimanale enable row level security;
revoke all on archivio_associazioni.piano_settimanale from public, anon, authenticated;

create or replace function public.piano_settimanale(
  p_codice text, p_azione text, p_dati jsonb default '{}'::jsonb
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_associazione bigint;
  v_id bigint;
  v_elenco jsonb;
begin
  select a.id into v_associazione
  from archivio_associazioni.associazioni a
  join archivio_associazioni.amministratori m on m.associazione_id = a.id
  where a.codice = p_codice and m.user_id = auth.uid();
  if v_associazione is null then
    raise exception 'Accesso non autorizzato' using errcode = '42501';
  end if;

  if p_azione = 'elenco' then
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', p.id, 'giorno', p.giorno,
      'inizio', to_char(p.inizio, 'HH24:MI'), 'fine', to_char(p.fine, 'HH24:MI'),
      'squadra', p.squadra, 'struttura', p.struttura
    ) order by p.giorno, p.inizio, p.id), '[]'::jsonb)
    into v_elenco from archivio_associazioni.piano_settimanale p
    where p.associazione_id = v_associazione;
    return v_elenco;
  elsif p_azione = 'salva' then
    v_id := nullif(p_dati->>'id', '')::bigint;
    if v_id is null then
      insert into archivio_associazioni.piano_settimanale
        (associazione_id, giorno, inizio, fine, squadra, struttura)
      values (v_associazione, (p_dati->>'giorno')::smallint,
        (p_dati->>'inizio')::time, (p_dati->>'fine')::time,
        trim(p_dati->>'squadra'), trim(p_dati->>'struttura'));
    else
      update archivio_associazioni.piano_settimanale
      set giorno = (p_dati->>'giorno')::smallint,
          inizio = (p_dati->>'inizio')::time, fine = (p_dati->>'fine')::time,
          squadra = trim(p_dati->>'squadra'), struttura = trim(p_dati->>'struttura')
      where id = v_id and associazione_id = v_associazione;
      if not found then raise exception 'Allenamento non disponibile'; end if;
    end if;
  elsif p_azione = 'elimina' then
    delete from archivio_associazioni.piano_settimanale
    where id = (p_dati->>'id')::bigint and associazione_id = v_associazione;
    if not found then raise exception 'Allenamento non disponibile'; end if;
  else
    raise exception 'Operazione non valida';
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.piano_settimanale(text, text, jsonb) from public, anon, authenticated;
grant execute on function public.piano_settimanale(text, text, jsonb) to authenticated;
