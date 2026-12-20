begin;

create function public.ilk_gecis_iptal_et(
    hedef uuid,
    basvuru uuid,
    beklenen integer,
    gerekce text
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
    dogrulama public.ilk_gecis_denetim_kayitlari%rowtype;
    kimlik uuid := auth.uid();
    temiz_gerekce text := btrim(gerekce);
    sonuc integer;
begin
    -- Yalnizca yoneticiler iptal edebilir.

    if kimlik is null
       or not exists (
           select 1
           from public.profiles p
           where p.id = kimlik
           and p.is_admin is true
       )
    then
        raise exception using
            errcode = '42501',
            message = 'yonetici_yetkisi_gerekli';
    end if;

    -- Parametre ve gerekce kontrolu.

    if hedef is null
       or basvuru is null
       or beklenen is null
       or beklenen < 1
       or temiz_gerekce is null
       or char_length(temiz_gerekce)
           not between 1 and 2000
    then
        raise exception using
            errcode = '22023',
            message = 'gecersiz_parametre';
    end if;

    -- Bulusma kilidi ve izolasyon kontrolu.

    etkinlik :=
        public.bulusma_gorev_yetkisi(hedef, true);

    -- Kilit altinda yonetici yetkisini
    -- yeniden dogrula.

    perform 1
    from public.profiles p
    where p.id = kimlik
    and p.is_admin is true
    for share;

    if not found then
        raise exception using
            errcode = '42501',
            message = 'yonetici_yetkisi_gerekli';
    end if;

    -- Yalnizca Ilk Gecis bulusmalari.

    if etkinlik.tur <> 'ilk_gecis' then
        raise exception using
            errcode = 'PT409',
            message = 'ilk_gecis_bulusmasi_gerekli';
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

    -- Revizyon kontrolu.

    if katilim.revizyon <> beklenen then
        raise exception using
            errcode = 'PT409',
            message = 'revizyon_cakismasi';
    end if;

    -- Gecerli bir Ilk Gecis bulunmali.

    if not katilim.ilk_gecis_tamamlandi
       or katilim.ilk_gecis_oturum_id is null
    then
        raise exception using
            errcode = 'PT409',
            message = 'gecerli_dogrulama_gerekli';
    end if;

    -- Iptal edilmemis denetim kaydini bul.

    select d.*
    into dogrulama
    from public.ilk_gecis_denetim_kayitlari d
    where d.katilim_id = basvuru
    and d.oturum_id = katilim.ilk_gecis_oturum_id
    and d.islem = 'dogrulandi'
    and not exists (
        select 1
        from public.ilk_gecis_denetim_kayitlari i
        where i.onceki_dogrulama_id = d.id
        and i.islem = 'iptal_edildi'
    );

    if not found then
        raise exception using
            errcode = 'PT409',
            message = 'denetim_dogrulamasi_tutarsiz';
    end if;

    -- Gerekceli iptal kaydi olustur.

    insert into public.ilk_gecis_denetim_kayitlari (
        katilim_id,
        oturum_id,
        islem,
        islem_yapan_id,
        gerekce,
        onceki_dogrulama_id
    ) values (
        basvuru,
        dogrulama.oturum_id,
        'iptal_edildi',
        kimlik,
        temiz_gerekce,
        dogrulama.id
    );

    -- Yalnizca gecerli Ilk Gecis
    -- dogrulamasini kaldir.
    -- Fiziksel katilim gecmisini koru.

    update public.bulusma_katilimlari
    set ilk_gecis_tamamlandi = false,
        ilk_gecis_oturum_id = null
    where id = basvuru
    returning revizyon into sonuc;

    return sonuc;
end;
$$;

revoke all on function
    public.ilk_gecis_iptal_et(
        uuid, uuid, integer, text
    )
    from public, anon, authenticated;

grant execute on function
    public.ilk_gecis_iptal_et(
        uuid, uuid, integer, text
    )
    to authenticated;

commit;