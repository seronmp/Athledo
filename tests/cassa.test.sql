\set ON_ERROR_STOP on
begin;
insert into auth.users (id, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-0000000000c1','admin@k.test',now()),
  ('00000000-0000-0000-0000-0000000000c2','fremd@k.test',now());
insert into archivio_associazioni.associazioni (codice, nome) values ('t-k','K'), ('t-x','X');
insert into archivio_associazioni.amministratori
  select id, '00000000-0000-0000-0000-0000000000c1' from archivio_associazioni.associazioni where codice='t-k';
insert into archivio_associazioni.amministratori
  select id, '00000000-0000-0000-0000-0000000000c2' from archivio_associazioni.associazioni where codice='t-x';
do $$
declare r jsonb; v_id bigint; v_dovuta bigint; v_ass bigint; v_atleta bigint; v_quota bigint; v_squadra bigint;
  oggi date := (now() at time zone 'Europe/Rome')::date;
begin
  select id into v_ass from archivio_associazioni.associazioni where codice='t-k';
  insert into archivio_associazioni.squadre (associazione_id, nome) values (v_ass, 'U10') returning id into v_squadra;
  insert into archivio_associazioni.atleti_portale (associazione_id, squadra_id, nome) values (v_ass, v_squadra, 'Test Kind') returning id into v_atleta;
  insert into archivio_associazioni.quote (associazione_id, titolo, importo_centesimi) values (v_ass, 'Beitrag', 5000) returning id into v_quota;
  insert into archivio_associazioni.quote_dovute (associazione_id, quota_id, atleta_id, stato, metodo, pagato_il)
    values (v_ass, v_quota, v_atleta, 'paid', 'manual', now()) returning id into v_dovuta;

  perform set_config('request.uid', '00000000-0000-0000-0000-0000000000c2', true);
  begin perform public.cassa('t-k', 'elenco'); raise exception 'fremder Admin darf nicht';
  exception when insufficient_privilege then null; end;

  perform set_config('request.uid', '00000000-0000-0000-0000-0000000000c1', true);
  r := public.cassa('t-k', 'elenco');
  if r->'impostazioni' <> 'null'::jsonb or jsonb_array_length(r->'movimenti') <> 0 then raise exception 'ohne Anfangssaldo leer: %', r; end if;
  begin perform public.cassa('t-k','aggiungi', jsonb_build_object('data',oggi,'tipo','uscita','importo_centesimi',1,'conto','banca','descrizione','x'));
    raise exception 'ohne Anfangssaldo gebucht';
  exception when others then if sqlerrm <> 'Manca il saldo iniziale' then raise; end if; end;

  perform public.cassa('t-k','impostazioni', jsonb_build_object('data_inizio',oggi,'banca_centesimi',100000,'contanti_centesimi',2000));
  perform public.cassa('t-k','aggiungi', jsonb_build_object('data',oggi,'tipo','uscita','importo_centesimi',3000,'conto','banca','categoria','Material','descrizione','Bälle'));
  perform public.cassa('t-k','aggiungi', jsonb_build_object('data',oggi,'tipo','entrata','importo_centesimi',700,'conto','contanti','descrizione','Fest'));
  perform public.cassa('t-k','aggiungi', jsonb_build_object('data',oggi,'tipo','giroconto','importo_centesimi',500,'conto','contanti','descrizione','Einzahlung'));
  r := public.cassa('t-k', 'elenco');
  -- Bank 1000 + 50 Beitrag - 30 + 5 = 1025; Kasse 20 + 7 - 5 = 22
  if (r->'saldo'->>'banca')::int <> 102500 or (r->'saldo'->>'contanti')::int <> 2200 then raise exception 'Saldo %', r->'saldo'; end if;
  if jsonb_array_length(r->'movimenti') <> 4 then raise exception 'Buchungen'; end if;
  perform public.cassa('t-k','conto_quota', jsonb_build_object('id',v_dovuta,'conto','contanti'));
  select (x->>'id')::bigint into v_id from jsonb_array_elements(r->'movimenti') x where x->>'descrizione' = 'Bälle';
  perform public.cassa('t-k','annulla', jsonb_build_object('id',v_id));
  r := public.cassa('t-k', 'elenco');
  if (r->'saldo'->>'banca')::int <> 100500 or (r->'saldo'->>'contanti')::int <> 7200 then raise exception 'nach Storno %', r->'saldo'; end if;
  if jsonb_array_length(r->'movimenti') <> 4 then raise exception 'Storno bleibt sichtbar'; end if;
  begin perform public.cassa('t-k','annulla', jsonb_build_object('id',v_id)); raise exception 'doppelt storniert';
  exception when others then if sqlerrm <> 'Registrazione non disponibile' then raise; end if; end;
  begin perform public.cassa('t-k','aggiungi', jsonb_build_object('data',oggi - 1,'tipo','uscita','importo_centesimi',1,'conto','banca','descrizione','x'));
    raise exception 'vor Anfangsdatum gebucht';
  exception when others then if sqlerrm <> 'Data non valida' then raise; end if; end;
  begin perform public.cassa('t-k','aggiungi', jsonb_build_object('data',oggi,'tipo','uscita','importo_centesimi',-5,'conto','banca','descrizione','x'));
    raise exception 'negativer Betrag';
  exception when check_violation then null; end;

  -- nächstes Jahr: Übertrag = heutiger Gesamtstand
  r := public.cassa('t-k','elenco', jsonb_build_object('anno', extract(year from oggi)::int + 1));
  if (r->>'riporto_centesimi')::int <> 107700 or jsonb_array_length(r->'movimenti') <> 0 then raise exception 'Übertrag %', r; end if;

  -- andere Vereine sehen nichts davon und können nicht stornieren
  perform set_config('request.uid', '00000000-0000-0000-0000-0000000000c2', true);
  if jsonb_array_length(public.cassa('t-x','elenco')->'movimenti') <> 0 then raise exception 'fremde Buchungen'; end if;
  begin perform public.cassa('t-x','conto_quota', jsonb_build_object('id',v_dovuta,'conto','banca')); raise exception 'fremde Quote';
  exception when others then if sqlerrm <> 'Quota non disponibile' then raise; end if; end;
end $$;
rollback;
