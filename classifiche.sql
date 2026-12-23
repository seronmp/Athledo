-- Classifiche per squadra (fotografia importata, non calcolata). Eseguire dopo portale-famiglie.sql.
alter table archivio_associazioni.squadre add column if not exists classifica jsonb;

create or replace function public.classifiche(p_codice text)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'Accesso non autorizzato'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('squadra_id', s.id, 'squadra', s.nome, 'classifica', s.classifica))
    from archivio_associazioni.squadre s
    join archivio_associazioni.associazioni a on a.id = s.associazione_id
    where a.codice = p_codice and s.classifica is not null), '[]');
end;
$$;

revoke all on function public.classifiche(text) from public, anon, authenticated;
grant execute on function public.classifiche(text) to authenticated;
