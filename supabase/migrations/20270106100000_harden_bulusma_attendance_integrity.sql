begin;

create unique index bulusma_tek_gecerli_ilk_gecis
    on public.bulusma_katilimlari (kullanici_id)
    where ilk_gecis_tamamlandi is true;

alter table public.bulusma_katilimlari
    add constraint bulusma_katilim_sonucu_kabul_kontrolu
    check (
        katilim_durumu = 'bekleniyor'
        or basvuru_durumu = 'kabul_edildi'
    );

alter table public.bulusma_katilimlari
    add constraint bulusma_katilim_onay_tutarliligi
    check (
        (
            katilim_durumu = 'bekleniyor'
            and katilim_onaylayan_id is null
            and katilim_onay_at is null
        )
        or
        (
            katilim_durumu in ('katildi', 'katilmadi')
            and katilim_onaylayan_id is not null
            and katilim_onay_at is not null
        )
    );

commit;