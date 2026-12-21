begin;

create table public.bulusma_duzenleme_gecmisi (
    id uuid primary key default gen_random_uuid(),
    bulusma_id uuid not null references public.bulusmalar(id),
    islem_yapan_id uuid not null references public.profiles(id),
    created_at timestamptz not null default clock_timestamp(),
    onceki_revizyon integer not null check (onceki_revizyon > 0),
    yeni_revizyon integer not null check (yeni_revizyon = onceki_revizyon + 1),
    onceki_icerik jsonb not null,
    yeni_icerik jsonb not null,
    unique (bulusma_id, yeni_revizyon)
);
alter table public.bulusma_duzenleme_gecmisi enable row level security;
revoke all on table public.bulusma_duzenleme_gecmisi from public, anon, authenticated;

create trigger bulusma_duzenleme_gecmisi_koru
before update or delete on public.bulusma_duzenleme_gecmisi
for each row execute function public.bulusma_durum_gecmisi_koru();
create trigger bulusma_duzenleme_gecmisi_truncate_koru
before truncate on public.bulusma_duzenleme_gecmisi
for each statement execute function public.bulusma_durum_gecmisi_koru();

create or replace function public.bulusma_guncelle(
    hedef uuid, beklenen integer,
    yeni_baslik text,
    yeni_aciklama text,
    yeni_tur text,
    yeni_ortam text,
    yeni_gecit_noktasi_id uuid,
    yeni_mekan_aciklamasi text,
    yeni_baslangic_at timestamptz,
    yeni_bitis_at timestamptz,
    yeni_basvuru_baslangic_at timestamptz,
    yeni_basvuru_bitis_at timestamptz,
    yeni_kapasite integer,
    yeni_ruh_gecidi_planli boolean,
    yeni_katilim_kosulu text,
    yeni_gizlilik_seviyesi text,
    yeni_sorumlu_id uuid,
    yeni_gorsel_url text
)
returns integer language plpgsql security definer set search_path = ''
as $function$
declare
    kimlik uuid := auth.uid();
    mevcut public.bulusmalar%rowtype;
    yeni public.bulusmalar%rowtype;
    oturum_var boolean;
    katilim_var boolean;
begin
    if kimlik is null or not coalesce(public.is_admin(), false) then
        raise exception using errcode='42501', message='yonetici_yetkisi_gerekli';
    end if;
    if hedef is null or beklenen is null or beklenen < 1 then
        raise exception using errcode='22023', message='gecersiz_parametre';
    end if;
    select * into mevcut from public.bulusmalar where id=hedef for update;
    if not found then
        raise exception using errcode='P0002', message='bulusma_bulunamadi';
    end if;
    perform 1 from public.profiles p where p.id=kimlik and p.is_admin is true for share;
    if not found then
        raise exception using errcode='42501', message='yonetici_yetkisi_gerekli';
    end if;
    if mevcut.revizyon <> beklenen then
        raise exception using errcode='PT409', message='revizyon_cakismasi';
    end if;
    if current_setting('transaction_isolation') <> 'read committed' then
        raise exception using errcode='0A000', message='read_committed_gerekli';
    end if;
    yeni := mevcut;
    yeni.baslik := btrim(yeni_baslik);
    yeni.aciklama := coalesce(yeni_aciklama, '');
    yeni.tur := yeni_tur;
    yeni.ortam := yeni_ortam;
    yeni.gecit_noktasi_id := yeni_gecit_noktasi_id;
    yeni.mekan_aciklamasi := yeni_mekan_aciklamasi;
    yeni.baslangic_at := yeni_baslangic_at;
    yeni.bitis_at := yeni_bitis_at;
    yeni.basvuru_baslangic_at := yeni_basvuru_baslangic_at;
    yeni.basvuru_bitis_at := yeni_basvuru_bitis_at;
    yeni.kapasite := yeni_kapasite;
    yeni.ruh_gecidi_planli := yeni_ruh_gecidi_planli;
    yeni.katilim_kosulu := yeni_katilim_kosulu;
    yeni.gizlilik_seviyesi := yeni_gizlilik_seviyesi;
    yeni.sorumlu_id := yeni_sorumlu_id;
    yeni.gorsel_url := nullif(btrim(yeni_gorsel_url), '');
    if yeni is not distinct from mevcut then return mevcut.revizyon; end if;

    if yeni.gorsel_url is distinct from mevcut.gorsel_url
       and yeni.gorsel_url is not null
       and (char_length(yeni.gorsel_url)>2048 or yeni.gorsel_url !~ '^https://[A-Za-z0-9][A-Za-z0-9.-]*(:443)?/[^[:space:]<>"\\]*$') then
        raise exception using errcode='22023', message='gecersiz_gorsel_url';
    end if;

    if yeni.sorumlu_id is distinct from mevcut.sorumlu_id then
        if yeni.sorumlu_id is null then
            if mevcut.durum in ('yayinlandi','gerceklesiyor') then
                raise exception using errcode='22023', message='sorumlu_gerekli';
            end if;
        else
            perform 1 from public.profiles p
            where p.id=yeni.sorumlu_id and (p.is_admin is true or p.rol='kabileli')
            for share;
            if not found then
                raise exception using errcode='22023', message='gecersiz_sorumlu';
            end if;
        end if;
    end if;

    -- Mevcut basvurular silinmez veya otomatik olarak yeniden degerlendirilmez.
    select exists(select 1 from public.ruh_gecidi_oturumlari s where s.bulusma_id=hedef)
        into oturum_var;
    select exists(select 1 from public.bulusma_katilimlari k
        where k.bulusma_id=hedef and k.katilim_durumu <> 'bekleniyor')
        into katilim_var;
    if (oturum_var or katilim_var) and yeni.tur is distinct from mevcut.tur then
        raise exception using errcode='PT409', message='bulusma_turu_gecmisle_kilitli';
    end if;
    if oturum_var and
        (yeni.ruh_gecidi_planli is not true or yeni.ortam not in ('fiziksel','karma')) then
        raise exception using errcode='PT409', message='ruh_gecidi_gecmisi_korunmali';
    end if;
    if mevcut.durum in ('gerceklesiyor','tamamlandi')
       and yeni.ruh_gecidi_planli is distinct from mevcut.ruh_gecidi_planli then
        raise exception using errcode='PT409', message='ruh_gecidi_plani_kilitli';
    end if;
    if yeni.baslangic_at is distinct from mevcut.baslangic_at then
        if (mevcut.durum in ('gerceklesiyor','tamamlandi') and yeni.baslangic_at > clock_timestamp())
           or exists(select 1 from public.ruh_gecidi_oturumlari s where s.bulusma_id=hedef and s.acilis_at < yeni.baslangic_at)
           or exists(select 1 from public.bulusma_katilimlari k where k.bulusma_id=hedef and k.katilim_onay_at < yeni.baslangic_at)
           or exists(select 1 from public.bulusma_durum_gecmisi g where g.bulusma_id=hedef and g.yeni_durum='gerceklesiyor' and g.islem_at < yeni.baslangic_at)
        then
            raise exception using errcode='PT409', message='baslangic_gecmisle_celisiyor';
        end if;
    end if;
    if yeni.bitis_at is distinct from mevcut.bitis_at and yeni.bitis_at is not null
       and exists(select 1 from public.ruh_gecidi_oturumlari s where s.bulusma_id=hedef and s.acilis_at >= yeni.bitis_at) then
        raise exception using errcode='PT409', message='bitis_gecmisle_celisiyor';
    end if;

    -- Var olan CHECK, FK ve kapasite trigger'lari aynen calisir.
    update public.bulusmalar
    set baslik = yeni.baslik,
        aciklama = yeni.aciklama,
        tur = yeni.tur,
        ortam = yeni.ortam,
        gecit_noktasi_id = yeni.gecit_noktasi_id,
        mekan_aciklamasi = yeni.mekan_aciklamasi,
        baslangic_at = yeni.baslangic_at,
        bitis_at = yeni.bitis_at,
        basvuru_baslangic_at = yeni.basvuru_baslangic_at,
        basvuru_bitis_at = yeni.basvuru_bitis_at,
        kapasite = yeni.kapasite,
        ruh_gecidi_planli = yeni.ruh_gecidi_planli,
        katilim_kosulu = yeni.katilim_kosulu,
        gizlilik_seviyesi = yeni.gizlilik_seviyesi,
        sorumlu_id = yeni.sorumlu_id,
        gorsel_url = yeni.gorsel_url,
        revizyon = mevcut.revizyon + 1,
        updated_at = clock_timestamp()
    where id = hedef returning * into yeni;

    insert into public.bulusma_duzenleme_gecmisi
        (bulusma_id,islem_yapan_id,onceki_revizyon,yeni_revizyon,onceki_icerik,yeni_icerik)
    values (hedef,kimlik,mevcut.revizyon,yeni.revizyon,to_jsonb(mevcut),to_jsonb(yeni));
    return yeni.revizyon;
end;
$function$;

create or replace function public.bulusma_gorsel_guncelle(
    hedef uuid, beklenen integer, yeni_gorsel_url text
)
returns integer language plpgsql security definer set search_path = ''
as $function$
declare b public.bulusmalar%rowtype;
begin
    if auth.uid() is null or not coalesce(public.is_admin(),false) then
        raise exception using errcode='42501', message='yonetici_yetkisi_gerekli';
    end if;
    if hedef is null or beklenen is null or beklenen < 1 then
        raise exception using errcode='22023', message='gecersiz_parametre';
    end if;
    select * into b from public.bulusmalar where id=hedef for update;
    if not found then raise exception using errcode='P0002', message='bulusma_bulunamadi'; end if;
    return public.bulusma_guncelle(hedef,beklenen,b.baslik, b.aciklama, b.tur, b.ortam, b.gecit_noktasi_id, b.mekan_aciklamasi, b.baslangic_at, b.bitis_at, b.basvuru_baslangic_at, b.basvuru_bitis_at, b.kapasite, b.ruh_gecidi_planli, b.katilim_kosulu, b.gizlilik_seviyesi, b.sorumlu_id, yeni_gorsel_url);
end;
$function$;

revoke all on function public.bulusma_guncelle(uuid, integer, text, text, text, text, uuid, text, timestamptz, timestamptz, timestamptz, timestamptz, integer, boolean, text, text, uuid, text),
    public.bulusma_gorsel_guncelle(uuid,integer,text) from public, anon, authenticated;
grant execute on function public.bulusma_guncelle(uuid, integer, text, text, text, text, uuid, text, timestamptz, timestamptz, timestamptz, timestamptz, integer, boolean, text, text, uuid, text),
    public.bulusma_gorsel_guncelle(uuid,integer,text) to authenticated;

notify pgrst, 'reload schema';

commit;
