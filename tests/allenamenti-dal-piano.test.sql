\set ON_ERROR_STOP on
begin;
insert into auth.users (id, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-0000000000f1','admin@p.test',now()),
  ('00000000-0000-0000-0000-0000000000f2','fremd@p.test',now());
insert into archivio_associazioni.associazioni (codice, nome) values ('t-p','P');
insert into archivio_associazioni.amministratori
  select id, '00000000-0000-0000-0000-0000000000f1' from archivio_associazioni.associazioni where codice='t-p';
insert into archivio_associazioni.squadre (associazione_id, nome)
  select id, 'U10' from archivio_associazioni.associazioni where codice='t-p';
update archivio_associazioni.registrazione_allenamenti set dal = current_date - 21;
-- ieri, stesso giorno della settimana da tre settimane
insert into archivio_associazioni.piano_settimanale (associazione_id, giorno, inizio, fine, squadra, struttura)
  select id, extract(isodow from current_date - 1), '17:00', '18:30', 'u10', 'Platz'
  from archivio_associazioni.associazioni where codice='t-p';
do $$
declare n integer; v bigint;
begin
  perform set_config('request.uid', '00000000-0000-0000-0000-0000000000f2', true);
  begin perform public.allenamenti_dal_piano('t-p'); raise exception 'accesso estraneo';
  exception when others then if sqlerrm <> 'Accesso non autorizzato' then raise; end if; end;
  perform set_config('request.uid', '00000000-0000-0000-0000-0000000000f1', true);
  n := public.allenamenti_dal_piano('t-p');
  if n <> 3 then raise exception 'attesi 3, trovati %', n; end if;
  if public.allenamenti_dal_piano('t-p') <> 0 then raise exception 'duplicati'; end if;
  select l.id into v from archivio_associazioni.allenamenti l
    join archivio_associazioni.squadre s on s.id = l.squadra_id
    where l.data = current_date - 1 and l.durata_minuti = 90 and s.nome = 'U10';
  perform public.sport_gestione('t-p','elimina_allenamento', jsonb_build_object('id', v));
  if public.allenamenti_dal_piano('t-p') <> 0 then raise exception 'cancellato ricompare'; end if;
end $$;
rollback;
