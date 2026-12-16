-- Eseguire dopo associazioni.sql; non esporre lo schema privato tramite le API.
create table if not exists archivio_associazioni.strutture (
  id bigint generated always as identity primary key,
  associazione_id bigint not null references archivio_associazioni.associazioni(id) on delete cascade,
  nome text not null check (length(trim(nome)) between 1 and 150),
  tipo text not null check (tipo in ('summer', 'winter')),
  note text not null default '' check (length(note) <= 1000)
);

alter table archivio_associazioni.strutture enable row level security;
revoke all on archivio_associazioni.strutture from public, anon, authenticated;

create or replace function public.strutture_associazione(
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
      'id', s.id, 'nome', s.nome, 'tipo', s.tipo, 'note', s.note
    ) order by s.nome, s.id), '[]'::jsonb)
    into v_elenco from archivio_associazioni.strutture s
    where s.associazione_id = v_associazione;
    return v_elenco;
  elsif p_azione = 'salva' then
    v_id := nullif(p_dati->>'id', '')::bigint;
    if v_id is null then
      insert into archivio_associazioni.strutture (associazione_id, nome, tipo, note)
      values (v_associazione, trim(p_dati->>'nome'), p_dati->>'tipo', coalesce(p_dati->>'note', ''));
    else
      update archivio_associazioni.strutture
      set nome = trim(p_dati->>'nome'), tipo = p_dati->>'tipo', note = coalesce(p_dati->>'note', '')
      where id = v_id and associazione_id = v_associazione;
      if not found then raise exception 'Struttura non disponibile'; end if;
    end if;
  elsif p_azione = 'elimina' then
    delete from archivio_associazioni.strutture
    where id = (p_dati->>'id')::bigint and associazione_id = v_associazione;
    if not found then raise exception 'Struttura non disponibile'; end if;
  else
    raise exception 'Operazione non valida';
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.strutture_associazione(text, text, jsonb) from public, anon, authenticated;
grant execute on function public.strutture_associazione(text, text, jsonb) to authenticated;
