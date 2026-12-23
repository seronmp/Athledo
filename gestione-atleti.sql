-- Gestione atleti per l'amministratore: squadre, taglie, ordine, correzione di inserimenti errati.
-- Eseguire dopo portale-famiglie.sql, pagamenti.sql e scheda-figlio.sql. Si può rieseguire.
create or replace function public.gestione_atleti(
  p_codice text, p_azione text, p_dati jsonb default '{}'::jsonb
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_ass bigint;
  v_atleta bigint;
  v_squadra bigint;
  v_extra bigint;
begin
  select a.id into v_ass from archivio_associazioni.associazioni a
  join archivio_associazioni.amministratori m on m.associazione_id = a.id
  where a.codice = p_codice and m.user_id = auth.uid();
  if v_ass is null then raise exception 'Accesso non autorizzato'; end if;

  if p_azione = 'elenco' then
    return coalesce((select jsonb_agg(jsonb_build_object(
        'id', a.id, 'nome', a.nome, 'squadra_id', a.squadra_id,
        'squadre_extra', coalesce((select jsonb_agg(x.squadra_id) from archivio_associazioni.atleti_squadre x
          where x.atleta_id = a.id), '[]'),
        'taglia', coalesce(d.taglia, ''), 'taglia_pantaloni', coalesce(d.taglia_pantaloni, ''),
        'ordine_consegnato', coalesce(d.ordine_consegnato, false), 'ordine_pagato', coalesce(d.ordine_pagato, false),
        'genitori', coalesce((select jsonb_agg(jsonb_build_object('user_id', g.user_id, 'email', u.email))
          from archivio_associazioni.genitori_atleti g join auth.users u on u.id = g.user_id
          where g.atleta_id = a.id), '[]'),
        'certificati', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'scadenza', c.scadenza) order by c.scadenza desc)
          from archivio_associazioni.certificati c where c.atleta_id = a.id and c.associazione_id = v_ass), '[]')) order by a.nome)
      from archivio_associazioni.atleti_portale a
      left join archivio_associazioni.dati_atleti d on d.atleta_id = a.id
      where a.associazione_id = v_ass), '[]');
  end if;

  select id into v_atleta from archivio_associazioni.atleti_portale
  where id = (p_dati->>'atleta_id')::bigint and associazione_id = v_ass for update;
  if v_atleta is null then raise exception 'Atleta non disponibile'; end if;

  if p_azione = 'salva' then
    v_squadra := (p_dati->>'squadra_id')::bigint;
    update archivio_associazioni.atleti_portale set nome = trim(p_dati->>'nome'), squadra_id = v_squadra
    where id = v_atleta;
    delete from archivio_associazioni.atleti_squadre where atleta_id = v_atleta;
    for v_extra in select value::bigint from jsonb_array_elements_text(coalesce(p_dati->'squadre_extra', '[]')) loop
      if v_extra <> v_squadra then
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

revoke all on function public.gestione_atleti(text, text, jsonb) from public, anon, authenticated;
grant execute on function public.gestione_atleti(text, text, jsonb) to authenticated;
