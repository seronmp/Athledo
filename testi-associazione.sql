-- Dati e testi propri di ogni associazione. Eseguire dopo associazioni.sql. Rieseguibile.
create table if not exists archivio_associazioni.testi_associazione (
  associazione_id bigint primary key references archivio_associazioni.associazioni(id) on delete cascade,
  dati jsonb not null default '{}',
  aggiornato_il timestamptz not null default now()
);
alter table archivio_associazioni.testi_associazione enable row level security;
revoke all on archivio_associazioni.testi_associazione from public, anon, authenticated;

-- Pubblico: sono le informazioni che l'associazione deve mostrare a tutti.
create or replace function public.testi_associazione(p_codice text)
returns jsonb language sql stable security definer set search_path = ''
as $$
  select coalesce(t.dati, '{}'::jsonb) || jsonb_build_object('codice', a.codice,
    'nome', coalesce(nullif(t.dati->>'nome', ''), a.nome))
  from archivio_associazioni.associazioni a
  left join archivio_associazioni.testi_associazione t on t.associazione_id = a.id
  where a.codice = p_codice;
$$;

-- Scrittura solo per gli amministratori dell'associazione.
create or replace function public.salva_testi_associazione(p_codice text, p_dati jsonb)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  v_ass bigint;
  v_dati jsonb;
begin
  select a.id into v_ass from archivio_associazioni.associazioni a
    join archivio_associazioni.amministratori m on m.associazione_id = a.id
    where a.codice = p_codice and m.user_id = auth.uid();
  if v_ass is null then raise exception 'Accesso non autorizzato'; end if;
  -- Solo i campi previsti, come testo, con lunghezza limitata.
  select coalesce(jsonb_object_agg(k, left(trim(p_dati->>k), case when k ~ '_(de|it)$' then 20000 else 300 end)), '{}')
    into v_dati
    from unnest(array['nome','indirizzo','codice_fiscale','email','pec','rappresentante',
      'privacy_de','privacy_it','quote_de','quote_it']) k
    where coalesce(trim(p_dati->>k), '') <> '';
  insert into archivio_associazioni.testi_associazione (associazione_id, dati) values (v_ass, v_dati)
    on conflict (associazione_id) do update set dati = excluded.dati, aggiornato_il = now();
end;
$$;

revoke all on function public.testi_associazione(text) from public, anon, authenticated;
revoke all on function public.salva_testi_associazione(text, jsonb) from public, anon, authenticated;
grant execute on function public.testi_associazione(text) to anon, authenticated;
grant execute on function public.salva_testi_associazione(text, jsonb) to authenticated;
