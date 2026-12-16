-- Eseguire dopo associazioni.sql. Lo schema privato non deve essere esposto alle API.
-- Questa mappatura è separata dai precedenti account Express.
create table if not exists archivio_associazioni.stripe_link_accounts (
  associazione_id bigint primary key
    references archivio_associazioni.associazioni(id) on delete cascade,
  stripe_account_id text not null unique
    check (stripe_account_id ~ '^acct_[A-Za-z0-9]+$')
);

alter table archivio_associazioni.stripe_link_accounts enable row level security;
revoke all on archivio_associazioni.stripe_link_accounts from public, anon, authenticated;

create or replace function public.stripe_link_admin_context(p_codice text, p_utente uuid)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare v_account text;
begin
  if p_utente is null or not exists (
    select 1
    from archivio_associazioni.associazioni a
    join archivio_associazioni.amministratori m on m.associazione_id = a.id
    where a.codice = p_codice and m.user_id = p_utente
  ) then
    raise exception 'Accesso non autorizzato' using errcode = '42501';
  end if;

  select s.stripe_account_id into v_account
  from archivio_associazioni.associazioni a
  join archivio_associazioni.stripe_link_accounts s on s.associazione_id = a.id
  where a.codice = p_codice;
  return jsonb_build_object('stripe_account_id', v_account);
end;
$$;

revoke all on function public.stripe_link_admin_context(text, uuid) from public, anon, authenticated;
grant execute on function public.stripe_link_admin_context(text, uuid) to service_role;
