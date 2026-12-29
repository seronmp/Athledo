-- Athledo: Mitglieder per CSV importieren und Mitgliederkarte (E-Mail, Trikotnummer, Attest).
-- Nach sektionen-rechte.sql ausführen. Rieseguibile / mehrfach ausführbar.
alter table archivio_associazioni.dati_atleti
  add column if not exists email text not null default '' check (length(email) <= 200),
  add column if not exists numero_maglia text not null default '' check (length(numero_maglia) <= 10);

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
  v_riga record;
  v_nome text;
  v_team text;
  v_mail text;
  v_nascita date;
  v_scadenza date;
  v_pdf bytea;
  v_nuovi int := 0;
  v_presenti int := 0;
  v_saltati int := 0;
  v_squadre_nuove int := 0;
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
        'scheda', case when v_admin then jsonb_build_object('email', coalesce(d.email, ''),
          'numero_maglia', coalesce(d.numero_maglia, ''), 'data_nascita', d.data_nascita,
          'indirizzo', coalesce(d.indirizzo, ''), 'telefono', coalesce(d.telefono, ''),
          'contatto_emergenza', coalesce(d.contatto_emergenza, '')) end,
        'certificati', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'scadenza', c.scadenza) order by c.scadenza desc)
          from archivio_associazioni.certificati c where c.atleta_id = a.id and c.associazione_id = v_ass), '[]')) order by a.nome)
      from archivio_associazioni.atleti_portale a
      left join archivio_associazioni.dati_atleti d on d.atleta_id = a.id
      cross join lateral (select i.squadra_id as haupt from archivio_associazioni.iscrizioni i
        where i.atleta_id = a.id and i.squadra_id = any(v_meine)
        order by (i.squadra_id = a.squadra_id) desc, i.squadra_id limit 1) h
      where a.associazione_id = v_ass), '[]');
  end if;

  if p_azione = 'importa' then
    if not v_admin then raise exception 'Accesso non autorizzato' using errcode = '42501'; end if;
    if jsonb_typeof(p_dati->'righe') is distinct from 'array' or jsonb_array_length(p_dati->'righe') > 1000 then
      raise exception 'Dati non validi';
    end if;
    for v_riga in select value as r from jsonb_array_elements(p_dati->'righe') loop
      v_nome := trim(coalesce(v_riga.r->>'nome', ''));
      v_team := trim(coalesce(v_riga.r->>'squadra', ''));
      v_mail := lower(trim(coalesce(v_riga.r->>'email', '')));
      if length(v_nome) not between 1 and 150 or length(v_team) not between 1 and 150 or length(v_mail) > 200
          or (v_mail <> '' and v_mail !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$') then
        v_saltati := v_saltati + 1; continue;
      end if;
      v_squadra := null;
      select id into v_squadra from archivio_associazioni.squadre
        where associazione_id = v_ass and lower(trim(nome)) = lower(v_team) order by id limit 1;
      if v_squadra is null then
        if not coalesce((p_dati->>'crea_squadre')::boolean, false) then v_saltati := v_saltati + 1; continue; end if;
        insert into archivio_associazioni.squadre (associazione_id, nome) values (v_ass, v_team) returning id into v_squadra;
        v_squadre_nuove := v_squadre_nuove + 1;
      end if;
      v_atleta := null;
      select a.id into v_atleta from archivio_associazioni.atleti_portale a
        join archivio_associazioni.iscrizioni i on i.atleta_id = a.id and i.squadra_id = v_squadra
        where a.associazione_id = v_ass and lower(trim(a.nome)) = lower(v_nome) order by a.id limit 1;
      if v_atleta is null then
        insert into archivio_associazioni.atleti_portale (associazione_id, squadra_id, nome)
        values (v_ass, v_squadra, v_nome) returning id into v_atleta;
        v_nuovi := v_nuovi + 1;
      else
        v_presenti := v_presenti + 1;
      end if;
      -- Eine bereits gespeicherte E-Mail wird nicht überschrieben.
      if v_mail <> '' then
        insert into archivio_associazioni.dati_atleti (atleta_id, associazione_id, email)
        values (v_atleta, v_ass, v_mail)
        on conflict (atleta_id) do update set email = excluded.email, aggiornato_il = now()
          where archivio_associazioni.dati_atleti.email = '';
      end if;
    end loop;
    return jsonb_build_object('nuovi', v_nuovi, 'presenti', v_presenti, 'saltati', v_saltati, 'squadre_nuove', v_squadre_nuove);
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
  elsif p_azione = 'scheda' then
    if not v_admin then raise exception 'Accesso non autorizzato' using errcode = '42501'; end if;
    v_nascita := nullif(p_dati->>'data_nascita', '')::date;
    v_mail := lower(trim(coalesce(p_dati->>'email', '')));
    if v_nascita is not null and (v_nascita < date '1900-01-01' or v_nascita > current_date)
        or (v_mail <> '' and v_mail !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$') then
      raise exception 'Dati non validi';
    end if;
    insert into archivio_associazioni.dati_atleti (atleta_id, associazione_id, email, numero_maglia, taglia, taglia_pantaloni,
      ordine_consegnato, ordine_pagato, data_nascita, indirizzo, telefono, contatto_emergenza)
    values (v_atleta, v_ass, v_mail, trim(coalesce(p_dati->>'numero_maglia', '')), trim(coalesce(p_dati->>'taglia', '')),
      trim(coalesce(p_dati->>'taglia_pantaloni', '')), coalesce((p_dati->>'ordine_consegnato')::boolean, false),
      coalesce((p_dati->>'ordine_pagato')::boolean, false), v_nascita, trim(coalesce(p_dati->>'indirizzo', '')),
      trim(coalesce(p_dati->>'telefono', '')), trim(coalesce(p_dati->>'contatto_emergenza', '')))
    on conflict (atleta_id) do update set email = excluded.email, numero_maglia = excluded.numero_maglia,
      taglia = excluded.taglia, taglia_pantaloni = excluded.taglia_pantaloni,
      ordine_consegnato = excluded.ordine_consegnato, ordine_pagato = excluded.ordine_pagato,
      data_nascita = excluded.data_nascita, indirizzo = excluded.indirizzo, telefono = excluded.telefono,
      contatto_emergenza = excluded.contatto_emergenza, aggiornato_il = now();
  elsif p_azione = 'carica_certificato' then
    if not v_admin then raise exception 'Accesso non autorizzato' using errcode = '42501'; end if;
    v_scadenza := nullif(p_dati->>'scadenza', '')::date;
    if v_scadenza is null or coalesce(length(p_dati->>'pdf'), 0) not between 1 and 6990508 then
      raise exception 'Dati non validi';
    end if;
    v_pdf := decode(p_dati->>'pdf', 'base64');
    if octet_length(v_pdf) > 5242880 or substring(v_pdf from 1 for 5) != decode('255044462d', 'hex') then
      raise exception 'Il documento deve essere un PDF di massimo 5 MB';
    end if;
    select coalesce(nullif((select email from archivio_associazioni.dati_atleti where atleta_id = v_atleta), ''),
      (select email from auth.users where id = auth.uid())) into v_mail;
    insert into archivio_associazioni.certificati (associazione_id, atleta_id, atleta, genitore, email, scadenza, pdf)
    select v_ass, a.id, a.nome, 'Verein', v_mail, v_scadenza, v_pdf
    from archivio_associazioni.atleti_portale a where a.id = v_atleta;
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

revoke all on function public.gestione_atleti(text, text, jsonb) from public, anon, authenticated;
grant execute on function public.gestione_atleti(text, text, jsonb) to authenticated;
