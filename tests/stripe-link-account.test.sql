begin;

insert into auth.users (id) values
  ('00000000-0000-0000-0000-0000000000a1'),
  ('00000000-0000-0000-0000-0000000000b1');
insert into archivio_associazioni.associazioni (codice, nome)
values ('link-test', 'Link Test');
insert into archivio_associazioni.amministratori (associazione_id, user_id)
select id, '00000000-0000-0000-0000-0000000000a1'
from archivio_associazioni.associazioni where codice = 'link-test';
insert into archivio_associazioni.stripe_link_accounts (associazione_id, stripe_account_id)
select id, 'acct_test123'
from archivio_associazioni.associazioni where codice = 'link-test';

do $$
begin
  if has_function_privilege('authenticated', 'public.stripe_link_admin_context(text,uuid)', 'execute')
    or has_table_privilege('authenticated', 'archivio_associazioni.stripe_link_accounts', 'select') then
    raise exception 'authenticated role can bypass the service';
  end if;
  if not (select relrowsecurity from pg_class where oid = 'archivio_associazioni.stripe_link_accounts'::regclass) then
    raise exception 'row level security not enabled';
  end if;
end $$;

set local role service_role;
do $$
begin
  if public.stripe_link_admin_context('link-test', '00000000-0000-0000-0000-0000000000a1')->>'stripe_account_id' <> 'acct_test123' then
    raise exception 'authorized association not found';
  end if;
  begin
    perform public.stripe_link_admin_context('link-test', '00000000-0000-0000-0000-0000000000b1');
    raise exception 'unauthorized user accepted';
  exception when insufficient_privilege then null;
  end;
end $$;

rollback;
