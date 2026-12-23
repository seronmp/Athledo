-- Scheda del figlio nel portale famiglie: dati e certificato medico caricati dal genitore approvato.
-- Eseguire dopo associazioni.sql e portale-famiglie.sql. Si può rieseguire.
create table if not exists archivio_associazioni.dati_atleti (
  atleta_id bigint primary key,
  associazione_id bigint not null,
  data_nascita date,
  indirizzo text not null default '' check (length(indirizzo) <= 300),
  telefono text not null default '' check (length(telefono) <= 50),
  contatto_emergenza text not null default '' check (length(contatto_emergenza) <= 200),
  taglia text not null default '' check (length(taglia) <= 20),
  aggiornato_il timestamptz not null default now(),
  foreign key (atleta_id, associazione_id)
    references archivio_associazioni.atleti_portale(id, associazione_id) on delete cascade
);

alter table archivio_associazioni.dati_atleti
  add column if not exists taglia_pantaloni text not null default '' check (length(taglia_pantaloni) <= 20),
  add column if not exists ordine_consegnato boolean not null default false,
  add column if not exists ordine_pagato boolean not null default false;

alter table archivio_associazioni.certificati add column if not exists atleta_id bigint
  references archivio_associazioni.atleti_portale(id) on delete set null;

revoke all on all tables in schema archivio_associazioni from public, anon, authenticated;

create or replace function public.scheda_figlio(
  p_codice text, p_azione text, p_dati jsonb default '{}'::jsonb
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_ass bigint;
  v_attivo boolean;
  v_atleta bigint;
  v_nome text;
  v_email text;
  v_nascita date;
  v_scadenza date;
  v_pdf bytea;
begin
  select id, invio_attivo into v_ass, v_attivo
  from archivio_associazioni.associazioni where codice = p_codice;
  if auth.uid() is null or v_ass is null then raise exception 'Accesso non autorizzato'; end if;

  -- Elenco per l'amministratore dell'associazione (non per allenatori o responsabili di sezione).
  if p_azione = 'associazione' then
    if not exists (select 1 from archivio_associazioni.amministratori
        where associazione_id = v_ass and user_id = auth.uid()) then
      raise exception 'Accesso non autorizzato';
    end if;
    return coalesce((select jsonb_agg(jsonb_build_object('nome', a.nome, 'squadra', s.nome,
        'data_nascita', d.data_nascita, 'indirizzo', d.indirizzo, 'telefono', d.telefono,
        'contatto_emergenza', d.contatto_emergenza, 'taglia', d.taglia) order by s.nome, a.nome)
      from archivio_associazioni.dati_atleti d
      join archivio_associazioni.atleti_portale a on a.id = d.atleta_id
      join archivio_associazioni.squadre s on s.id = a.squadra_id
      where d.associazione_id = v_ass), '[]');
  end if;

  if p_azione = 'elenco' then
    return jsonb_build_object('invio_attivo', v_attivo, 'figli', coalesce((
      select jsonb_agg(jsonb_build_object('id', a.id, 'nome', a.nome, 'squadra', (
          select string_agg(z.nome, ', ' order by z.nome) from archivio_associazioni.iscrizioni i
          join archivio_associazioni.squadre z on z.id = i.squadra_id where i.atleta_id = a.id),
        'taglia_pantaloni', coalesce(d.taglia_pantaloni, ''),
        'ordine_consegnato', coalesce(d.ordine_consegnato, false), 'ordine_pagato', coalesce(d.ordine_pagato, false),
        'data_nascita', d.data_nascita, 'indirizzo', coalesce(d.indirizzo, ''),
        'telefono', coalesce(d.telefono, ''), 'contatto_emergenza', coalesce(d.contatto_emergenza, ''),
        'taglia', coalesce(d.taglia, ''),
        'certificato', (select jsonb_build_object('scadenza', c.scadenza, 'caricato_il', c.creato_il)
          from archivio_associazioni.certificati c where c.atleta_id = a.id
          order by c.scadenza desc, c.id desc limit 1)) order by a.nome)
      from archivio_associazioni.genitori_atleti g
      join archivio_associazioni.atleti_portale a on a.id = g.atleta_id
      left join archivio_associazioni.dati_atleti d on d.atleta_id = a.id
      where g.user_id = auth.uid() and g.associazione_id = v_ass), '[]'));
  end if;

  select a.id, a.nome into v_atleta, v_nome
  from archivio_associazioni.genitori_atleti g
  join archivio_associazioni.atleti_portale a on a.id = g.atleta_id
  where g.user_id = auth.uid() and g.associazione_id = v_ass and a.id = (p_dati->>'atleta_id')::bigint;
  if v_atleta is null then raise exception 'Accesso non autorizzato'; end if;

  if p_azione = 'salva' then
    v_nascita := nullif(p_dati->>'data_nascita', '')::date;
    if v_nascita is not null and (v_nascita < date '1900-01-01' or v_nascita > current_date) then
      raise exception 'Dati non validi';
    end if;
    insert into archivio_associazioni.dati_atleti
      (atleta_id, associazione_id, data_nascita, indirizzo, telefono, contatto_emergenza, taglia, taglia_pantaloni)
    values (v_atleta, v_ass, v_nascita, trim(coalesce(p_dati->>'indirizzo', '')),
      trim(coalesce(p_dati->>'telefono', '')), trim(coalesce(p_dati->>'contatto_emergenza', '')),
      trim(coalesce(p_dati->>'taglia', '')), trim(coalesce(p_dati->>'taglia_pantaloni', '')))
    on conflict (atleta_id) do update set data_nascita = excluded.data_nascita,
      indirizzo = excluded.indirizzo, telefono = excluded.telefono,
      contatto_emergenza = excluded.contatto_emergenza, taglia = excluded.taglia,
      taglia_pantaloni = excluded.taglia_pantaloni, aggiornato_il = now();
  elsif p_azione = 'certificato' then
    -- Stesso interruttore dell'invio pubblico: i dati sanitari si raccolgono solo se l'associazione lo attiva.
    if not v_attivo then raise exception 'Invio non disponibile'; end if;
    v_scadenza := (p_dati->>'scadenza')::date;
    if v_scadenza is null or coalesce(length(p_dati->>'pdf'), 0) not between 1 and 6990508 then
      raise exception 'Dati non validi';
    end if;
    v_pdf := decode(p_dati->>'pdf', 'base64');
    if octet_length(v_pdf) > 5242880 or substring(v_pdf from 1 for 5) != decode('255044462d', 'hex') then
      raise exception 'Il documento deve essere un PDF di massimo 5 MB';
    end if;
    if (select count(*) from archivio_associazioni.certificati
        where atleta_id = v_atleta and creato_il > now() - interval '1 day') >= 5 then
      raise exception 'Troppi invii';
    end if;
    select email into v_email from auth.users where id = auth.uid();
    insert into archivio_associazioni.certificati
      (associazione_id, atleta_id, atleta, genitore, email, scadenza, pdf)
    values (v_ass, v_atleta, v_nome, v_email, v_email, v_scadenza, v_pdf);
  else
    raise exception 'Operazione non valida';
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.scheda_figlio(text, text, jsonb) from public, anon, authenticated;
grant execute on function public.scheda_figlio(text, text, jsonb) to authenticated;
