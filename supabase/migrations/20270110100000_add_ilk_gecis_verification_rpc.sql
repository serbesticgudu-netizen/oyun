begin;

create function public.ilk_gecis_dogrula(
    hedef uuid,
    basvuru uuid,
    oturum uuid,
    beklenen integer
)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
    etkinlik public.bulusmalar%rowtype;
    katilim public.bulusma_katilimlari%rowtype;
    gecit public.ruh_gecidi_oturumlari%rowtype;
    kimlik uuid := auth.uid();
    uygunluk text;
    sonuc integer;
begin
    -- Yetki ve bulusma kilidi.

    etkinlik :=
        public.bulusma_gorev_yetkisi(hedef, true);

    -- Parametre kontrolu.

    if basvuru is null
       or oturum is null
       or beklenen is null
       or beklenen < 1
    then
        raise exception using
            errcode = '22023',
            message = 'gecersiz_parametre';
    end if;

    -- Yalnizca fiziksel Ilk Gecis bulusmalari.

    if etkinlik.tur <> 'ilk_gecis'
       or not etkinlik.ruh_gecidi_planli
       or etkinlik.ortam not in ('fiziksel', 'karma')
    then
        raise exception using
            errcode = 'PT409',
            message = 'ilk_gecis_bulusmasi_gerekli';
    end if;

    if etkinlik.durum not in (
        'gerceklesiyor',
        'tamamlandi'
    )
    or clock_timestamp() < etkinlik.baslangic_at
    then
        raise exception using
            errcode = 'PT409',
            message = 'ilk_gecis_dogrulama_kapali';
    end if;

    -- Katilim kaydini kilitle.

    select *
    into katilim
    from public.bulusma_katilimlari
    where id = basvuru
    and bulusma_id = hedef
    for update;

    if not found then
        raise exception using
            errcode = 'PT409',
            message = 'katilim_bulunamadi';
    end if;

    if katilim.revizyon <> beklenen then
        raise exception using
            errcode = 'PT409',
            message = 'revizyon_cakismasi';
    end if;

    -- Fiziksel katilim onceden onaylanmis olmali.

    if katilim.basvuru_durumu <> 'kabul_edildi'
       or katilim.katilim_durumu <> 'katildi'
    then
        raise exception using
            errcode = 'PT409',
            message = 'onaylanmis_katilim_gerekli';
    end if;

    -- Ruh Gecidi ayni bulusmaya ait olmali.

    select *
    into gecit
    from public.ruh_gecidi_oturumlari
    where id = oturum
    and bulusma_id = hedef
    for share;

    if not found then
        raise exception using
            errcode = 'PT409',
            message = 'oturum_katilim_uyusmazligi';
    end if;

    -- Ruh Gecidi kapanmadan dogrulama yapilamaz.

    if gecit.kapanis_at is null
       or gecit.kapanis_at > clock_timestamp()
    then
        raise exception using
            errcode = 'PT409',
            message = 'oturum_kapanmamis';
    end if;

    -- Ayni dogrulamanin tekrari.

    if katilim.ilk_gecis_tamamlandi then

        if katilim.ilk_gecis_oturum_id = oturum then
            return katilim.revizyon;
        end if;

        raise exception using
            errcode = 'PT409',
            message = 'ilk_gecis_tamamlanmis';

    end if;

    -- Iptal edilmis ayni katilim kaydi
    -- yeniden dogrulanamaz.

    if exists (
        select 1
        from public.ilk_gecis_denetim_kayitlari d
        where d.katilim_id = basvuru
        and d.islem = 'iptal_edildi'
    ) then
        raise exception using
            errcode = 'PT409',
            message = 'ilk_gecis_dogrulamasi_iptal_edilmis';
    end if;

    -- Guncel oyuncu rolu.

    perform 1
    from public.profiles p
    where p.id = katilim.kullanici_id
    and p.rol = 'oyun_arkadasi'
    for share;

    if not found then
        raise exception using
            errcode = 'PT409',
            message = 'oyun_arkadasi_gerekli';
    end if;

    -- Guncel persona ve basvuru uygunlugu.

    uygunluk :=
        public.bulusma_kabul_uygunlugu(
            hedef,
            katilim.kullanici_id,
            katilim.persona_id
        );

    if uygunluk is distinct from 'uygun' then
        raise exception using
            errcode = 'PT409',
            message = coalesce(
                uygunluk, 'uygunluk_dogrulanamadi'
            );
    end if;

    -- Tekil indeks, farkli bulusmalardaki
    -- eszamanli dogrulamalari da sinirlar.

    begin

        update public.bulusma_katilimlari
        set ilk_gecis_tamamlandi = true,
            ilk_gecis_oturum_id = oturum
        where id = basvuru
        returning revizyon into sonuc;

    exception
        when unique_violation then
            declare
                kisit text;
            begin
                get stacked diagnostics
                    kisit = constraint_name;

                if kisit =
                    'bulusma_tek_gecerli_ilk_gecis'
                then
                    raise exception using
                        errcode = 'PT409',
                        message = 'ilk_gecis_tamamlanmis';
                end if;

                raise;
            end;
    end;

    -- Dogrulama ve denetim kaydi atomik.

    insert into public.ilk_gecis_denetim_kayitlari (
        katilim_id,
        oturum_id,
        islem,
        islem_yapan_id
    ) values (
        basvuru,
        oturum,
        'dogrulandi',
        kimlik
    );

    return sonuc;
end;
$$;

revoke all on function
    public.ilk_gecis_dogrula(
        uuid, uuid, uuid, integer
    )
    from public, anon, authenticated;

grant execute on function
    public.ilk_gecis_dogrula(
        uuid, uuid, uuid, integer
    )
    to authenticated;

commit;