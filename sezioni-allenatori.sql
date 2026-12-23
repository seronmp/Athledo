-- Sezioni (discipline), responsabili di sezione e scheda allenatori.
-- Eseguire dopo associazioni.sql e portale-famiglie.sql. Si può rieseguire.
create table if not exists archivio_associazioni.sezioni (
  id bigint generated always as identity primary key,
  associazione_id bigint not null references archivio_associazioni.associazioni(id) on delete cascade,
  nome text not null check (length(trim(nome)) between 1 and 100),
  unique (associazione_id, nome),
  unique (id, associazione_id)
);

alter table archivio_associazioni.squadre add column if not exists sezione_id bigint
  references archivio_associazioni.sezioni(id);

create table if not exists archivio_associazioni.responsabili_sezione (
  associazione_id bigint not null,
  sezione_id bigint not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  primary key (sezione_id, user_id),
  foreign key (sezione_id, associazione_id)
    references archivio_associazioni.sezioni(id, associazione_id) on delete cascade
);

create table if not exists archivio_associazioni.allenatori (
  id bigint generated always as identity primary key,
  associazione_id bigint not null references archivio_associazioni.associazioni(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  nome text not null check (length(trim(nome)) between 1 and 150),
  unique (id, associazione_id),
  unique (associazione_id, user_id)
);

create table if not exists archivio_associazioni.allenatori_squadre (
  associazione_id bigint not null,
  allenatore_id bigint not null,
  squadra_id bigint not null,
  primary key (allenatore_id, squadra_id),
  foreign key (allenatore_id, associazione_id)
    references archivio_associazioni.allenatori(id, associazione_id) on delete cascade,
  foreign key (squadra_id, associazione_id)
    references archivio_associazioni.squadre(id, associazione_id) on delete cascade
);

create table if not exists archivio_associazioni.allenamenti (
  id bigint generated always as identity primary key,
  associazione_id bigint not null,
  squadra_id bigint not null,
  data date not null,
  durata_minuti integer not null check (durata_minuti between 1 and 600),
  note text not null default '' check (length(note) <= 1000),
  versione integer not null default 1,
  unique (id, associazione_id),
  foreign key (squadra_id, associazione_id)
    references archivio_associazioni.squadre(id, associazione_id) on delete cascade
);

create table if not exists archivio_associazioni.presenze (
  associazione_id bigint not null,
  allenamento_id bigint not null,
  atleta_id bigint not null,
  stato text not null check (stato in ('presente', 'assente', 'giustificato')),
  primary key (allenamento_id, atleta_id),
  foreign key (allenamento_id, associazione_id)
    references archivio_associazioni.allenamenti(id, associazione_id) on delete cascade,
  foreign key (atleta_id, associazione_id)
    references archivio_associazioni.atleti_portale(id, associazione_id) on delete cascade
);

revoke all on all tables in schema archivio_associazioni from public, anon, authenticated;

-- Ruoli: admin (tutta l'associazione), sezione (le squadre delle proprie sezioni),
-- allenatore (solo le squadre assegnate).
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
