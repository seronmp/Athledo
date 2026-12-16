-- Collegamento a Google Drive per associazione. Eseguire dopo associazioni.sql.
-- Il refresh token non e' mai leggibile dal frontend: solo la funzione Edge (service role) usa drive_interno.
create table if not exists archivio_associazioni.google_drive (
  associazione_id bigint primary key
    references archivio_associazioni.associazioni(id) on delete cascade,
  refresh_token text not null,
  cartella_id text not null,
  cartella_ricevute_id text,
  email text not null default '',
  collegato_il timestamptz not null default now()
);

alter table archivio_associazioni.google_drive
  add column if not exists cartella_ricevute_id text;

revoke all on all tables in schema archivio_associazioni from public, anon, authenticated;

create or replace function public.drive_interno(
  p_azione text, p_utente uuid, p_dati jsonb default '{}'::jsonb
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_associazione bigint;
  v_drive archivio_associazioni.google_drive%rowtype;
  v_cert archivio_associazioni.certificati%rowtype;
begin
  select a.id into v_associazione
  from archivio_associazioni.associazioni a
  join archivio_associazioni.amministratori m on m.associazione_id = a.id
  where a.codice = p_dati->>'codice' and m.user_id = p_utente;
  if v_associazione is null then raise exception 'Accesso non autorizzato'; end if;

  select * into v_drive from archivio_associazioni.google_drive where associazione_id = v_associazione;

  if p_azione = 'stato' then
    return jsonb_build_object('collegato', v_drive.associazione_id is not null, 'email', coalesce(v_drive.email, ''));
  elsif p_azione = 'token' then
    if v_drive.associazione_id is null then raise exception 'Drive non collegato'; end if;
    return jsonb_build_object('refresh_token', v_drive.refresh_token, 'cartella_id', v_drive.cartella_id,
      'cartella_ricevute_id', v_drive.cartella_ricevute_id);
  elsif p_azione = 'salva_cartella' then
    if v_drive.associazione_id is null then raise exception 'Drive non collegato'; end if;
    if p_dati->>'tipo' = 'certificates' then
      update archivio_associazioni.google_drive set cartella_id = p_dati->>'cartella_id' where associazione_id = v_associazione;
    elsif p_dati->>'tipo' = 'receipts' then
      update archivio_associazioni.google_drive set cartella_ricevute_id = p_dati->>'cartella_id' where associazione_id = v_associazione;
    else
      raise exception 'Tipo non valido';
    end if;
    return jsonb_build_object('ok', true);
  elsif p_azione = 'salva' then
    insert into archivio_associazioni.google_drive (associazione_id, refresh_token, cartella_id, email)
    values (v_associazione, coalesce(p_dati->>'refresh_token', v_drive.refresh_token), p_dati->>'cartella_id', coalesce(p_dati->>'email', ''))
    on conflict (associazione_id) do update
      set refresh_token = excluded.refresh_token, cartella_id = excluded.cartella_id,
          email = excluded.email, collegato_il = now();
    return jsonb_build_object('ok', true);
  elsif p_azione = 'scollega' then
    delete from archivio_associazioni.google_drive where associazione_id = v_associazione;
    return jsonb_build_object('ok', true, 'refresh_token', v_drive.refresh_token);
  elsif p_azione = 'certificato' then
    select * into v_cert from archivio_associazioni.certificati
    where id = (p_dati->>'id')::bigint and associazione_id = v_associazione;
    if not found then raise exception 'Certificato non trovato'; end if;
    return jsonb_build_object('atleta', v_cert.atleta, 'scadenza', v_cert.scadenza,
      'drive_file_id', v_cert.drive_file_id, 'pdf', encode(v_cert.pdf, 'base64'));
  elsif p_azione = 'segna' then
    update archivio_associazioni.certificati set drive_file_id = p_dati->>'drive_file_id'
    where id = (p_dati->>'id')::bigint and associazione_id = v_associazione;
    if not found then raise exception 'Certificato non trovato'; end if;
    return jsonb_build_object('ok', true);
  end if;
  raise exception 'Operazione non valida';
end;
$$;

revoke all on function public.drive_interno(text, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.drive_interno(text, uuid, jsonb) to service_role;
