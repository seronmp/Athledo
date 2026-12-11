-- Eseguire nel SQL Editor del progetto Supabase prima di pubblicare le pagine.
create schema if not exists certificati_privati;
revoke all on schema certificati_privati from public, anon, authenticated;

create table if not exists certificati_privati.amministratori (
  user_id uuid primary key references auth.users(id) on delete cascade
);

create table if not exists certificati_privati.configurazione (
  id boolean primary key default true check (id),
  invio_attivo boolean not null default false
);
insert into certificati_privati.configurazione (id) values (true) on conflict do nothing;

create table if not exists certificati_privati.certificati (
  id bigint generated always as identity primary key,
  atleta text not null,
  genitore text not null,
  email text not null,
  scadenza date not null,
  pdf bytea not null,
  creato_il timestamptz not null default now()
);

revoke all on all tables in schema certificati_privati from public, anon, authenticated;

create or replace function public.invia_certificato_mals(
  p_atleta text, p_genitore text, p_email text, p_scadenza date, p_pdf_base64 text
) returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  documento bytea;
begin
  if not exists (select 1 from certificati_privati.configurazione where id and invio_attivo) then
    raise exception 'Invio non attivo';
  end if;
  if p_atleta is null or length(trim(p_atleta)) not between 1 and 150
    or p_genitore is null or length(trim(p_genitore)) not between 1 and 150
    or p_email is null or length(trim(p_email)) not between 3 and 254
    or trim(p_email) !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
    or p_scadenza is null
    or p_pdf_base64 is null or length(p_pdf_base64) > 6990508 then
    raise exception 'Dati non validi';
  end if;

  documento := decode(p_pdf_base64, 'base64');
  if octet_length(documento) > 5242880
    or substring(documento from 1 for 5) != decode('255044462d', 'hex') then
    raise exception 'Il documento deve essere un PDF di massimo 5 MB';
  end if;

  insert into certificati_privati.certificati (atleta, genitore, email, scadenza, pdf)
  values (trim(p_atleta), trim(p_genitore), trim(p_email), p_scadenza, documento);
end;
$$;

create or replace function public.elenco_certificati_mals()
returns table (id bigint, atleta text, genitore text, email text, scadenza date, creato_il timestamptz)
language plpgsql security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from certificati_privati.amministratori a where a.user_id = auth.uid()) then
    raise exception 'Accesso non autorizzato';
  end if;
  return query
    select c.id, c.atleta, c.genitore, c.email, c.scadenza, c.creato_il
    from certificati_privati.certificati c order by c.scadenza, c.id;
end;
$$;

create or replace function public.scarica_certificato_mals(p_id bigint)
returns text
language plpgsql security definer
set search_path = ''
as $$
declare
  documento text;
begin
  if not exists (select 1 from certificati_privati.amministratori a where a.user_id = auth.uid()) then
    raise exception 'Accesso non autorizzato';
  end if;
  select encode(c.pdf, 'base64') into documento
  from certificati_privati.certificati c where c.id = p_id;
  if documento is null then
    raise exception 'Certificato non trovato';
  end if;
  return documento;
end;
$$;

revoke all on function public.invia_certificato_mals(text, text, text, date, text) from public, anon, authenticated;
revoke all on function public.elenco_certificati_mals() from public, anon, authenticated;
revoke all on function public.scarica_certificato_mals(bigint) from public, anon, authenticated;
grant execute on function public.invia_certificato_mals(text, text, text, date, text) to anon, authenticated;
grant execute on function public.elenco_certificati_mals() to authenticated;
grant execute on function public.scarica_certificato_mals(bigint) to authenticated;
