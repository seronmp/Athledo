-- Il portale usa lo stesso elenco di amministratori di associazioni.sql.
-- Non esporre lo schema archivio_associazioni tramite le API.
create table if not exists archivio_associazioni.squadre (
  id bigint generated always as identity primary key,
  associazione_id bigint not null references archivio_associazioni.associazioni(id) on delete cascade,
  nome text not null check (length(trim(nome)) between 1 and 150),
  unique (associazione_id, nome),
  unique (id, associazione_id)
);

create table if not exists archivio_associazioni.atleti_portale (
  id bigint generated always as identity primary key,
  associazione_id bigint not null references archivio_associazioni.associazioni(id) on delete cascade,
  squadra_id bigint not null,
  nome text not null check (length(trim(nome)) between 1 and 150),
  unique (id, associazione_id),
  foreign key (squadra_id, associazione_id)
    references archivio_associazioni.squadre(id, associazione_id)
);

create table if not exists archivio_associazioni.richieste_genitori (
  id bigint generated always as identity primary key,
  associazione_id bigint not null references archivio_associazioni.associazioni(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  nome_figlio text not null check (length(trim(nome_figlio)) between 1 and 150),
  stato text not null default 'pending' check (stato in ('pending', 'approved', 'rejected')),
  creato_il timestamptz not null default now()
);

create table if not exists archivio_associazioni.genitori_atleti (
  associazione_id bigint not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  atleta_id bigint not null,
  primary key (associazione_id, user_id, atleta_id),
  foreign key (atleta_id, associazione_id)
    references archivio_associazioni.atleti_portale(id, associazione_id) on delete cascade
);

create table if not exists archivio_associazioni.contenuti_squadra (
  id bigint generated always as identity primary key,
  associazione_id bigint not null,
  squadra_id bigint not null,
  tipo text not null check (tipo in ('message', 'event', 'match')),
  titolo text not null check (length(trim(titolo)) between 1 and 200),
  descrizione text not null default '' check (length(descrizione) <= 4000),
  inizio timestamptz,
  luogo text not null default '' check (length(luogo) <= 200),
  risultato text not null default '' check (length(risultato) <= 100),
  creato_il timestamptz not null default now(),
  unique (id, associazione_id),
  foreign key (squadra_id, associazione_id)
    references archivio_associazioni.squadre(id, associazione_id)
);

create table if not exists archivio_associazioni.convocazioni (
  associazione_id bigint not null,
  contenuto_id bigint not null,
  atleta_id bigint not null,
  primary key (contenuto_id, atleta_id),
  foreign key (contenuto_id, associazione_id)
    references archivio_associazioni.contenuti_squadra(id, associazione_id) on delete cascade,
  foreign key (atleta_id, associazione_id)
    references archivio_associazioni.atleti_portale(id, associazione_id) on delete cascade
);

create table if not exists archivio_associazioni.campi_atleti (
  id bigint generated always as identity primary key,
  associazione_id bigint not null references archivio_associazioni.associazioni(id) on delete cascade,
  chiave text not null check (chiave ~ '^[a-z0-9_]{1,60}$'),
  nome_it text not null check (length(trim(nome_it)) between 1 and 100),
  nome_de text not null default '' check (length(nome_de) <= 100),
  tipo text not null check (tipo in ('text', 'number', 'date', 'checkbox')),
  unique (associazione_id, chiave)
);

alter table archivio_associazioni.atleti_portale
  add column if not exists campi jsonb not null default '{}'::jsonb;

-- Squadre aggiuntive (per esempio Juniores e prima squadra). La squadra principale resta in atleti_portale.
create table if not exists archivio_associazioni.atleti_squadre (
  associazione_id bigint not null,
  atleta_id bigint not null,
  squadra_id bigint not null,
  primary key (atleta_id, squadra_id),
  foreign key (atleta_id, associazione_id)
    references archivio_associazioni.atleti_portale(id, associazione_id) on delete cascade,
  foreign key (squadra_id, associazione_id)
    references archivio_associazioni.squadre(id, associazione_id) on delete cascade
);

create or replace view archivio_associazioni.iscrizioni as
  select associazione_id, id as atleta_id, squadra_id from archivio_associazioni.atleti_portale
  union
  select associazione_id, atleta_id, squadra_id from archivio_associazioni.atleti_squadre;

revoke all on all tables in schema archivio_associazioni from public, anon, authenticated;

create or replace function public.portale_richiesta_figlio(p_codice text, p_nome text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare v_associazione bigint;
begin
  if auth.uid() is null then raise exception 'Accesso non autorizzato'; end if;
  select id into v_associazione from archivio_associazioni.associazioni where codice = p_codice;
  if v_associazione is null or p_nome is null or length(trim(p_nome)) not between 1 and 150 then
    raise exception 'Dati non validi';
  end if;
  insert into archivio_associazioni.richieste_genitori (associazione_id, user_id, nome_figlio)
  values (v_associazione, auth.uid(), trim(p_nome));
end;
$$;

create or replace function public.portale_genitore(p_codice text)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_associazione bigint;
  v_result jsonb;
begin
  if auth.uid() is null then raise exception 'Accesso non autorizzato'; end if;
  select id into v_associazione from archivio_associazioni.associazioni where codice = p_codice;
  if v_associazione is null then raise exception 'Associazione non disponibile'; end if;
  select jsonb_build_object(
    'figli', coalesce((
      select jsonb_agg(jsonb_build_object('id', a.id, 'nome', a.nome, 'squadra', (
        select string_agg(z.nome, ', ' order by z.nome) from archivio_associazioni.iscrizioni i
        join archivio_associazioni.squadre z on z.id = i.squadra_id where i.atleta_id = a.id)) order by a.nome)
      from archivio_associazioni.genitori_atleti g
      join archivio_associazioni.atleti_portale a on a.id = g.atleta_id and a.associazione_id = g.associazione_id
      where g.user_id = auth.uid() and g.associazione_id = v_associazione
    ), '[]'::jsonb),
    'richieste', coalesce((
      select jsonb_agg(jsonb_build_object('id', r.id, 'nome', r.nome_figlio, 'stato', r.stato) order by r.creato_il desc)
      from archivio_associazioni.richieste_genitori r
      where r.user_id = auth.uid() and r.associazione_id = v_associazione
    ), '[]'::jsonb),
    'contenuti', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', c.id, 'tipo', c.tipo, 'titolo', c.titolo, 'descrizione', c.descrizione,
        'inizio', c.inizio, 'luogo', c.luogo, 'risultato', c.risultato, 'squadra', s.nome,
        'convocati', coalesce((
          select jsonb_agg(a.nome order by a.nome)
          from archivio_associazioni.convocazioni v
          join archivio_associazioni.genitori_atleti g
            on g.atleta_id = v.atleta_id and g.associazione_id = v.associazione_id and g.user_id = auth.uid()
          join archivio_associazioni.atleti_portale a
            on a.id = v.atleta_id and a.associazione_id = v.associazione_id
          where v.contenuto_id = c.id and v.associazione_id = c.associazione_id
        ), '[]'::jsonb)
      ) order by c.inizio desc nulls first, c.creato_il desc)
      from archivio_associazioni.contenuti_squadra c
      join archivio_associazioni.squadre s on s.id = c.squadra_id and s.associazione_id = c.associazione_id
      where c.associazione_id = v_associazione and exists (
        select 1 from archivio_associazioni.genitori_atleti g
        join archivio_associazioni.iscrizioni i
          on i.atleta_id = g.atleta_id and i.associazione_id = g.associazione_id
        where g.user_id = auth.uid() and g.associazione_id = c.associazione_id and i.squadra_id = c.squadra_id
      )
    ), '[]'::jsonb)
  ) into v_result;
  return v_result;
end;
$$;

-- Il genitore toglie una propria richiesta inserita per errore (il collegamento approvato resta).
create or replace function public.portale_rimuovi_richiesta(p_codice text, p_id bigint)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  delete from archivio_associazioni.richieste_genitori r
  using archivio_associazioni.associazioni a
  where a.id = r.associazione_id and a.codice = p_codice and r.id = p_id and r.user_id = auth.uid();
  if not found then raise exception 'Richiesta non disponibile'; end if;
end;
$$;

revoke all on function public.portale_rimuovi_richiesta(text, bigint) from public, anon, authenticated;
grant execute on function public.portale_rimuovi_richiesta(text, bigint) to authenticated;
revoke all on function public.portale_richiesta_figlio(text, text) from public, anon, authenticated;
revoke all on function public.portale_genitore(text) from public, anon, authenticated;
grant execute on function public.portale_richiesta_figlio(text, text) to authenticated;
grant execute on function public.portale_genitore(text) to authenticated;

create or replace function public.portale_amministratore(
  p_codice text, p_azione text, p_dati jsonb default '{}'::jsonb
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_associazione bigint;
  v_squadra bigint;
  v_atleta bigint;
  v_contenuto bigint;
  v_chiave text;
  v_tipo text;
  v_richiesta archivio_associazioni.richieste_genitori%rowtype;
  v_result jsonb;
begin
  select a.id into v_associazione
  from archivio_associazioni.associazioni a
  join archivio_associazioni.amministratori m on m.associazione_id = a.id
  where a.codice = p_codice and m.user_id = auth.uid();
  if v_associazione is null then raise exception 'Accesso non autorizzato'; end if;

  if p_azione = 'elenco' then
    select jsonb_build_object(
      'squadre', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'nome', s.nome) order by s.nome)
        from archivio_associazioni.squadre s where s.associazione_id = v_associazione), '[]'::jsonb),
      'atleti', coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'nome', a.nome, 'squadra_id', a.squadra_id, 'campi', a.campi,
          'squadre_extra', coalesce((select jsonb_agg(x.squadra_id) from archivio_associazioni.atleti_squadre x
            where x.atleta_id = a.id), '[]'::jsonb)) order by a.nome)
        from archivio_associazioni.atleti_portale a where a.associazione_id = v_associazione), '[]'::jsonb),
      'campi', coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'chiave', f.chiave, 'nome_it', f.nome_it, 'nome_de', f.nome_de, 'tipo', f.tipo) order by f.id)
        from archivio_associazioni.campi_atleti f where f.associazione_id = v_associazione), '[]'::jsonb),
      'richieste', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'nome', r.nome_figlio, 'email', u.email) order by r.creato_il)
        from archivio_associazioni.richieste_genitori r join auth.users u on u.id = r.user_id
        where r.associazione_id = v_associazione and r.stato = 'pending'), '[]'::jsonb),
      'contenuti', coalesce((select jsonb_agg(jsonb_build_object(
        'id', c.id, 'squadra_id', c.squadra_id, 'tipo', c.tipo, 'titolo', c.titolo,
        'descrizione', c.descrizione, 'inizio', c.inizio, 'luogo', c.luogo, 'risultato', c.risultato,
        'convocati', coalesce((select jsonb_agg(v.atleta_id) from archivio_associazioni.convocazioni v
          where v.contenuto_id = c.id and v.associazione_id = c.associazione_id), '[]'::jsonb)
        ) order by c.creato_il desc)
        from archivio_associazioni.contenuti_squadra c where c.associazione_id = v_associazione), '[]'::jsonb)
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

revoke all on function public.portale_amministratore(text, text, jsonb) from public, anon, authenticated;
grant execute on function public.portale_amministratore(text, text, jsonb) to authenticated;
