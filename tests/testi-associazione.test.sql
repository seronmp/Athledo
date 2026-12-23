\set ON_ERROR_STOP on
begin;
insert into auth.users (id) values ('00000000-0000-0000-0000-000000000001') on conflict do nothing;
insert into archivio_associazioni.amministratori select id, '00000000-0000-0000-0000-000000000001' from archivio_associazioni.associazioni where codice='spg-obervinschgau' on conflict do nothing;
set local request.uid='00000000-0000-0000-0000-000000000001';
do $$ begin
  set local role authenticated;
  perform public.salva_testi_associazione('spg-obervinschgau','{"nome":"SPG Test","indirizzo":"Weg 1","privacy_de":"Text","hack":"x"}');
  assert public.testi_associazione('spg-obervinschgau')->>'indirizzo' = 'Weg 1';
  assert not public.testi_associazione('spg-obervinschgau') ? 'hack';
  set local request.uid='00000000-0000-0000-0000-0000000000ff';
  begin perform public.salva_testi_associazione('spg-obervinschgau','{}'); raise exception 'ERRORE: estraneo ha salvato';
  exception when others then assert sqlerrm = 'Accesso non autorizzato', sqlerrm; end;
  set local role anon;
  assert public.testi_associazione('spg-obervinschgau')->>'nome' = 'SPG Test';
end $$;
select 'OK';
rollback;
