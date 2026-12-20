begin;

alter table public.bulusma_kabilelileri
    add column revizyon integer not null default 1 check (revizyon > 0),
    add column gorevlendiren_id uuid references public.profiles(id),
    add column gorevlendirme_at timestamptz;

-- Unique revision tokens prevent stale writes after delete/recreate.
create sequence public.bulusma_gorev_revizyon_seq as integer start with 2;
revoke all on sequence public.bulusma_gorev_revizyon_seq from public, anon, authenticated;
alter table public.bulusma_kabilelileri alter column revizyon set default nextval('public.bulusma_gorev_revizyon_seq'::regclass);

-- Shared authorization and event lock for all assignment writes.
create function public.bulusma_gorev_yetkisi(hedef uuid, yazma boolean)
returns public.bulusmalar
language plpgsql volatile security invoker set search_path = '' as $$
declare
    b public.bulusmalar%rowtype;
    kimlik uuid := auth.uid();
begin
    if kimlik is null then
        raise exception using errcode = '42501', message = 'gorev_yetkisi_gerekli';
    end if;
    if yazma then
        if current_setting('transaction_isolation') <> 'read committed' then
            raise exception using errcode = '0A000', message = 'read_committed_gerekli';
        end if;
        select * into b from public.bulusmalar where id = hedef for update;
    else
        select * into b from public.bulusmalar where id = hedef;
    end if;
    if not found then
        raise exception using errcode = '42501', message = 'gorev_yetkisi_gerekli';
    end if;
    if yazma then
        perform 1 from public.profiles p where p.id = kimlik
        and (p.is_admin is true or (b.sorumlu_id = kimlik and p.rol = 'kabileli')) for share;
    else
        perform 1 from public.profiles p where p.id = kimlik
        and (p.is_admin is true or (b.sorumlu_id = kimlik and p.rol = 'kabileli'));
    end if;
    if not found then
        raise exception using errcode = '42501', message = 'gorev_yetkisi_gerekli';
    end if;
    return b;
end;
$$;
revoke all on function public.bulusma_gorev_yetkisi(uuid,boolean) from public, anon, authenticated;

-- Protect draft capacity changes too, including publication.
create function public.bulusma_kapasite_koru()
returns trigger language plpgsql volatile security invoker set search_path = '' as $$
begin
    if new.kapasite is not null and new.kapasite < public.bulusma_doluluk(new.id,null) then
        raise exception using errcode = 'PT409', message = 'kapasite_dolulugun_altinda';
    end if;
    return new;
end;
$$;
revoke all on function public.bulusma_kapasite_koru() from public, anon, authenticated;
create trigger bulusma_kapasite_koru_trigger before update of kapasite,durum on public.bulusmalar
for each row execute function public.bulusma_kapasite_koru();

create function public.bulusma_kabilelileri_listele(hedef uuid)
returns setof public.bulusma_kabilelileri
language plpgsql volatile security definer set search_path = '' as $$
begin
    perform public.bulusma_gorev_yetkisi(hedef,false);
    return query select g.* from public.bulusma_kabilelileri g
    where g.bulusma_id = hedef order by g.kullanici_id;
end;
$$;

-- expected = 0 means create only; positive means update only.
create function public.bulusma_kabileli_gorevlendir(hedef uuid, kisi uuid, beklenen integer, yeni_gorev text)
returns integer language plpgsql volatile security definer set search_path = '' as $$
declare
    b public.bulusmalar%rowtype;
    g public.bulusma_kabilelileri%rowtype;
    mevcut boolean;
    sonuc integer;
    metin text := nullif(btrim(yeni_gorev),'');
begin
    b := public.bulusma_gorev_yetkisi(hedef,true);
    if kisi is null or beklenen is null or beklenen < 0 or char_length(metin) > 500 then
        raise exception using errcode = '22023', message = 'gecersiz_parametre';
    end if;
    if b.durum not in ('taslak','yayinlandi') or b.baslangic_at <= clock_timestamp() then
        raise exception using errcode = 'PT409', message = 'gorevlendirme_kapali';
    end if;
    perform 1 from public.profiles p where p.id = kisi and p.rol = 'kabileli' for share;
    if not found then
        raise exception using errcode = 'PT409', message = 'kabileli_gerekli';
    end if;
    select * into g from public.bulusma_kabilelileri x where x.bulusma_id = hedef and x.kullanici_id = kisi for update;
    mevcut := found;
    if (mevcut and g.revizyon <> beklenen) or (not mevcut and beklenen <> 0) then
        raise exception using errcode = 'PT409', message = 'revizyon_cakismasi';
    end if;
    if mevcut and g.gorev is not distinct from metin then return g.revizyon; end if;
    if not mevcut and b.kapasite is not null and public.bulusma_doluluk(hedef,kisi) >= b.kapasite then
        raise exception using errcode = 'PT409', message = 'kontenjan_dolu';
    end if;
    if b.baslangic_at <= clock_timestamp() then
        raise exception using errcode = 'PT409', message = 'gorevlendirme_kapali';
    end if;
    if mevcut then
        update public.bulusma_kabilelileri x set gorev = metin, revizyon = nextval('public.bulusma_gorev_revizyon_seq'::regclass)
        where x.bulusma_id = hedef and x.kullanici_id = kisi returning x.revizyon into sonuc;
    else
        insert into public.bulusma_kabilelileri(bulusma_id,kullanici_id,gorev,gorevlendiren_id,gorevlendirme_at)
        values(hedef,kisi,metin,auth.uid(),clock_timestamp()) returning revizyon into sonuc;
    end if;
    return sonuc;
end;
$$;

create function public.bulusma_kabileli_gorevden_al(hedef uuid,kisi uuid,beklenen integer)
returns boolean language plpgsql volatile security definer set search_path = '' as $$
declare
    b public.bulusmalar%rowtype;
    g public.bulusma_kabilelileri%rowtype;
begin
    b := public.bulusma_gorev_yetkisi(hedef,true);
    if kisi is null or beklenen is null or beklenen < 1 then
        raise exception using errcode = '22023', message = 'gecersiz_parametre';
    end if;
    if b.durum not in ('taslak','yayinlandi') or b.baslangic_at <= clock_timestamp() then
        raise exception using errcode = 'PT409', message = 'gorevlendirme_kapali';
    end if;
    select * into g from public.bulusma_kabilelileri x where x.bulusma_id = hedef and x.kullanici_id = kisi for update;
    if not found or g.revizyon <> beklenen then
        raise exception using errcode = 'PT409', message = 'revizyon_cakismasi';
    end if;
    if g.hazir_bulundu or exists(select 1 from public.ruh_gecidi_oturumlari s where s.bulusma_id = hedef and kisi = any(s.acan_kabileliler)) then
        raise exception using errcode = 'PT409', message = 'gorev_kaydi_kilitli';
    end if;
    if b.baslangic_at <= clock_timestamp() then
        raise exception using errcode = 'PT409', message = 'gorevlendirme_kapali';
    end if;
    delete from public.bulusma_kabilelileri x where x.bulusma_id = hedef and x.kullanici_id = kisi;
    return true;
end;
$$;

create function public.bulusma_kabileli_hazirlik_onayla(hedef uuid,kisi uuid,beklenen integer,hazir boolean)
returns integer language plpgsql volatile security definer set search_path = '' as $$
declare
    b public.bulusmalar%rowtype;
    g public.bulusma_kabilelileri%rowtype;
    sonuc integer;
begin
    b := public.bulusma_gorev_yetkisi(hedef,true);
    if kisi is null or beklenen is null or beklenen < 1 or hazir is null then
        raise exception using errcode = '22023', message = 'gecersiz_parametre';
    end if;
    if b.durum not in ('yayinlandi','gerceklesiyor') or b.ortam not in ('fiziksel','karma') or (b.bitis_at is not null and b.bitis_at <= clock_timestamp()) then
        raise exception using errcode = 'PT409', message = 'hazirlik_onayi_kapali';
    end if;
    if hazir then
        perform 1 from public.profiles p where p.id = kisi and p.rol = 'kabileli' for share;
        if not found then raise exception using errcode = 'PT409', message = 'kabileli_gerekli'; end if;
    end if;
    select * into g from public.bulusma_kabilelileri x where x.bulusma_id = hedef and x.kullanici_id = kisi for update;
    if not found or g.revizyon <> beklenen then
        raise exception using errcode = 'PT409', message = 'revizyon_cakismasi';
    end if;
    if g.hazir_bulundu = hazir then return g.revizyon; end if;
    if exists(select 1 from public.ruh_gecidi_oturumlari s where s.bulusma_id = hedef and kisi = any(s.acan_kabileliler)) then
        raise exception using errcode = 'PT409', message = 'gorev_kaydi_kilitli';
    end if;
    if b.bitis_at is not null and b.bitis_at <= clock_timestamp() then
        raise exception using errcode = 'PT409', message = 'hazirlik_onayi_kapali';
    end if;
    update public.bulusma_kabilelileri x set hazir_bulundu = hazir,
        hazirlik_onay_at = case when hazir then clock_timestamp() else null end,
        onaylayan_id = case when hazir then auth.uid() else null end,
        revizyon = nextval('public.bulusma_gorev_revizyon_seq'::regclass)
    where x.bulusma_id = hedef and x.kullanici_id = kisi returning x.revizyon into sonuc;
    return sonuc;
end;
$$;

revoke all on function public.bulusma_kabilelileri_listele(uuid), public.bulusma_kabileli_gorevlendir(uuid,uuid,integer,text), public.bulusma_kabileli_gorevden_al(uuid,uuid,integer), public.bulusma_kabileli_hazirlik_onayla(uuid,uuid,integer,boolean) from public, anon, authenticated;
grant execute on function public.bulusma_kabilelileri_listele(uuid), public.bulusma_kabileli_gorevlendir(uuid,uuid,integer,text), public.bulusma_kabileli_gorevden_al(uuid,uuid,integer), public.bulusma_kabileli_hazirlik_onayla(uuid,uuid,integer,boolean) to authenticated;
commit;
