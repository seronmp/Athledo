\set ON_ERROR_STOP on
begin;
insert into auth.users (id, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-0000000000d1','admin@g.test',now()),
  ('00000000-0000-0000-0000-0000000000d2','papa@g.test',now());
insert into archivio_associazioni.associazioni (codice, nome) values ('g-a','A');
insert into archivio_associazioni.amministratori
  select id, '00000000-0000-0000-0000-0000000000d1' from archivio_associazioni.associazioni where codice='g-a';
create function pg_temp.come(u text) returns void language sql as
$$ select set_config('request.uid', '00000000-0000-0000-0000-0000000000' || u, true)::void $$;
create function pg_temp.negato(sql text) returns void language plpgsql as $$
begin
  begin execute sql; exception when others then return; end;
  raise exception 'Doveva fallire: %', sql;
end $$;
set local role authenticated;
do $$
declare d jsonb; u10 bigint; u11 bigint; prima bigint; kid bigint; due bigint; k jsonb;
begin
  perform pg_temp.come('d1');
  perform public.portale_amministratore('g-a','squadra','{"nome":"U10"}');
  perform public.portale_amministratore('g-a','squadra','{"nome":"U11"}');
  perform public.portale_amministratore('g-a','squadra','{"nome":"Prima"}');
  d := public.portale_amministratore('g-a','elenco');
  select (x->>'id')::bigint into u10 from jsonb_array_elements(d->'squadre') x where x->>'nome'='U10';
  select (x->>'id')::bigint into u11 from jsonb_array_elements(d->'squadre') x where x->>'nome'='U11';
  select (x->>'id')::bigint into prima from jsonb_array_elements(d->'squadre') x where x->>'nome'='Prima';
  perform public.portale_amministratore('g-a','atleta',jsonb_build_object('squadra_id',u10,'nome','Kid'));
  kid := (public.portale_amministratore('g-a','elenco')->'atleti'->0->>'id')::bigint;

  perform public.gestione_atleti('g-a','salva',jsonb_build_object('atleta_id',kid,'nome','Kid','squadra_id',u10,
    'squadre_extra',jsonb_build_array(prima),'taglia','128','taglia_pantaloni','M','ordine_consegnato',true));
  perform public.portale_amministratore('g-a','contenuto',jsonb_build_object('squadra_id',prima,'tipo','message','titolo','Per la prima'));

  perform pg_temp.come('d2');
  perform public.portale_richiesta_figlio('g-a','Sbagliato');
  d := public.portale_genitore('g-a');
  perform public.portale_rimuovi_richiesta('g-a',(d->'richieste'->0->>'id')::bigint);
  perform public.portale_richiesta_figlio('g-a','Kid');
  perform pg_temp.negato('select public.gestione_atleti(''g-a'',''elenco'')');
  perform pg_temp.come('d1');
  d := public.portale_amministratore('g-a','elenco');
  perform public.portale_amministratore('g-a','approva',jsonb_build_object('richiesta_id',d->'richieste'->0->'id','atleta_id',kid));

  perform public.pagamenti_amministratore('g-a','quota',jsonb_build_object('titolo','Iscrizione U11','importo_centesimi',5000,
    'squadra_id',u10,'squadra_dopo_id',u11));
  due := (public.pagamenti_amministratore('g-a','elenco')->'quote'->0->>'id')::bigint;
  perform public.pagamenti_amministratore('g-a','link',jsonb_build_object('id',due,'link','https://buy.stripe.com/test_1'));
  perform pg_temp.negato(format('select public.pagamenti_amministratore(''g-a'',''link'',''{"id":%s,"link":"https://evil.test/x"}'')', due));
  perform pg_temp.come('d2');
  if public.pagamenti_genitore('g-a')->'dovute'->0->>'link' <> 'https://buy.stripe.com/test_1' then raise exception 'Link'; end if;
  d := public.portale_genitore('g-a');
  if jsonb_array_length(d->'contenuti') <> 1 or d->'figli'->0->>'squadra' <> 'Prima, U10' then raise exception 'Due squadre: %', d; end if;
  k := public.scheda_figlio('g-a','elenco')->'figli'->0;
  if k->>'taglia_pantaloni' <> 'M' or not (k->>'ordine_consegnato')::boolean then raise exception 'Scheda: %', k; end if;

  perform pg_temp.come('d1');
  due := (public.pagamenti_amministratore('g-a','elenco')->'quote'->0->'dovute'->0->>'id')::bigint;
  perform public.pagamenti_amministratore('g-a','segna_pagato',jsonb_build_object('id',due));
  k := public.gestione_atleti('g-a','elenco')->0;
  if (k->>'squadra_id')::bigint <> u11 or k->'squadre_extra' <> jsonb_build_array(prima) then raise exception 'Passaggio: %', k; end if;
  perform pg_temp.negato(format('select public.gestione_atleti(''g-a'',''elimina_atleta'',''{"atleta_id":%s}'')', kid));

  perform public.portale_amministratore('g-a','atleta',jsonb_build_object('squadra_id',u10,'nome','Errore'));
  select (x->>'id')::bigint into due from jsonb_array_elements(public.gestione_atleti('g-a','elenco')) x where x->>'nome'='Errore';
  perform public.gestione_atleti('g-a','elimina_atleta',jsonb_build_object('atleta_id',due));
  perform public.gestione_atleti('g-a','scollega_genitore',jsonb_build_object('atleta_id',kid,'user_id','00000000-0000-0000-0000-0000000000d2'));
  if jsonb_array_length(public.gestione_atleti('g-a','elenco')) <> 1
     or jsonb_array_length(public.gestione_atleti('g-a','elenco')->0->'genitori') <> 0 then raise exception 'Correzioni'; end if;
  raise notice 'OK';
end $$;
rollback;
