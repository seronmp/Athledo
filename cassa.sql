-- Athledo: Kassabuch (libro cassa per associazione). Eseguire dopo pagamenti.sql, sektionen-rechte.sql e moduli.sql. Si può rieseguire.
-- Solo gli amministratori principali (amministratori). Le quote pagate entrano da sole; le altre entrate e le uscite si scrivono a mano.
-- Le registrazioni non si cancellano: si annullano (storno) e restano visibili.
create table if not exists archivio_associazioni.cassa_impostazioni (
  associazione_id bigint primary key references archivio_associazioni.associazioni(id) on delete cascade,
  data_inizio date not null,
  banca_centesimi bigint not null default 0 check (abs(banca_centesimi) <= 1000000000),
  contanti_centesimi bigint not null default 0 check (contanti_centesimi between 0 and 1000000000)
);
create table if not exists archivio_associazioni.cassa_movimenti (
  id bigint generated always as identity primary key,
  associazione_id bigint not null references archivio_associazioni.associazioni(id) on delete cascade,
  data date not null,
  tipo text not null check (tipo in ('entrata', 'uscita', 'giroconto')),
  importo_centesimi bigint not null check (importo_centesimi between 1 and 100000000),
  conto text not null check (conto in ('banca', 'contanti')), -- giroconto: conto di partenza
  categoria text not null default '' check (length(categoria) <= 80),
  descrizione text not null check (length(trim(descrizione)) between 1 and 300),
  sezione_id bigint references archivio_associazioni.sezioni(id) on delete set null,
  creato_il timestamptz not null default now(),
  creato_da uuid not null,
  annullato_il timestamptz
);
create index if not exists cassa_movimenti_ass on archivio_associazioni.cassa_movimenti (associazione_id, data);
alter table archivio_associazioni.cassa_impostazioni enable row level security;
alter table archivio_associazioni.cassa_movimenti enable row level security;
revoke all on archivio_associazioni.cassa_impostazioni, archivio_associazioni.cassa_movimenti from public, anon, authenticated;

-- Conto su cui è arrivata una quota pagata (vuoto = banca).
alter table archivio_associazioni.quote_dovute
  add column if not exists conto_cassa text check (conto_cassa in ('banca', 'contanti'));

-- Nuovo modulo attivabile 'cassa'.
alter table archivio_associazioni.moduli_associazione drop constraint if exists moduli_associazione_moduli_check;
alter table archivio_associazioni.moduli_associazione add constraint moduli_associazione_moduli_check
  check (moduli <@ array['quote','famiglie','comunicazione','sport','impianti','pulmini','certificati','cassa','sponsor']);

create or replace function public.cassa(p_codice text, p_azione text, p_dati jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  v_ass bigint;
  v_imp archivio_associazioni.cassa_impostazioni%rowtype;
  v_oggi date := (now() at time zone 'Europe/Rome')::date;
  v_data date;
  v_tipo text;
  v_sezione bigint;
  v_anno integer;
  v_result jsonb;
begin
  select a.id into v_ass from archivio_associazioni.associazioni a
  join archivio_associazioni.amministratori m on m.associazione_id = a.id
  where a.codice = p_codice and m.user_id = auth.uid();
  if v_ass is null then raise exception 'Accesso non autorizzato' using errcode = '42501'; end if;
  select * into v_imp from archivio_associazioni.cassa_impostazioni where associazione_id = v_ass;

  if p_azione = 'elenco' then
    v_anno := coalesce((p_dati->>'anno')::integer, extract(year from v_oggi)::integer);
    with tutti as (
      select m.id, null::bigint as dovuta_id, m.data, m.tipo, m.importo_centesimi, m.conto, m.categoria,
        m.descrizione, m.sezione_id, m.annullato_il is not null as annullato
      from archivio_associazioni.cassa_movimenti m where m.associazione_id = v_ass
      union all
      select null, d.id, (d.pagato_il at time zone 'Europe/Rome')::date, 'entrata', q.importo_centesimi::bigint,
        coalesce(d.conto_cassa, 'banca'), 'Mitgliedsbeiträge', q.titolo || ' · ' || t.nome, s.sezione_id, false
      from archivio_associazioni.quote_dovute d
      join archivio_associazioni.quote q on q.id = d.quota_id and q.associazione_id = d.associazione_id
      join archivio_associazioni.atleti_portale t on t.id = d.atleta_id and t.associazione_id = d.associazione_id
      left join archivio_associazioni.squadre s on s.id = q.squadra_id
      where d.associazione_id = v_ass and d.stato = 'paid' and d.pagato_il is not null
    ), validi as (
      select *, case conto when 'banca' then 1 else 0 end *
               case tipo when 'entrata' then importo_centesimi else -importo_centesimi end
             + case when tipo = 'giroconto' and conto = 'contanti' then importo_centesimi else 0 end as d_banca,
             case conto when 'contanti' then 1 else 0 end *
               case tipo when 'entrata' then importo_centesimi else -importo_centesimi end
             + case when tipo = 'giroconto' and conto = 'banca' then importo_centesimi else 0 end as d_contanti
      from tutti where not annullato and data >= v_imp.data_inizio
    )
    select jsonb_build_object(
      'anno', v_anno,
      'impostazioni', case when v_imp.associazione_id is null then null else jsonb_build_object(
        'data_inizio', v_imp.data_inizio, 'banca_centesimi', v_imp.banca_centesimi, 'contanti_centesimi', v_imp.contanti_centesimi) end,
      'saldo', (select jsonb_build_object(
          'banca', coalesce(v_imp.banca_centesimi, 0) + coalesce(sum(d_banca), 0),
          'contanti', coalesce(v_imp.contanti_centesimi, 0) + coalesce(sum(d_contanti), 0)) from validi),
      'riporto_centesimi', (select coalesce(v_imp.banca_centesimi, 0) + coalesce(v_imp.contanti_centesimi, 0)
          + coalesce(sum(d_banca + d_contanti), 0) from validi where data < make_date(v_anno, 1, 1)),
      'movimenti', coalesce((select jsonb_agg(jsonb_build_object(
          'id', x.id, 'dovuta_id', x.dovuta_id, 'data', x.data, 'tipo', x.tipo, 'importo_centesimi', x.importo_centesimi,
          'conto', x.conto, 'categoria', x.categoria, 'descrizione', x.descrizione, 'sezione_id', x.sezione_id,
          'annullato', x.annullato) order by x.data desc, x.id desc nulls last, x.dovuta_id desc)
        from tutti x where x.data >= v_imp.data_inizio and extract(year from x.data) = v_anno), '[]'::jsonb),
      'sezioni', coalesce((select jsonb_agg(jsonb_build_object('id', z.id, 'nome', z.nome) order by z.nome)
        from archivio_associazioni.sezioni z where z.associazione_id = v_ass), '[]'::jsonb)
    ) into v_result;
    return v_result;

  elsif p_azione = 'impostazioni' then
    v_data := (p_dati->>'data_inizio')::date;
    if v_data is null or v_data > v_oggi then raise exception 'Data non valida'; end if;
    insert into archivio_associazioni.cassa_impostazioni (associazione_id, data_inizio, banca_centesimi, contanti_centesimi)
    values (v_ass, v_data, (p_dati->>'banca_centesimi')::bigint, (p_dati->>'contanti_centesimi')::bigint)
    on conflict (associazione_id) do update set data_inizio = excluded.data_inizio,
      banca_centesimi = excluded.banca_centesimi, contanti_centesimi = excluded.contanti_centesimi;
  elsif p_azione = 'aggiungi' then
    if v_imp.associazione_id is null then raise exception 'Manca il saldo iniziale'; end if;
    v_data := (p_dati->>'data')::date;
    v_tipo := p_dati->>'tipo';
    if v_data is null or v_data < v_imp.data_inizio or v_data > v_oggi then raise exception 'Data non valida'; end if;
    v_sezione := nullif(p_dati->>'sezione_id', '')::bigint;
    if v_sezione is not null and not exists (select 1 from archivio_associazioni.sezioni
        where id = v_sezione and associazione_id = v_ass) then
      raise exception 'Sezione non disponibile';
    end if;
    insert into archivio_associazioni.cassa_movimenti
      (associazione_id, data, tipo, importo_centesimi, conto, categoria, descrizione, sezione_id, creato_da)
    values (v_ass, v_data, v_tipo, (p_dati->>'importo_centesimi')::bigint, p_dati->>'conto',
      case when v_tipo = 'giroconto' then '' else trim(coalesce(p_dati->>'categoria', '')) end,
      trim(p_dati->>'descrizione'), case when v_tipo = 'giroconto' then null else v_sezione end, auth.uid());
  elsif p_azione = 'annulla' then
    update archivio_associazioni.cassa_movimenti set annullato_il = now()
    where id = (p_dati->>'id')::bigint and associazione_id = v_ass and annullato_il is null;
    if not found then raise exception 'Registrazione non disponibile'; end if;
  elsif p_azione = 'conto_quota' then
    update archivio_associazioni.quote_dovute set conto_cassa = p_dati->>'conto'
    where id = (p_dati->>'id')::bigint and associazione_id = v_ass and stato = 'paid';
    if not found then raise exception 'Quota non disponibile'; end if;
  else
    raise exception 'Operazione non valida';
  end if;
  return jsonb_build_object('ok', true);
end;
$$;
revoke all on function public.cassa(text, text, jsonb) from public, anon, authenticated;
grant execute on function public.cassa(text, text, jsonb) to authenticated;
