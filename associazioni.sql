create schema if not exists archivio_associazioni;

revoke all on schema archivio_associazioni
from public, anon, authenticated;

create table if not exists archivio_associazioni.associazioni (
  id bigint generated always as identity primary key,
  codice text not null unique
    check (codice ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  nome text not null,
  invio_attivo boolean not null default false
);

create table if not exists archivio_associazioni.amministratori (
  associazione_id bigint not null
    references archivio_associazioni.associazioni(id)
    on delete cascade,
  user_id uuid not null
    references auth.users(id)
    on delete cascade,
  primary key (associazione_id, user_id)
);

create table if not exists archivio_associazioni.certificati (
  id bigint generated always as identity primary key,
  associazione_id bigint not null
    references archivio_associazioni.associazioni(id),
  atleta text not null,
  genitore text not null,
  email text not null,
  scadenza date not null,
  pdf bytea not null,
  creato_il timestamptz not null default now()
);

create index if not exists certificati_associazione_scadenza_idx
  on archivio_associazioni.certificati (associazione_id, scadenza, id);

alter table archivio_associazioni.certificati
  add column if not exists drive_file_id text;

revoke all on all tables in schema archivio_associazioni
from public, anon, authenticated;

create or replace function public.invia_certificato_associazione(
  p_codice text,
  p_atleta text,
  p_genitore text,
  p_email text,
  p_scadenza date,
  p_pdf_base64 text
) returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_associazione_id bigint;
  v_pdf bytea;
begin
  select a.id into v_associazione_id
  from archivio_associazioni.associazioni a
  where a.codice = p_codice and a.invio_attivo;

  if v_associazione_id is null then
    raise exception 'Invio non disponibile';
  end if;

  if p_atleta is null or length(trim(p_atleta)) not between 1 and 150
    or p_genitore is null or length(trim(p_genitore)) not between 1 and 150
    or p_email is null or length(trim(p_email)) not between 3 and 254
    or trim(p_email) !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
    or p_scadenza is null
    or p_pdf_base64 is null
    or length(p_pdf_base64) > 6990508 then
    raise exception 'Dati non validi';
  end if;

  v_pdf := decode(p_pdf_base64, 'base64');

  if octet_length(v_pdf) > 5242880
    or substring(v_pdf from 1 for 5) != decode('255044462d', 'hex') then
    raise exception 'Il documento deve essere un PDF di massimo 5 MB';
  end if;

  insert into archivio_associazioni.certificati
    (associazione_id, atleta, genitore, email, scadenza, pdf)
  values
    (v_associazione_id, trim(p_atleta), trim(p_genitore),
     trim(p_email), p_scadenza, v_pdf);
end;
$$;

drop function if exists public.elenco_certificati_associazione(text);

create function public.elenco_certificati_associazione(
  p_codice text
) returns table (
  id bigint,
  atleta text,
  genitore text,
  email text,
  scadenza date,
  creato_il timestamptz,
  su_drive boolean
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1
    from archivio_associazioni.associazioni a
    join archivio_associazioni.amministratori m
      on m.associazione_id = a.id
    where a.codice = p_codice and m.user_id = auth.uid()
  ) then
    raise exception 'Accesso non autorizzato';
  end if;

  return query
    select c.id, c.atleta, c.genitore, c.email, c.scadenza, c.creato_il,
      c.drive_file_id is not null
    from archivio_associazioni.certificati c
    join archivio_associazioni.associazioni a on a.id = c.associazione_id
    where a.codice = p_codice
    order by c.scadenza, c.id;
end;
$$;

create or replace function public.scarica_certificato_associazione(
  p_codice text,
  p_id bigint
) returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pdf text;
begin
  if not exists (
    select 1
    from archivio_associazioni.associazioni a
    join archivio_associazioni.amministratori m
      on m.associazione_id = a.id
    where a.codice = p_codice and m.user_id = auth.uid()
  ) then
    raise exception 'Accesso non autorizzato';
  end if;

  select encode(c.pdf, 'base64') into v_pdf
  from archivio_associazioni.certificati c
  join archivio_associazioni.associazioni a on a.id = c.associazione_id
  where a.codice = p_codice and c.id = p_id;

  if v_pdf is null then
    raise exception 'Certificato non trovato';
  end if;

  return v_pdf;
end;
$$;

revoke all on function public.invia_certificato_associazione(
  text, text, text, text, date, text
) from public, anon, authenticated;
revoke all on function public.elenco_certificati_associazione(text)
from public, anon, authenticated;
revoke all on function public.scarica_certificato_associazione(text, bigint)
from public, anon, authenticated;

grant execute on function public.invia_certificato_associazione(
  text, text, text, text, date, text
) to anon, authenticated;
grant execute on function public.elenco_certificati_associazione(text)
to authenticated;
grant execute on function public.scarica_certificato_associazione(text, bigint)
to authenticated;

insert into archivio_associazioni.associazioni (codice, nome)
values
  ('asv-mals', 'ASV Mals'),
  ('asv-burgeis', 'ASV Burgeis'),
  ('asv-laatsch', 'ASV Laatsch'),
  ('asv-taufers', 'ASV Taufers')
on conflict (codice) do nothing;
