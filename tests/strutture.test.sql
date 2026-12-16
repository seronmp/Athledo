begin;
insert into auth.users (id) values
  ('00000000-0000-0000-0000-0000000000a2'),
  ('00000000-0000-0000-0000-0000000000b2');
insert into archivio_associazioni.associazioni (codice, nome)
values ('facility-test-a', 'A'), ('facility-test-b', 'B');
insert into archivio_associazioni.amministratori (associazione_id, user_id)
select id, case codice when 'facility-test-a' then '00000000-0000-0000-0000-0000000000a2'::uuid
  else '00000000-0000-0000-0000-0000000000b2'::uuid end
from archivio_associazioni.associazioni where codice in ('facility-test-a', 'facility-test-b');

do $$
begin
  if has_table_privilege('authenticated', 'archivio_associazioni.strutture', 'select')
     or has_function_privilege('anon', 'public.strutture_associazione(text,text,jsonb)', 'execute') then
    raise exception 'Unexpected direct access';
  end if;
end $$;

set local role authenticated;
do $$
declare v_id bigint;
begin
  perform set_config('request.uid', '00000000-0000-0000-0000-0000000000a2', true);
  perform public.strutture_associazione('facility-test-a', 'salva', '{"nome":"Halle","tipo":"winter","note":"U17"}');
  select (public.strutture_associazione('facility-test-a', 'elenco')->0->>'id')::bigint into v_id;
  if v_id is null then raise exception 'Missing created entry'; end if;
  perform public.strutture_associazione('facility-test-a', 'salva',
    jsonb_build_object('id', v_id, 'nome', 'Platz', 'tipo', 'summer', 'note', 'U9'));
  if public.strutture_associazione('facility-test-a', 'elenco')->0->>'nome' <> 'Platz' then
    raise exception 'Update missing';
  end if;
  begin
    perform public.strutture_associazione('facility-test-a', 'salva', '{"nome":" ","tipo":"summer"}');
    raise exception 'Invalid name accepted';
  exception when check_violation then null;
  end;
  begin
    perform public.strutture_associazione('facility-test-a', 'salva', '{"nome":"A","tipo":"invalid"}');
    raise exception 'Invalid type accepted';
  exception when check_violation then null;
  end;
  begin
    perform public.strutture_associazione('facility-test-b', 'elenco');
    raise exception 'Unauthorized association accepted';
  exception when insufficient_privilege then null;
  end;
  perform set_config('request.uid', '00000000-0000-0000-0000-0000000000b2', true);
  if jsonb_array_length(public.strutture_associazione('facility-test-b', 'elenco')) <> 0 then
    raise exception 'Other association data exposed';
  end if;
  begin
    perform public.strutture_associazione('facility-test-b', 'salva',
      jsonb_build_object('id', v_id, 'nome', 'Other', 'tipo', 'summer'));
    raise exception 'Cross-association update accepted';
  exception when raise_exception then
    if sqlerrm <> 'Struttura non disponibile' then raise; end if;
  end;
  begin
    perform public.strutture_associazione('facility-test-b', 'elimina', jsonb_build_object('id', v_id));
    raise exception 'Cross-association delete accepted';
  exception when raise_exception then
    if sqlerrm <> 'Struttura non disponibile' then raise; end if;
  end;
  perform set_config('request.uid', '00000000-0000-0000-0000-0000000000a2', true);
  perform public.strutture_associazione('facility-test-a', 'elimina', jsonb_build_object('id', v_id));
  if jsonb_array_length(public.strutture_associazione('facility-test-a', 'elenco')) <> 0 then
    raise exception 'Delete failed';
  end if;
end $$;
rollback;
