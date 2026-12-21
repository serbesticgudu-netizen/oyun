begin;

create or replace function public.bulusma_basvuru_uygunlugu(hedef uuid)
returns text language plpgsql stable security invoker set search_path = ''
as $$
declare
    kimlik uuid := auth.uid();
    oyuncu_rolu text;
    etkinlik public.bulusmalar%rowtype;
    onayli_persona boolean;
begin
    select coalesce(p.rol::text, 'ziyaretci') into oyuncu_rolu
    from public.profiles p where p.id = kimlik;
    oyuncu_rolu := coalesce(oyuncu_rolu, 'ziyaretci');
    select b.* into etkinlik from public.bulusmalar b
    where b.id = hedef
    and b.durum in ('yayinlandi','gerceklesiyor','tamamlandi','iptal')
    and (b.gizlilik_seviyesi = 'herkese_acik'
        or (b.gizlilik_seviyesi = 'oyun_arkadasi' and oyuncu_rolu in ('oyun_arkadasi','kabileli'))
        or (b.gizlilik_seviyesi = 'kabileli' and oyuncu_rolu = 'kabileli'));
    if not found then return 'bulusma_erisim_disinda'; end if;
    if etkinlik.durum <> 'yayinlandi' or etkinlik.baslangic_at <= now()
    then return 'basvuru_kapali'; end if;
    if kimlik is null then return 'oturum_gerekli'; end if;
    if not exists (select 1 from public.profiles p where p.id = kimlik)
    then return 'oturum_gerekli'; end if;
    if exists (select 1 from public.bulusma_katilimlari bk where bk.bulusma_id = hedef and bk.kullanici_id = kimlik)
    then return 'mevcut_basvuru'; end if;
    if etkinlik.basvuru_baslangic_at > now() then return 'basvuru_baslamadi'; end if;
    if etkinlik.basvuru_bitis_at <= now() then return 'basvuru_kapali'; end if;
    if etkinlik.katilim_kosulu = 'kabileli' and oyuncu_rolu <> 'kabileli'
    then return 'kabileli_gerekli'; end if;
    if etkinlik.katilim_kosulu = 'ilk_gecis' then
        if oyuncu_rolu not in ('oyun_arkadasi', 'kabileli') then
            return 'oyun_arkadasi_gerekli';
        end if;
        if oyuncu_rolu = 'kabileli' then return 'ilk_gecis_gerekmiyor'; end if;
        if exists (select 1 from public.bulusma_katilimlari bk where bk.kullanici_id = kimlik and bk.ilk_gecis_tamamlandi)
        then return 'ilk_gecis_tamamlanmis'; end if;
    end if;
    -- Gecerli Ilk Gecis kosulu.
    if etkinlik.katilim_kosulu = 'gecis_yapmis'
        and oyuncu_rolu <> 'kabileli'
    then
        if oyuncu_rolu <> 'oyun_arkadasi' then
            return 'oyun_arkadasi_gerekli';
        end if;
        if not exists (
            select 1 from public.bulusma_katilimlari bk
            where bk.kullanici_id = kimlik and bk.ilk_gecis_tamamlandi
        ) then
            return 'gecis_dogrulamasi_bekleniyor';
        end if;
    end if;
    select exists (select 1 from public.karakterler k where k.kullanici_id = kimlik and k.durum = 'tamamlandi') into onayli_persona;
    if (etkinlik.ruh_gecidi_planli or etkinlik.katilim_kosulu = 'ilk_gecis') and not onayli_persona
    then return 'persona_gerekli'; end if;
    return 'uygun';
end;
$$;
revoke all on function public.bulusma_basvuru_uygunlugu(uuid) from public, anon, authenticated;

create or replace function public.bulusma_kabul_uygunlugu(
    hedef uuid,
    oyuncu uuid,
    bagli_persona uuid
)
returns text
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
    etkinlik public.bulusmalar%rowtype;
    oyuncu_rolu text;
    persona_onayli boolean := false;
begin

    -- Cagiran fonksiyon bulusmayi kilitlemis olmali.

    select b.*
    into etkinlik
    from public.bulusmalar b
    where b.id = hedef;

    if not found then
        return 'bulusma_bulunamadi';
    end if;

    -- Oyuncunun guncel rolu.

    select p.rol::text
    into oyuncu_rolu
    from public.profiles p
    where p.id = oyuncu
    for share;

    if not found then
        return 'oyuncu_bulunamadi';
    end if;

    -- Guncel gorunurluk kosullari.

    if not (
        etkinlik.gizlilik_seviyesi = 'herkese_acik'

        or (
            etkinlik.gizlilik_seviyesi =
                'oyun_arkadasi'
            and oyuncu_rolu in (
                'oyun_arkadasi',
                'kabileli'
            )
        )

        or (
            etkinlik.gizlilik_seviyesi = 'kabileli'
            and oyuncu_rolu = 'kabileli'
        )
    ) then
        return 'bulusma_erisim_disinda';
    end if;

    -- Kabileli olma kosulu.

    if etkinlik.katilim_kosulu = 'kabileli'
        and oyuncu_rolu <> 'kabileli'
    then
        return 'kabileli_gerekli';
    end if;

    -- Ilk Gecis uygunlugu.

    if etkinlik.katilim_kosulu = 'ilk_gecis'
    then

        if oyuncu_rolu not in ('oyun_arkadasi', 'kabileli') then
            return 'oyun_arkadasi_gerekli';
        end if;
        if oyuncu_rolu = 'kabileli' then
            return 'ilk_gecis_gerekmiyor';
        end if;

        if exists (
            select 1
            from public.bulusma_katilimlari bk
            where bk.kullanici_id = oyuncu
            and bk.ilk_gecis_tamamlandi
        ) then
            return 'ilk_gecis_tamamlanmis';
        end if;

    end if;

    -- Gecerli Ilk Gecis kosulu.
    if etkinlik.katilim_kosulu = 'gecis_yapmis'
        and oyuncu_rolu <> 'kabileli'
    then
        if oyuncu_rolu <> 'oyun_arkadasi' then
            return 'oyun_arkadasi_gerekli';
        end if;
        perform 1 from public.bulusma_katilimlari bk
        where bk.kullanici_id = oyuncu and bk.ilk_gecis_tamamlandi
        for share;
        if not found then
            return 'gecis_dogrulamasi_bekleniyor';
        end if;
    end if;

    -- Basvuruya bagli personanin guncel durumu.

    if bagli_persona is not null then

        perform 1
        from public.karakterler k
        where k.id = bagli_persona
        and k.kullanici_id = oyuncu
        and k.durum = 'tamamlandi'
        for share;

        persona_onayli := found;

    end if;

    -- Ruh Gecidi icin onayli persona zorunlu.

    if etkinlik.ruh_gecidi_planli
        or etkinlik.katilim_kosulu = 'ilk_gecis'
    then

        if not persona_onayli then
            return 'persona_gerekli';
        end if;

    end if;

    return 'uygun';

end;
$$;

revoke all on function
    public.bulusma_kabul_uygunlugu(
        uuid, uuid, uuid
    )
    from public, anon, authenticated;


commit;
