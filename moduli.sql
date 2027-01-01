-- Athledo: moduli attivabili per associazione. Eseguire dopo superadmin.sql. Si può rieseguire.
-- Senza una riga in questa tabella l'associazione ha tutti i moduli.
create table if not exists archivio_associazioni.moduli_associazione (
  associazione_id bigint primary key references archivio_associazioni.associazioni(id) on delete cascade,
  moduli text[] not null check (moduli <@ array['quote','famiglie','comunicazione','sport','impianti','pulmini','certificati','cassa','sponsor'])
);
alter table archivio_associazioni.moduli_associazione enable row level security;
revoke all on archivio_associazioni.moduli_associazione from public, anon, authenticated;

-- Quali moduli sono attivi (solo un elenco di nomi). null = tutti.
create or replace function public.moduli(p_codice text) returns text[]
language sql stable security definer set search_path = '' as $$
  select m.moduli from archivio_associazioni.moduli_associazione m
  join archivio_associazioni.associazioni a on a.id = m.associazione_id
  where a.codice = p_codice and auth.uid() is not null
$$;

-- Il superadmin vede nomi e moduli di tutte le associazioni (nessun altro dato) e li modifica.
create or replace function public.moduli_gestione(p_codice text default null, p_moduli text[] default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from archivio_associazioni.superadmin where user_id = auth.uid()) then
    raise exception 'Accesso non autorizzato';
  end if;
  if p_codice is not null and p_moduli is not null then
    insert into archivio_associazioni.moduli_associazione (associazione_id, moduli)
    select id, p_moduli from archivio_associazioni.associazioni where codice = p_codice
    on conflict (associazione_id) do update set moduli = excluded.moduli;
    if not found then raise exception 'Associazione sconosciuta'; end if;
  end if;
  return coalesce((select jsonb_agg(jsonb_build_object('codice', a.codice, 'nome', a.nome, 'moduli', m.moduli) order by a.nome)
    from archivio_associazioni.associazioni a
    left join archivio_associazioni.moduli_associazione m on m.associazione_id = a.id), '[]'::jsonb);
end;
$$;

revoke all on function public.moduli(text), public.moduli_gestione(text, text[]) from public, anon, authenticated;
grant execute on function public.moduli(text), public.moduli_gestione(text, text[]) to authenticated;

-- Menü zum Vereinswechsel: nur Vereine, in denen das angemeldete Konto eine Rolle hat.
create or replace function public.mie_associazioni() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('codice', a.codice, 'nome', a.nome) order by a.nome), '[]'::jsonb)
  from archivio_associazioni.associazioni a
  where exists (select 1 from archivio_associazioni.amministratori r where r.associazione_id = a.id and r.user_id = auth.uid())
    or exists (select 1 from archivio_associazioni.responsabili_sezione r where r.associazione_id = a.id and r.user_id = auth.uid())
    or exists (select 1 from archivio_associazioni.allenatori r where r.associazione_id = a.id and r.user_id = auth.uid())
    or exists (select 1 from archivio_associazioni.genitori_atleti r where r.associazione_id = a.id and r.user_id = auth.uid())
$$;
revoke all on function public.mie_associazioni() from public, anon;
grant execute on function public.mie_associazioni() to authenticated;
