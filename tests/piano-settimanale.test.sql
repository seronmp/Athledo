begin;
insert into auth.users (id) values
  ('00000000-0000-0000-0000-0000000000a1'),
  ('00000000-0000-0000-0000-0000000000b1');
insert into archivio_associazioni.associazioni (codice, nome)
values ('weekly-test-a', 'A'), ('weekly-test-b', 'B');
insert into archivio_associazioni.amministratori (associazione_id, user_id)
select id, case codice when 'weekly-test-a' then '00000000-0000-0000-0000-0000000000a1'::uuid
  else '00000000-0000-0000-0000-0000000000b1'::uuid end
from archivio_associazioni.associazioni where codice in ('weekly-test-a', 'weekly-test-b');

do $$
begin
  if has_table_privilege('authenticated', 'archivio_associazioni.piano_settimanale', 'select')
     or has_function_privilege('anon', 'public.piano_settimanale(text,text,jsonb)', 'execute') then
    raise exception 'Unexpected direct access';
  end if;
end $$;

set local role authenticated;
do $$
declare v_id bigint;
begin
  perform set_config('request.uid', '00000000-0000-0000-0000-0000000000a1', true);
  perform public.piano_settimanale('weekly-test-a', 'salva',
    '{"giorno":2,"inizio":"17:00","fine":"18:00","squadra":"U17","struttura":"Halle"}');
  select (public.piano_settimanale('weekly-test-a', 'elenco')->0->>'id')::bigint into v_id;
  if v_id is null then raise exception 'Missing created entry'; end if;
  perform public.piano_settimanale('weekly-test-a', 'salva',
    jsonb_build_object('id', v_id, 'giorno', 3, 'inizio', '18:00', 'fine', '19:00', 'squadra', 'U17', 'struttura', 'Platz'));
  if public.piano_settimanale('weekly-test-a', 'elenco')->0->>'struttura' <> 'Platz' then
    raise exception 'Update missing';
  end if;
  begin
    perform public.piano_settimanale('weekly-test-a', 'salva',
      '{"giorno":2,"inizio":"18:00","fine":"17:00","squadra":"U17","struttura":"Halle"}');
    raise exception 'Invalid time accepted';
  exception when check_violation then null;
  end;
  begin
    perform public.piano_settimanale('weekly-test-b', 'elenco');
    raise exception 'Unauthorized association accepted';
  exception when insufficient_privilege then null;
  end;
  perform set_config('request.uid', '00000000-0000-0000-0000-0000000000b1', true);
  if jsonb_array_length(public.piano_settimanale('weekly-test-b', 'elenco')) <> 0 then
    raise exception 'Other association data exposed';
  end if;
  begin
    perform public.piano_settimanale('weekly-test-b', 'salva',
      jsonb_build_object('id', v_id, 'giorno', 1, 'inizio', '17:00', 'fine', '18:00', 'squadra', 'U9', 'struttura', 'Halle'));
    raise exception 'Cross-association update accepted';
  exception when raise_exception then
    if sqlerrm <> 'Allenamento non disponibile' then raise; end if;
  end;
  begin
    perform public.piano_settimanale('weekly-test-b', 'elimina', jsonb_build_object('id', v_id));
    raise exception 'Cross-association delete accepted';
  exception when raise_exception then
    if sqlerrm <> 'Allenamento non disponibile' then raise; end if;
  end;
  perform set_config('request.uid', '00000000-0000-0000-0000-0000000000a1', true);
  perform public.piano_settimanale('weekly-test-a', 'elimina', jsonb_build_object('id', v_id));
  if jsonb_array_length(public.piano_settimanale('weekly-test-a', 'elenco')) <> 0 then
    raise exception 'Delete failed';
  end if;
end $$;
rollback;
