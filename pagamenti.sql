-- Quote associative e pagamenti con Stripe Connect.
-- Eseguire dopo associazioni.sql e portale-famiglie.sql. Non esporre lo schema archivio_associazioni tramite le API.
alter table archivio_associazioni.associazioni
  add column if not exists stripe_account_id text unique,
  add column if not exists stripe_pagamenti_attivi boolean not null default false;

create table if not exists archivio_associazioni.quote (
  id bigint generated always as identity primary key,
  associazione_id bigint not null references archivio_associazioni.associazioni(id) on delete cascade,
  titolo text not null check (length(trim(titolo)) between 1 and 200),
  importo_centesimi integer not null check (importo_centesimi between 100 and 1000000),
  scadenza date,
  creato_il timestamptz not null default now(),
  unique (id, associazione_id)
);

create table if not exists archivio_associazioni.quote_dovute (
  id bigint generated always as identity primary key,
  associazione_id bigint not null,
  quota_id bigint not null,
  atleta_id bigint not null,
  stato text not null default 'open' check (stato in ('open', 'paid')),
  metodo text check (metodo in ('stripe', 'manual')),
  stripe_session_id text,
  sessione_il timestamptz,
  pagato_il timestamptz,
  unique (quota_id, atleta_id),
  unique (id, associazione_id),
  foreign key (quota_id, associazione_id)
    references archivio_associazioni.quote(id, associazione_id) on delete cascade,
  foreign key (atleta_id, associazione_id)
    references archivio_associazioni.atleti_portale(id, associazione_id)
);

-- Iscrizione alla stagione: al pagamento l'atleta passa dalla squadra della quota a quella indicata.
alter table archivio_associazioni.quote
  add column if not exists squadra_id bigint references archivio_associazioni.squadre(id) on delete set null,
  add column if not exists squadra_dopo_id bigint references archivio_associazioni.squadre(id) on delete set null;

-- Link di pagamento Stripe mostrato ai genitori della quota. La conferma del pagamento resta manuale.
alter table archivio_associazioni.quote
  add column if not exists link_pagamento text
  check (link_pagamento ~ '^https://buy\.stripe\.com/[A-Za-z0-9_]+$');

create or replace function archivio_associazioni.assegna_squadra_dopo_pagamento()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_da bigint;
  v_a bigint;
begin
  select squadra_id, squadra_dopo_id into v_da, v_a
  from archivio_associazioni.quote where id = new.quota_id;
  if v_a is null then return new; end if;
  update archivio_associazioni.atleti_portale set squadra_id = v_a
  where id = new.atleta_id and squadra_id = v_da;
  if not found then
    delete from archivio_associazioni.atleti_squadre where atleta_id = new.atleta_id and squadra_id = v_da;
    insert into archivio_associazioni.atleti_squadre (associazione_id, atleta_id, squadra_id)
    select new.associazione_id, new.atleta_id, v_a
    where not exists (select 1 from archivio_associazioni.atleti_portale
      where id = new.atleta_id and squadra_id = v_a)
    on conflict do nothing;
  end if;
  delete from archivio_associazioni.atleti_squadre x using archivio_associazioni.atleti_portale a
  where x.atleta_id = new.atleta_id and a.id = x.atleta_id and x.squadra_id = a.squadra_id;
  return new;
end;
$$;

revoke all on function archivio_associazioni.assegna_squadra_dopo_pagamento() from public, anon, authenticated;

create or replace trigger assegna_squadra_dopo_pagamento
  after update of stato on archivio_associazioni.quote_dovute
  for each row when (old.stato = 'open' and new.stato = 'paid')
  execute function archivio_associazioni.assegna_squadra_dopo_pagamento();

revoke all on all tables in schema archivio_associazioni from public, anon, authenticated;

create or replace function public.pagamenti_amministratore(
  p_codice text, p_azione text, p_dati jsonb default '{}'::jsonb
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_associazione bigint;
  v_account text;
  v_attivo boolean;
  v_quota bigint;
  v_squadra bigint;
  v_dopo bigint;
  v_importo integer;
  v_righe integer;
  v_result jsonb;
begin
  select a.id, a.stripe_account_id, a.stripe_pagamenti_attivi
  into v_associazione, v_account, v_attivo
  from archivio_associazioni.associazioni a
  join archivio_associazioni.amministratori m on m.associazione_id = a.id
  where a.codice = p_codice and m.user_id = auth.uid();
  if v_associazione is null then raise exception 'Accesso non autorizzato'; end if;

  if p_azione = 'elenco' then
    select jsonb_build_object(
      'collegato', v_account is not null,
      'attivo', v_attivo,
      'quote', coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', q.id, 'titolo', q.titolo, 'importo_centesimi', q.importo_centesimi, 'scadenza', q.scadenza,
          'link', q.link_pagamento,
          'dovute', coalesce((
            select jsonb_agg(jsonb_build_object(
              'id', d.id, 'atleta', t.nome, 'stato', d.stato, 'metodo', d.metodo,
              'pagato_il', d.pagato_il, 'stripe_session_id', d.stripe_session_id
            ) order by t.nome)
            from archivio_associazioni.quote_dovute d
            join archivio_associazioni.atleti_portale t on t.id = d.atleta_id and t.associazione_id = d.associazione_id
            where d.quota_id = q.id and d.associazione_id = q.associazione_id
          ), '[]'::jsonb)
        ) order by q.creato_il desc)
        from archivio_associazioni.quote q where q.associazione_id = v_associazione
      ), '[]'::jsonb)
    ) into v_result;
    return v_result;
  elsif p_azione = 'quota' then
    v_squadra := (p_dati->>'squadra_id')::bigint;
    v_importo := (p_dati->>'importo_centesimi')::integer;
    v_dopo := nullif(p_dati->>'squadra_dopo_id', '')::bigint;
    if v_dopo is not null and not exists (select 1 from archivio_associazioni.squadre
        where id = v_dopo and associazione_id = v_associazione) then
      raise exception 'Squadra non disponibile';
    end if;
    insert into archivio_associazioni.quote
      (associazione_id, titolo, importo_centesimi, scadenza, squadra_id, squadra_dopo_id)
    values (v_associazione, trim(p_dati->>'titolo'), v_importo, nullif(p_dati->>'scadenza', '')::date,
      (select id from archivio_associazioni.squadre where id = v_squadra and associazione_id = v_associazione), v_dopo)
    returning id into v_quota;
    insert into archivio_associazioni.quote_dovute (associazione_id, quota_id, atleta_id)
    select v_associazione, v_quota, t.id
    from archivio_associazioni.atleti_portale t
    join archivio_associazioni.iscrizioni i on i.atleta_id = t.id
    where t.associazione_id = v_associazione and i.squadra_id = v_squadra;
    get diagnostics v_righe = row_count;
    if v_righe = 0 then raise exception 'Nessun atleta nella squadra'; end if;
  elsif p_azione = 'link' then
    update archivio_associazioni.quote set link_pagamento = nullif(trim(p_dati->>'link'), '')
    where id = (p_dati->>'id')::bigint and associazione_id = v_associazione;
    if not found then raise exception 'Quota non disponibile'; end if;
  elsif p_azione = 'segna_pagato' then
    update archivio_associazioni.quote_dovute
    set stato = 'paid', metodo = 'manual', pagato_il = now()
    where id = (p_dati->>'id')::bigint and associazione_id = v_associazione and stato = 'open';
    if not found then raise exception 'Quota non disponibile'; end if;
  elsif p_azione = 'elimina_quota' then
    v_quota := (p_dati->>'id')::bigint;
    -- Una sessione di pagamento aperta puo ancora concludersi: non si elimina finche e valida.
    if exists (
      select 1 from archivio_associazioni.quote_dovute d
      where d.quota_id = v_quota and d.associazione_id = v_associazione
        and (d.stato = 'paid' or d.sessione_il > now() - interval '25 hours')
    ) then raise exception 'Quota con pagamenti in corso o registrati'; end if;
    delete from archivio_associazioni.quote where id = v_quota and associazione_id = v_associazione;
    if not found then raise exception 'Quota non disponibile'; end if;
  else
    raise exception 'Operazione non valida';
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.pagamenti_genitore(p_codice text)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_associazione bigint;
  v_attivo boolean;
begin
  if auth.uid() is null then raise exception 'Accesso non autorizzato'; end if;
  select id, stripe_pagamenti_attivi into v_associazione, v_attivo
  from archivio_associazioni.associazioni where codice = p_codice;
  if v_associazione is null then raise exception 'Associazione non disponibile'; end if;
  return jsonb_build_object(
    'attivo', v_attivo,
    'dovute', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', d.id, 'titolo', q.titolo, 'importo_centesimi', q.importo_centesimi, 'scadenza', q.scadenza,
        'atleta', t.nome, 'stato', d.stato, 'pagato_il', d.pagato_il,
        'link', case when d.stato = 'open' then q.link_pagamento end
      ) order by (d.stato = 'paid'), q.scadenza nulls last, d.id)
      from archivio_associazioni.quote_dovute d
      join archivio_associazioni.quote q on q.id = d.quota_id and q.associazione_id = d.associazione_id
      join archivio_associazioni.atleti_portale t on t.id = d.atleta_id and t.associazione_id = d.associazione_id
      join archivio_associazioni.genitori_atleti g
        on g.atleta_id = d.atleta_id and g.associazione_id = d.associazione_id and g.user_id = auth.uid()
      where d.associazione_id = v_associazione
    ), '[]'::jsonb)
  );
end;
$$;

-- Usata solo dalle Edge Functions (service role): l'utente e verificato da Supabase Auth e passato esplicitamente.
create or replace function public.pagamenti_interno(
  p_azione text, p_utente uuid, p_dati jsonb default '{}'::jsonb
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_ass archivio_associazioni.associazioni%rowtype;
  v_result jsonb;
begin
  if p_azione in ('admin_account', 'salva_account', 'aggiorna_attivo') then
    select a.* into v_ass
    from archivio_associazioni.associazioni a
    join archivio_associazioni.amministratori m on m.associazione_id = a.id
    where a.codice = p_dati->>'codice' and m.user_id = p_utente;
    if not found then raise exception 'Accesso non autorizzato'; end if;
    if p_azione = 'salva_account' then
      update archivio_associazioni.associazioni
      set stripe_account_id = p_dati->>'stripe_account_id', stripe_pagamenti_attivi = false
      where id = v_ass.id and stripe_account_id is null;
    elsif p_azione = 'aggiorna_attivo' then
      update archivio_associazioni.associazioni
      set stripe_pagamenti_attivi = (p_dati->>'attivo')::boolean where id = v_ass.id;
    end if;
    return jsonb_build_object('stripe_account_id', v_ass.stripe_account_id, 'nome', v_ass.nome);
  elsif p_azione = 'checkout_dati' then
    select jsonb_build_object(
      'dovuto_id', d.id, 'titolo', q.titolo, 'importo_centesimi', q.importo_centesimi,
      'atleta', t.nome, 'stripe_account_id', a.stripe_account_id, 'attivo', a.stripe_pagamenti_attivi
    ) into v_result
    from archivio_associazioni.quote_dovute d
    join archivio_associazioni.quote q on q.id = d.quota_id and q.associazione_id = d.associazione_id
    join archivio_associazioni.atleti_portale t on t.id = d.atleta_id and t.associazione_id = d.associazione_id
    join archivio_associazioni.associazioni a on a.id = d.associazione_id
    join archivio_associazioni.genitori_atleti g
      on g.atleta_id = d.atleta_id and g.associazione_id = d.associazione_id and g.user_id = p_utente
    where d.id = (p_dati->>'dovuto_id')::bigint and a.codice = p_dati->>'codice' and d.stato = 'open';
    if v_result is null then raise exception 'Quota non disponibile'; end if;
    return v_result;
  elsif p_azione = 'salva_sessione' then
    update archivio_associazioni.quote_dovute
    set stripe_session_id = p_dati->>'session_id', sessione_il = now()
    where id = (p_dati->>'dovuto_id')::bigint and stato = 'open';
  elsif p_azione = 'pagato_stripe' then
    -- Idempotente: gli eventi Stripe possono arrivare piu volte. L'importo deve coincidere con la quota.
    update archivio_associazioni.quote_dovute d
    set stato = 'paid', metodo = 'stripe', pagato_il = now(), stripe_session_id = p_dati->>'session_id'
    from archivio_associazioni.quote q
    where d.id = (p_dati->>'dovuto_id')::bigint and d.stato = 'open'
      and q.id = d.quota_id and q.associazione_id = d.associazione_id
      and q.importo_centesimi = (p_dati->>'importo_centesimi')::integer;
  else
    raise exception 'Operazione non valida';
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.pagamenti_amministratore(text, text, jsonb) from public, anon, authenticated;
revoke all on function public.pagamenti_genitore(text) from public, anon, authenticated;
revoke all on function public.pagamenti_interno(text, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.pagamenti_amministratore(text, text, jsonb) to authenticated;
grant execute on function public.pagamenti_genitore(text) to authenticated;
grant execute on function public.pagamenti_interno(text, uuid, jsonb) to service_role;
