begin;
create function public.bulusma_baslat(hedef uuid, beklenen integer)
returns integer language plpgsql volatile security definer set search_path = '' as $$
declare
 b public.bulusmalar%rowtype;
 sonuc integer;
 an timestamptz;
begin
 b := public.bulusma_gorev_yetkisi(hedef,true);
 if beklenen is null or beklenen < 1 then
  raise exception using errcode='22023', message='gecersiz_parametre';
 end if;
 if b.revizyon <> beklenen then
  raise exception using errcode='PT409', message='revizyon_cakismasi';
 end if;
 if b.durum <> 'yayinlandi' then
  raise exception using errcode='PT409', message='bulusma_baslatma_kapali';
 end if;
 if b.ruh_gecidi_planli then
  raise exception using errcode='PT409', message='ruh_gecidi_gerekli';
 end if;
 an := clock_timestamp();
 if an < b.baslangic_at then
  raise exception using errcode='PT409', message='bulusma_baslamadi';
 end if;
 update public.bulusmalar set durum='gerceklesiyor',revizyon=revizyon+1,updated_at=an
 where id=hedef returning revizyon into sonuc;
 return sonuc;
end;
$$;
revoke all on function public.bulusma_baslat(uuid,integer) from public,anon,authenticated;
grant execute on function public.bulusma_baslat(uuid,integer) to authenticated;
commit;
