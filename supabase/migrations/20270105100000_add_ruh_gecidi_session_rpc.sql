begin isolation level repeatable read;

-- Capacity checks must observe assignments committed before the event lock.
create or replace function public.bulusma_kapasite_koru()
returns trigger language plpgsql volatile security invoker set search_path = '' as $$
begin
    if current_setting('transaction_isolation') <> 'read committed' then
        raise exception using errcode = '0A000', message = 'read_committed_gerekli';
    end if;
    if new.kapasite is not null and new.kapasite < public.bulusma_doluluk(new.id,null) then
        raise exception using errcode = 'PT409', message = 'kapasite_dolulugun_altinda';
    end if;
    return new;
end;
$$;

-- The selected array is a fresh physical-presence attestation by the actor.
-- Expected event revision prevents stale opening requests after a close.
create function public.ruh_gecidi_ac(hedef uuid, beklenen integer, kabileliler uuid[])
returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare
    b public.bulusmalar%rowtype;
    kisi uuid;
    sonuc uuid;
    an timestamptz;
begin
    b := public.bulusma_gorev_yetkisi(hedef,true);
    if beklenen is null or beklenen < 1 or not public.ruh_gecidi_kabilelileri_gecerli(kabileliler) then
        raise exception using errcode = '22023', message = 'gecersiz_parametre';
    end if;
    if b.revizyon <> beklenen then
        raise exception using errcode = 'PT409', message = 'revizyon_cakismasi';
    end if;
    if not b.ruh_gecidi_planli or b.ortam not in ('fiziksel','karma') or b.durum not in ('yayinlandi','gerceklesiyor') then
        raise exception using errcode = 'PT409', message = 'ruh_gecidi_acilis_kapali';
    end if;
    if exists(select 1 from public.ruh_gecidi_oturumlari s where s.bulusma_id = hedef and s.kapanis_at is null) then
        raise exception using errcode = 'PT409', message = 'ruh_gecidi_zaten_acik';
    end if;
    for kisi in select u from unnest(kabileliler) as t(u) order by u loop
        perform 1 from public.profiles p where p.id = kisi and p.rol = 'kabileli' for share;
        if not found then
            raise exception using errcode = 'PT409', message = 'kabileli_gerekli';
        end if;
        perform 1 from public.bulusma_kabilelileri g where g.bulusma_id = hedef and g.kullanici_id = kisi and g.hazir_bulundu for update;
        if not found then
            raise exception using errcode = 'PT409', message = 'hazir_kabileli_gerekli';
        end if;
    end loop;
    an := clock_timestamp();
    if an < b.baslangic_at or (b.bitis_at is not null and an >= b.bitis_at) then
        raise exception using errcode = 'PT409', message = 'ruh_gecidi_acilis_kapali';
    end if;
    insert into public.ruh_gecidi_oturumlari(bulusma_id,acilis_at,acilisi_onaylayan_id,acan_kabileliler)
    values(hedef,an,auth.uid(),kabileliler) returning id into sonuc;
    update public.bulusmalar set durum = 'gerceklesiyor', revizyon = revizyon + 1, updated_at = an where id = hedef;
    return sonuc;
end;
$$;

-- Closing a specific session cannot accidentally close a newer session.
create function public.ruh_gecidi_kapat(hedef uuid, oturum uuid)
returns boolean language plpgsql volatile security definer set search_path = '' as $$
declare
    b public.bulusmalar%rowtype;
    s public.ruh_gecidi_oturumlari%rowtype;
    an timestamptz;
begin
    b := public.bulusma_gorev_yetkisi(hedef,true);
    if oturum is null then
        raise exception using errcode = '22023', message = 'gecersiz_parametre';
    end if;
    select * into s from public.ruh_gecidi_oturumlari x where x.id = oturum and x.bulusma_id = hedef for update;
    if not found then
        raise exception using errcode = 'PT409', message = 'oturum_bulunamadi';
    end if;
    if s.kapanis_at is not null then return true; end if;
    an := greatest(clock_timestamp(),s.acilis_at);
    update public.ruh_gecidi_oturumlari set kapanis_at = an, kapanisi_onaylayan_id = auth.uid() where id = oturum;
    update public.bulusmalar set revizyon = revizyon + 1, updated_at = an where id = hedef;
    return true;
end;
$$;

-- Full opening/closing audit is restricted to event managers.
create function public.ruh_gecidi_oturumlari_listele(hedef uuid)
returns setof public.ruh_gecidi_oturumlari
language plpgsql volatile security definer set search_path = '' as $$
begin
    perform public.bulusma_gorev_yetkisi(hedef,false);
    return query select s.* from public.ruh_gecidi_oturumlari s where s.bulusma_id = hedef order by s.acilis_at desc,s.id;
end;
$$;

revoke all on function public.ruh_gecidi_ac(uuid,integer,uuid[]), public.ruh_gecidi_kapat(uuid,uuid), public.ruh_gecidi_oturumlari_listele(uuid) from public, anon, authenticated;
grant execute on function public.ruh_gecidi_ac(uuid,integer,uuid[]), public.ruh_gecidi_kapat(uuid,uuid), public.ruh_gecidi_oturumlari_listele(uuid) to authenticated;
commit;
