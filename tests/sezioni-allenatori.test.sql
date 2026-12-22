\set ON_ERROR_STOP on
begin;
insert into auth.users (id, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-0000000000a1','admin@t.test',now()),
  ('00000000-0000-0000-0000-0000000000a2','calcio@t.test',now()),
  ('00000000-0000-0000-0000-0000000000a3','coach@t.test',now()),
  ('00000000-0000-0000-0000-0000000000a4','genitore@t.test',now()),
  ('00000000-0000-0000-0000-0000000000a5','nonconfermato@t.test',null),
  ('00000000-0000-0000-0000-0000000000b1','altro@t.test',now());
insert into archivio_associazioni.associazioni (codice, nome) values ('t-a','A'), ('t-b','B');
insert into archivio_associazioni.amministratori
select id, case codice when 't-a' then '00000000-0000-0000-0000-0000000000a1'::uuid
  else '00000000-0000-0000-0000-0000000000b1'::uuid end
from archivio_associazioni.associazioni where codice in ('t-a','t-b');

create function pg_temp.come(u text) returns void language sql as
$$ select set_config('request.uid', '00000000-0000-0000-0000-0000000000' || u, true)::void $$;
create function pg_temp.negato(sql text) returns void language plpgsql as $$
begin
  begin execute sql; exception when others then return; end;
  raise exception 'Doveva fallire: %', sql;
end $$;

set local role authenticated;
do $$
declare v_calcio bigint; v_tennis bigint; v_u10 bigint; v_u12 bigint; v_t bigint; d jsonb; v_kind bigint; v_all bigint;
begin
  perform pg_temp.come('a1');
  perform public.sport_gestione('t-a','sezione','{"nome":"Calcio"}');
  perform public.sport_gestione('t-a','sezione','{"nome":"Tennis"}');
  d := public.sport_gestione('t-a','elenco');
  v_calcio := (select (x->>'id')::bigint from jsonb_array_elements(d->'sezioni') x where x->>'nome'='Calcio');
  v_tennis := (select (x->>'id')::bigint from jsonb_array_elements(d->'sezioni') x where x->>'nome'='Tennis');
  perform public.sport_gestione('t-a','squadra',jsonb_build_object('nome','U10','sezione_id',v_calcio));
  perform public.sport_gestione('t-a','squadra',jsonb_build_object('nome','U12','sezione_id',v_calcio));
  perform public.sport_gestione('t-a','squadra',jsonb_build_object('nome','Tennis Jugend','sezione_id',v_tennis));
  d := public.sport_gestione('t-a','elenco');
  v_u10 := (select (x->>'id')::bigint from jsonb_array_elements(d->'squadre') x where x->>'nome'='U10');
  v_u12 := (select (x->>'id')::bigint from jsonb_array_elements(d->'squadre') x where x->>'nome'='U12');
  v_t := (select (x->>'id')::bigint from jsonb_array_elements(d->'squadre') x where x->>'nome'='Tennis Jugend');
  perform public.portale_amministratore('t-a','atleta',jsonb_build_object('squadra_id',v_u10,'nome','Kind'));
  perform public.sport_gestione('t-a','responsabile',jsonb_build_object('sezione_id',v_calcio,'email','calcio@t.test'));
  perform pg_temp.negato(format('select public.sport_gestione(''t-a'',''responsabile'',''{"sezione_id":%s,"email":"nonconfermato@t.test"}'')', v_calcio));

  -- responsabile calcio: vede e scrive solo il calcio
  perform pg_temp.come('a2');
  d := public.sport_gestione('t-a','elenco');
  if d->>'ruolo' <> 'sezione' or jsonb_array_length(d->'squadre') <> 2 then raise exception 'Vista sezione errata: %', d; end if;
  perform pg_temp.negato(format('select public.sport_gestione(''t-a'',''notizia'',''{"squadra_id":%s,"tipo":"message","titolo":"x"}'')', v_t));
  perform pg_temp.negato('select public.sport_gestione(''t-a'',''sezione'',''{"nome":"Judo"}'')');
  perform pg_temp.negato('select public.sport_gestione(''t-b'',''elenco'')');
  perform pg_temp.negato('select public.portale_amministratore(''t-a'',''elenco'')');
  perform public.sport_gestione('t-a','allenatore',jsonb_build_object('squadra_id',v_u10,'nome','Coach','email','coach@t.test'));
  perform public.sport_gestione('t-a','notizia',jsonb_build_object('squadra_id',v_u10,'tipo','message','titolo','Solo U10'));
  perform public.sport_gestione('t-a','notizia',jsonb_build_object('sezione_id',v_calcio,'tipo','message','titolo','Tutto il calcio'));

  -- allenatore: solo U10, presenze e conflitto di versione
  perform pg_temp.come('a3');
  d := public.sport_gestione('t-a','elenco');
  if d->>'ruolo' <> 'allenatore' or jsonb_array_length(d->'squadre') <> 1 then raise exception 'Vista allenatore errata: %', d; end if;
  v_kind := (d->'atleti'->0->>'id')::bigint;
  perform public.sport_gestione('t-a','allenamento',jsonb_build_object('squadra_id',v_u10,'data','2026-12-01','durata',90,
    'presenze',jsonb_build_object(v_kind,'assente')));
  d := public.sport_gestione('t-a','elenco');
  v_all := (d->'allenamenti'->0->>'id')::bigint;
  if d->'allenamenti'->0->'presenze'->>(v_kind::text) <> 'assente' then raise exception 'Presenza mancante'; end if;
  perform public.sport_gestione('t-a','allenamento',jsonb_build_object('id',v_all,'versione',1,'squadra_id',v_u10,
    'data','2026-12-01','durata',75,'presenze',jsonb_build_object(v_kind,'presente')));
  perform pg_temp.negato(format('select public.sport_gestione(''t-a'',''allenamento'',''{"id":%s,"versione":1,"squadra_id":%s,"data":"2026-12-01","durata":60}'')', v_all, v_u10));
  perform pg_temp.negato(format('select public.sport_gestione(''t-a'',''allenamento'',''{"squadra_id":%s,"data":"2026-12-01","durata":60}'')', v_u12));
  perform pg_temp.negato(format('select public.sport_gestione(''t-a'',''notizia'',''{"squadra_id":%s,"tipo":"message","titolo":"x"}'')', v_u10));

  perform pg_temp.come('a2');
  perform public.sport_gestione('t-a','notizia',jsonb_build_object('squadra_id',v_u10,'tipo','match','titolo','Partita','inizio','2026-11-01T10:00:00Z'));
  perform pg_temp.negato('select public.sport_gestione(''t-a'',''convocati'',''{"id":0}'')');
  perform pg_temp.come('a2');
  perform public.sport_gestione('t-a','atleta',jsonb_build_object('squadra_id',v_u12,'nome','Altro'));
  perform pg_temp.negato(format('select public.sport_gestione(''t-a'',''atleta'',''{"squadra_id":%s,"nome":"x"}'')', v_t));
  perform pg_temp.come('a3');
  d := public.sport_gestione('t-a','elenco');
  v_all := (select (x->>'id')::bigint from jsonb_array_elements(d->'contenuti') x where x->>'tipo'='match');
  perform public.sport_gestione('t-a','convocati',jsonb_build_object('id',v_all,'convocati',jsonb_build_array(v_kind)));
  perform public.sport_gestione('t-a','risultato',jsonb_build_object('id',v_all,'risultato','2:1'));

  -- genitore di un bambino U10: vede le due notizie U10, non la copia U12
  perform pg_temp.come('a4');
  perform pg_temp.negato('select public.sport_gestione(''t-a'',''elenco'')');
  perform public.portale_richiesta_figlio('t-a','Kind');
  perform pg_temp.come('a1');
  d := public.portale_amministratore('t-a','elenco');
  perform public.portale_amministratore('t-a','approva',jsonb_build_object('richiesta_id',d->'richieste'->0->'id','atleta_id',v_kind));
  perform pg_temp.come('a4');
  d := public.portale_genitore('t-a');
  if jsonb_array_length(d->'contenuti') <> 3 then raise exception 'Notizie genitore errate: %', d->'contenuti'; end if;
  raise notice 'OK';
end $$;
rollback;
