-- Athledo: Superadmin, ein Konto mit Umschalter Verein / Trainer / Eltern.
-- 1. Konto unter Authentication > Users anlegen (oder ein bestehendes nehmen).
-- 2. Unten E-Mail und Vereinscodes eintragen und das Skript ausführen.
-- Das Konto wird in den genannten Vereinen Administrator (sieht damit auch den
-- Trainerbereich). Kinder werden nur im Demo-Verein zum Elternkonto verknüpft.
create table if not exists archivio_associazioni.superadmin (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table archivio_associazioni.superadmin enable row level security;
revoke all on archivio_associazioni.superadmin from public, anon, authenticated;

create or replace function public.e_superadmin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from archivio_associazioni.superadmin where user_id = auth.uid())
$$;
revoke all on function public.e_superadmin() from public, anon;
grant execute on function public.e_superadmin() to authenticated;

do $$
declare
  email_super text   := 'info@seron-app.com';
  vereine     text[] := array['demo'];
  u uuid;
begin
  select id into u from auth.users where lower(email) = lower(email_super);
  if u is null then raise exception 'Konto % fehlt unter Authentication > Users.', email_super; end if;
  insert into archivio_associazioni.superadmin values (u) on conflict do nothing;
  insert into archivio_associazioni.amministratori (associazione_id, user_id)
  select id, u from archivio_associazioni.associazioni where codice = any(vereine)
  on conflict do nothing;
  insert into archivio_associazioni.genitori_atleti (associazione_id, user_id, atleta_id)
  select a.associazione_id, u, a.id from archivio_associazioni.atleti_portale a
  join archivio_associazioni.associazioni v on v.id = a.associazione_id
  where v.codice = 'demo' and a.nome in ('Lena Muster', 'Paul Muster')
  on conflict do nothing;
end $$;
