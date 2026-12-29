\set ON_ERROR_STOP on
begin;
insert into auth.users (id, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-0000000000e1','admin@m.test',now()),
  ('00000000-0000-0000-0000-0000000000e2','fremd@m.test',now());
insert into archivio_associazioni.associazioni (codice, nome) values ('m-a','M');
insert into archivio_associazioni.amministratori
  select id, '00000000-0000-0000-0000-0000000000e1' from archivio_associazioni.associazioni where codice='m-a';
set local role authenticated;
do $$
declare r jsonb; d jsonb; kid bigint;
  righe jsonb := '[{"nome":"Max","squadra":"U10","email":"Papa@M.test"},{"nome":"Anna","squadra":"U12"},{"nome":"","squadra":"U10"},{"nome":"Bad","squadra":"U10","email":"x"}]';
begin
  perform set_config('request.uid','00000000-0000-0000-0000-0000000000e1',true);
  r := public.gestione_atleti('m-a','importa',jsonb_build_object('righe',righe));
  assert (r->>'nuovi')::int = 0 and (r->>'saltati')::int = 4, 'without teams nothing is created';
  r := public.gestione_atleti('m-a','importa',jsonb_build_object('righe',righe,'crea_squadre',true));
  assert (r->>'nuovi')::int = 2 and (r->>'saltati')::int = 2 and (r->>'squadre_nuove')::int = 2, r::text;
  r := public.gestione_atleti('m-a','importa',jsonb_build_object('righe','[{"nome":" max ","squadra":"u10","email":"neu@m.test"}]'::jsonb));
  assert (r->>'presenti')::int = 1 and (r->>'nuovi')::int = 0, 'duplicates are skipped';
  d := public.gestione_atleti('m-a','elenco');
  select (x->>'id')::bigint into kid from jsonb_array_elements(d) x where x->>'nome'='Max';
  assert (select x->'scheda'->>'email' from jsonb_array_elements(d) x where x->>'nome'='Max') = 'papa@m.test', 'stored email is kept';

  perform public.gestione_atleti('m-a','scheda',jsonb_build_object('atleta_id',kid,'email','papa@m.test','numero_maglia','7','taglia','128','data_nascita','2016-05-01','telefono','123'));
  perform public.gestione_atleti('m-a','carica_certificato',jsonb_build_object('atleta_id',kid,'scadenza','2027-06-30','pdf',encode(convert_to('%PDF-1.4 test','UTF8'),'base64')));
  begin
    perform public.gestione_atleti('m-a','carica_certificato',jsonb_build_object('atleta_id',kid,'scadenza','2027-06-30','pdf',encode(convert_to('no pdf','UTF8'),'base64')));
    raise exception 'non-PDF accepted';
  exception when raise_exception then if sqlerrm = 'non-PDF accepted' then raise; end if; end;
  d := public.gestione_atleti('m-a','elenco');
  assert (select x->'scheda'->>'numero_maglia' = '7' and jsonb_array_length(x->'certificati') = 1
    from jsonb_array_elements(d) x where x->>'nome'='Max'), 'card saved';

  perform set_config('request.uid','00000000-0000-0000-0000-0000000000e2',true);
  begin
    perform public.gestione_atleti('m-a','importa',jsonb_build_object('righe',righe));
    raise exception 'stranger accepted';
  exception when others then if sqlerrm = 'stranger accepted' then raise; end if; end;
end $$;
rollback;
