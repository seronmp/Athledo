\set ON_ERROR_STOP on
begin;
insert into auth.users (id, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-0000000000c1','admin@s.test',now()),
  ('00000000-0000-0000-0000-0000000000c2','mamma@s.test',now()),
  ('00000000-0000-0000-0000-0000000000c3','estraneo@s.test',now());
insert into archivio_associazioni.associazioni (codice, nome) values ('s-a','A');
insert into archivio_associazioni.amministratori
  select id, '00000000-0000-0000-0000-0000000000c1' from archivio_associazioni.associazioni where codice='s-a';
insert into archivio_associazioni.squadre (associazione_id, nome)
  select id, 'U10' from archivio_associazioni.associazioni where codice='s-a';
insert into archivio_associazioni.atleti_portale (associazione_id, squadra_id, nome)
  select associazione_id, id, 'Kind' from archivio_associazioni.squadre where nome='U10' order by id desc limit 1;
insert into archivio_associazioni.genitori_atleti
  select associazione_id, '00000000-0000-0000-0000-0000000000c2', id from archivio_associazioni.atleti_portale where nome='Kind' order by id desc limit 1;

create function pg_temp.come(u text) returns void language sql as
$$ select set_config('request.uid', '00000000-0000-0000-0000-0000000000' || u, true)::void $$;
create function pg_temp.negato(sql text) returns void language plpgsql as $$
begin
  begin execute sql; exception when others then return; end;
  raise exception 'Doveva fallire: %', sql;
end $$;

set local role authenticated;
do $$
declare d jsonb; v_id bigint; v_pdf text := encode(convert_to('%PDF-1.0','utf8'),'base64');
begin
  perform pg_temp.come('c2');
  v_id := (public.scheda_figlio('s-a','elenco')->'figli'->0->>'id')::bigint;
  perform public.scheda_figlio('s-a','salva',jsonb_build_object('atleta_id',v_id,'data_nascita','2017-03-01','telefono','123'));
  perform pg_temp.negato(format('select public.scheda_figlio(''s-a'',''salva'',''{"atleta_id":%s,"data_nascita":"2099-01-01"}'')', v_id));
  perform pg_temp.negato(format('select public.scheda_figlio(''s-a'',''certificato'',''{"atleta_id":%s,"scadenza":"2027-06-01","pdf":"%s"}'')', v_id, v_pdf));
  perform pg_temp.negato('select public.scheda_figlio(''s-a'',''associazione'')');

  perform pg_temp.come('c3');
  if jsonb_array_length(public.scheda_figlio('s-a','elenco')->'figli') <> 0 then raise exception 'Estraneo vede figli'; end if;
  perform pg_temp.negato(format('select public.scheda_figlio(''s-a'',''salva'',''{"atleta_id":%s}'')', v_id));

  set local role postgres;
  update archivio_associazioni.associazioni set invio_attivo = true where codice='s-a';
  set local role authenticated;
  perform pg_temp.come('c2');
  perform public.scheda_figlio('s-a','certificato',jsonb_build_object('atleta_id',v_id,'scadenza','2027-06-01','pdf',v_pdf));
  d := public.scheda_figlio('s-a','elenco')->'figli'->0;
  if d->>'telefono' <> '123' or d->'certificato'->>'scadenza' <> '2027-06-01' then raise exception 'Scheda errata: %', d; end if;

  perform pg_temp.come('c1');
  if public.scheda_figlio('s-a','associazione')->0->>'data_nascita' <> '2017-03-01' then raise exception 'Admin non vede'; end if;
  if not exists (select 1 from public.elenco_certificati_associazione('s-a') where atleta = 'Kind') then
    raise exception 'Manca in archivio';
  end if;
  raise notice 'OK';
end $$;
rollback;
