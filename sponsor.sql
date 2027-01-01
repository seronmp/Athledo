-- Athledo: Sponsoren je Verein. Eseguire dopo pagamenti.sql, sektionen-rechte.sql e moduli.sql. Si può rieseguire.
-- Gestione solo per gli amministratori principali. I loghi attivi li vedono gli utenti con un ruolo nell'associazione.
-- Il logo è un'immagine piccola salvata nel database: nessun servizio esterno, nessun conteggio dei clic.
create table if not exists archivio_associazioni.sponsor (
  id bigint generated always as identity primary key,
  associazione_id bigint not null references archivio_associazioni.associazioni(id) on delete cascade,
  nome text not null check (length(trim(nome)) between 1 and 100),
  link text not null default '' check (link = '' or (link ~ '^https://[^[:space:]"<>]+$' and length(link) <= 300)),
  logo text not null check (logo ~ '^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$' and length(logo) <= 200000),
  dal date not null,
  al date check (al >= dal),
  creato_il timestamptz not null default now()
);
create index if not exists sponsor_ass on archivio_associazioni.sponsor (associazione_id);
alter table archivio_associazioni.sponsor enable row level security;
revoke all on archivio_associazioni.sponsor from public, anon, authenticated;

-- Nuovo modulo attivabile 'sponsor'.
alter table archivio_associazioni.moduli_associazione drop constraint if exists moduli_associazione_moduli_check;
alter table archivio_associazioni.moduli_associazione add constraint moduli_associazione_moduli_check
  check (moduli <@ array['quote','famiglie','comunicazione','sport','impianti','pulmini','certificati','cassa','sponsor']);

create or replace function public.sponsor(p_codice text, p_azione text, p_dati jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  v_ass bigint;
  v_admin boolean;
  v_id bigint;
  v_oggi date := (now() at time zone 'Europe/Rome')::date;
begin
  select a.id into v_ass from archivio_associazioni.associazioni a where a.codice = p_codice and (
       exists (select 1 from archivio_associazioni.amministratori r where r.associazione_id = a.id and r.user_id = auth.uid())
    or exists (select 1 from archivio_associazioni.responsabili_sezione r where r.associazione_id = a.id and r.user_id = auth.uid())
    or exists (select 1 from archivio_associazioni.allenatori r where r.associazione_id = a.id and r.user_id = auth.uid())
    or exists (select 1 from archivio_associazioni.genitori_atleti r where r.associazione_id = a.id and r.user_id = auth.uid()));
  if v_ass is null then raise exception 'Accesso non autorizzato' using errcode = '42501'; end if;

  if p_azione = 'attivi' then
    return coalesce((select jsonb_agg(jsonb_build_object('nome', s.nome, 'link', s.link, 'logo', s.logo) order by s.nome, s.id)
      from archivio_associazioni.sponsor s where s.associazione_id = v_ass and s.dal <= v_oggi and (s.al is null or s.al >= v_oggi)), '[]'::jsonb);
  end if;

  v_admin := exists (select 1 from archivio_associazioni.amministratori r where r.associazione_id = v_ass and r.user_id = auth.uid());
  if not v_admin then raise exception 'Accesso non autorizzato' using errcode = '42501'; end if;

  if p_azione = 'elenco' then
    return coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'nome', s.nome, 'link', s.link, 'logo', s.logo,
        'dal', s.dal, 'al', s.al, 'attivo', s.dal <= v_oggi and (s.al is null or s.al >= v_oggi)) order by s.nome, s.id)
      from archivio_associazioni.sponsor s where s.associazione_id = v_ass), '[]'::jsonb);
  elsif p_azione = 'salva' then
    v_id := nullif(p_dati->>'id', '')::bigint;
    if v_id is null then
      if (select count(*) from archivio_associazioni.sponsor where associazione_id = v_ass) >= 30 then
        raise exception 'Troppi sponsor';
      end if;
      insert into archivio_associazioni.sponsor (associazione_id, nome, link, logo, dal, al)
      values (v_ass, trim(p_dati->>'nome'), trim(coalesce(p_dati->>'link', '')), p_dati->>'logo',
        coalesce(nullif(p_dati->>'dal', '')::date, v_oggi), nullif(p_dati->>'al', '')::date);
    else
      -- Senza nuovo logo resta quello esistente.
      update archivio_associazioni.sponsor set nome = trim(p_dati->>'nome'), link = trim(coalesce(p_dati->>'link', '')),
        logo = coalesce(nullif(p_dati->>'logo', ''), logo),
        dal = coalesce(nullif(p_dati->>'dal', '')::date, dal), al = nullif(p_dati->>'al', '')::date
      where id = v_id and associazione_id = v_ass;
      if not found then raise exception 'Sponsor non disponibile'; end if;
    end if;
  elsif p_azione = 'elimina' then
    delete from archivio_associazioni.sponsor where id = (p_dati->>'id')::bigint and associazione_id = v_ass;
    if not found then raise exception 'Sponsor non disponibile'; end if;
  else
    raise exception 'Operazione non valida';
  end if;
  return jsonb_build_object('ok', true);
end;
$$;
revoke all on function public.sponsor(text, text, jsonb) from public, anon, authenticated;
grant execute on function public.sponsor(text, text, jsonb) to authenticated;
