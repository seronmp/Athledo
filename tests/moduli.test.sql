\set ON_ERROR_STOP on
begin;
insert into auth.users (id, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-0000000000a1','super@m.test',now()),
  ('00000000-0000-0000-0000-0000000000a2','admin@m.test',now());
insert into archivio_associazioni.associazioni (codice, nome) values ('t-m','M');
insert into archivio_associazioni.superadmin values ('00000000-0000-0000-0000-0000000000a1');
insert into archivio_associazioni.amministratori
  select id, '00000000-0000-0000-0000-0000000000a2' from archivio_associazioni.associazioni where codice='t-m';
do $$
begin
  perform set_config('request.uid', '00000000-0000-0000-0000-0000000000a2', true);
  if public.moduli('t-m') is not null then raise exception 'senza riga: tutti'; end if;
  begin perform public.moduli_gestione('t-m', array['quote']); raise exception 'admin non deve poter';
  exception when others then if sqlerrm <> 'Accesso non autorizzato' then raise; end if; end;
  perform set_config('request.uid', '00000000-0000-0000-0000-0000000000a1', true);
  if jsonb_array_length(public.mie_associazioni()) <> 0 then raise exception 'superadmin senza ruolo'; end if;
  perform set_config('request.uid', '00000000-0000-0000-0000-0000000000a2', true);
  if public.mie_associazioni()->0->>'codice' <> 't-m' then raise exception 'associazione del ruolo'; end if;
  perform set_config('request.uid', '00000000-0000-0000-0000-0000000000a1', true);
  perform public.moduli_gestione('t-m', array['quote','famiglie']);
  perform public.moduli_gestione('t-m', array['quote']);
  if public.moduli('t-m') <> array['quote'] then raise exception 'moduli non salvati'; end if;
  begin perform public.moduli_gestione('t-m', array['altro']); raise exception 'modulo inventato';
  exception when check_violation then null; end;
end $$;
rollback;
