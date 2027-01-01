-- Trasforma gli allenamenti passati del piano settimanale in allenamenti svolti.
-- Eseguire dopo piano-periodo.sql. Si può rieseguire.
-- Ogni data viene creata una sola volta: se l'allenatore la cancella, non ricompare.

-- Da quando vale la registrazione automatica: niente arretrati precedenti all'installazione.
create table if not exists archivio_associazioni.registrazione_allenamenti (
  unico boolean primary key default true check (unico),
  dal date not null default (now() at time zone 'Europe/Rome')::date
);
insert into archivio_associazioni.registrazione_allenamenti default values on conflict do nothing;

create table if not exists archivio_associazioni.allenamenti_generati (
  piano_id bigint not null references archivio_associazioni.piano_settimanale(id) on delete cascade,
  data date not null,
  allenamento_id bigint,
  primary key (piano_id, data)
);

alter table archivio_associazioni.registrazione_allenamenti enable row level security;
alter table archivio_associazioni.allenamenti_generati enable row level security;
revoke all on archivio_associazioni.registrazione_allenamenti, archivio_associazioni.allenamenti_generati
  from public, anon, authenticated;

create or replace function public.allenamenti_dal_piano(p_codice text) returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  v_ass bigint;
  v_ora timestamp := now() at time zone 'Europe/Rome';
  v_dal date;
  v_nuovo bigint;
  v_totale integer := 0;
  r record;
begin
  select id into v_ass from archivio_associazioni.associazioni where codice = p_codice;
  if auth.uid() is null or v_ass is null or not (
      exists (select 1 from archivio_associazioni.amministratori where associazione_id = v_ass and user_id = auth.uid())
      or exists (select 1 from archivio_associazioni.responsabili_sezione where associazione_id = v_ass and user_id = auth.uid())
      or exists (select 1 from archivio_associazioni.allenatori where associazione_id = v_ass and user_id = auth.uid())) then
    raise exception 'Accesso non autorizzato';
  end if;
  select dal into v_dal from archivio_associazioni.registrazione_allenamenti;

  for r in
    select p.id as piano_id, s.id as squadra_id, g::date as data,
      least(600, greatest(1, (extract(epoch from p.fine - p.inizio) / 60)::integer)) as durata,
      p.struttura || ' ' || to_char(p.inizio, 'HH24:MI') || '–' || to_char(p.fine, 'HH24:MI') as note
    from archivio_associazioni.piano_settimanale p
    join archivio_associazioni.squadre s
      on s.associazione_id = p.associazione_id and lower(trim(s.nome)) = lower(trim(p.squadra))
    cross join lateral generate_series(
      -- al massimo un anno indietro
      greatest(coalesce(p.data_inizio, v_dal), v_dal, v_ora::date - 365),
      least(coalesce(p.data_fine, v_ora::date), v_ora::date), interval '1 day') g
    where p.associazione_id = v_ass
      and extract(isodow from g) = p.giorno
      and g::date + p.fine <= v_ora
      -- un allenamento già inserito a mano quel giorno non viene raddoppiato
      and not exists (select 1 from archivio_associazioni.allenamenti a
        where a.squadra_id = s.id and a.data = g::date and not exists (
          select 1 from archivio_associazioni.allenamenti_generati x where x.allenamento_id = a.id))
    order by g, p.inizio
  loop
    insert into archivio_associazioni.allenamenti_generati (piano_id, data)
    values (r.piano_id, r.data) on conflict do nothing;
    if found then
      insert into archivio_associazioni.allenamenti (associazione_id, squadra_id, data, durata_minuti, note)
      values (v_ass, r.squadra_id, r.data, r.durata, left(r.note, 1000))
      returning id into v_nuovo;
      update archivio_associazioni.allenamenti_generati set allenamento_id = v_nuovo
      where piano_id = r.piano_id and data = r.data;
      v_totale := v_totale + 1;
    end if;
  end loop;
  return v_totale;
end;
$$;

revoke all on function public.allenamenti_dal_piano(text) from public, anon, authenticated;
grant execute on function public.allenamenti_dal_piano(text) to authenticated;
