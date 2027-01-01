\set ON_ERROR_STOP on
begin;
insert into auth.users (id, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-0000000000d1','admin@s.test',now()),
  ('00000000-0000-0000-0000-0000000000d2','fremd@s.test',now()),
  ('00000000-0000-0000-0000-0000000000d3','eltern@s.test',now());
insert into archivio_associazioni.associazioni (codice, nome) values ('t-s','S'), ('t-y','Y');
insert into archivio_associazioni.amministratori
  select id, '00000000-0000-0000-0000-0000000000d1' from archivio_associazioni.associazioni where codice='t-s';
insert into archivio_associazioni.amministratori
  select id, '00000000-0000-0000-0000-0000000000d2' from archivio_associazioni.associazioni where codice='t-y';
do $$
declare r jsonb; v_id bigint; v_ass bigint; v_squadra bigint; v_atleta bigint;
  oggi date := (now() at time zone 'Europe/Rome')::date;
  png text := 'data:image/png;base64,iVBORw0KGgo=';
begin
  select id into v_ass from archivio_associazioni.associazioni where codice='t-s';
  insert into archivio_associazioni.squadre (associazione_id, nome) values (v_ass, 'U10') returning id into v_squadra;
  insert into archivio_associazioni.atleti_portale (associazione_id, squadra_id, nome) values (v_ass, v_squadra, 'Test Kind') returning id into v_atleta;
  insert into archivio_associazioni.genitori_atleti (associazione_id, user_id, atleta_id) values (v_ass, '00000000-0000-0000-0000-0000000000d3', v_atleta);

  perform set_config('request.uid', '00000000-0000-0000-0000-0000000000d1', true);
  perform public.sponsor('t-s','salva', jsonb_build_object('nome','Bäckerei','logo',png,'link','https://example.com'));
  perform public.sponsor('t-s','salva', jsonb_build_object('nome','Abgelaufen','logo',png,'dal',oggi - 10,'al',oggi - 1));
  perform public.sponsor('t-s','salva', jsonb_build_object('nome','Später','logo',png,'dal',oggi + 1));
  if jsonb_array_length(public.sponsor('t-s','elenco')) <> 3 then raise exception 'elenco'; end if;
  begin perform public.sponsor('t-s','salva', jsonb_build_object('nome','x','logo',png,'link','javascript:alert(1)')); raise exception 'schlechter Link';
  exception when check_violation then null; end;
  begin perform public.sponsor('t-s','salva', jsonb_build_object('nome','x','logo','data:image/svg+xml;base64,AAAA')); raise exception 'SVG';
  exception when check_violation then null; end;

  perform set_config('request.uid', '00000000-0000-0000-0000-0000000000d3', true);
  r := public.sponsor('t-s','attivi');
  if jsonb_array_length(r) <> 1 or r->0->>'nome' <> 'Bäckerei' then raise exception 'attivi %', r; end if;
  begin perform public.sponsor('t-s','elenco'); raise exception 'Eltern dürfen nicht verwalten';
  exception when insufficient_privilege then null; end;

  perform set_config('request.uid', '00000000-0000-0000-0000-0000000000d2', true);
  begin perform public.sponsor('t-s','attivi'); raise exception 'fremder Verein';
  exception when insufficient_privilege then null; end;
  select id into v_id from archivio_associazioni.sponsor where nome='Bäckerei';
  begin perform public.sponsor('t-y','elimina', jsonb_build_object('id',v_id)); raise exception 'fremd gelöscht';
  exception when others then if sqlerrm <> 'Sponsor non disponibile' then raise; end if; end;

  perform set_config('request.uid', '00000000-0000-0000-0000-0000000000d1', true);
  perform public.sponsor('t-s','salva', jsonb_build_object('id',v_id,'nome','Bäckerei Neu'));
  if (select logo from archivio_associazioni.sponsor where id=v_id) <> png then raise exception 'Logo verloren'; end if;
  perform public.sponsor('t-s','elimina', jsonb_build_object('id',v_id));
  if jsonb_array_length(public.sponsor('t-s','attivi')) <> 0 then raise exception 'gelöscht'; end if;
end $$;
rollback;
