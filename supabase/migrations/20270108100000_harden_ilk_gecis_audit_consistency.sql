begin;

create function public.ilk_gecis_denetim_tutarliligi()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
    hedef uuid;
    katilim public.bulusma_katilimlari%rowtype;
    aktif_sayi bigint;
    aktif_oturum uuid;
begin
    if tg_table_name = 'bulusma_katilimlari' then
        hedef := new.id;
    else
        hedef := new.katilim_id;
    end if;

    select * into katilim
    from public.bulusma_katilimlari
    where id = hedef;

    if not found then
        raise exception using
            errcode = 'PT409',
            message = 'katilim_bulunamadi';
    end if;

    select count(*)
    into aktif_sayi
    from public.ilk_gecis_denetim_kayitlari d
    where d.katilim_id = hedef
    and d.islem = 'dogrulandi'
    and not exists (
        select 1
        from public.ilk_gecis_denetim_kayitlari i
        where i.onceki_dogrulama_id = d.id
        and i.islem = 'iptal_edildi'
    );

    if katilim.ilk_gecis_tamamlandi then

        if aktif_sayi <> 1 then
            raise exception using
                errcode = 'PT409',
                message = 'denetim_dogrulamasi_tutarsiz';
        end if;

        select d.oturum_id
        into aktif_oturum
        from public.ilk_gecis_denetim_kayitlari d
        where d.katilim_id = hedef
        and d.islem = 'dogrulandi'
        and not exists (
            select 1
            from public.ilk_gecis_denetim_kayitlari i
            where i.onceki_dogrulama_id = d.id
            and i.islem = 'iptal_edildi'
        );

        if aktif_oturum is distinct from
            katilim.ilk_gecis_oturum_id
        then
            raise exception using
                errcode = 'PT409',
                message = 'denetim_oturumu_tutarsiz';
        end if;

    elsif aktif_sayi <> 0 then

        raise exception using
            errcode = 'PT409',
            message = 'denetim_iptali_tutarsiz';

    end if;

    return null;
end;
$$;

create constraint trigger
    ilk_gecis_katilim_tutarlilik_trigger
after insert or update
on public.bulusma_katilimlari
deferrable initially deferred
for each row
execute function
    public.ilk_gecis_denetim_tutarliligi();

create constraint trigger
    ilk_gecis_denetim_tutarlilik_trigger
after insert
on public.ilk_gecis_denetim_kayitlari
deferrable initially deferred
for each row
execute function
    public.ilk_gecis_denetim_tutarliligi();

revoke all on function
    public.ilk_gecis_denetim_tutarliligi()
    from public, anon, authenticated;

commit;