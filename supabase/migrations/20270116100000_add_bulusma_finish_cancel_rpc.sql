begin;
create function public.bulusma_tamamla(hedef uuid, beklenen integer)
returns integer language plpgsql volatile security definer set search_path = '' as $$
declare b public.bulusmalar%rowtype; sonuc integer;
begin
 b := public.bulusma_gorev_yetkisi(hedef,true);
 if beklenen is null or beklenen < 1 then raise exception using errcode='22023', message='gecersiz_parametre'; end if;
 if b.revizyon <> beklenen then raise exception using errcode='PT409', message='revizyon_cakismasi'; end if;
 if b.durum <> 'gerceklesiyor' then raise exception using errcode='PT409', message='bulusma_tamamlama_kapali'; end if;
 update public.bulusmalar set durum='tamamlandi',revizyon=revizyon+1,updated_at=clock_timestamp() where id=hedef returning revizyon into sonuc;
 return sonuc;
end;
$$;
create function public.bulusma_iptal_et(hedef uuid, beklenen integer, gerekce text)
returns integer language plpgsql volatile security definer set search_path = '' as $$
declare b public.bulusmalar%rowtype; sonuc integer; neden text := regexp_replace(gerekce,'^[[:space:]]+|[[:space:]]+$','','g');
begin
 b := public.bulusma_gorev_yetkisi(hedef,true);
 if beklenen is null or beklenen < 1 or neden is null or char_length(neden) not between 1 and 2000 then raise exception using errcode='22023', message='gecersiz_parametre'; end if;
 if b.revizyon <> beklenen then raise exception using errcode='PT409', message='revizyon_cakismasi'; end if;
 if b.durum not in ('taslak','yayinlandi','gerceklesiyor') then raise exception using errcode='PT409', message='bulusma_iptal_kapali'; end if;
 update public.bulusmalar set durum='iptal',iptal_gerekcesi=neden,revizyon=revizyon+1,updated_at=clock_timestamp() where id=hedef returning revizyon into sonuc;
 return sonuc;
end;
$$;
revoke all on function public.bulusma_tamamla(uuid,integer), public.bulusma_iptal_et(uuid,integer,text) from public,anon,authenticated;
grant execute on function public.bulusma_tamamla(uuid,integer), public.bulusma_iptal_et(uuid,integer,text) to authenticated;
commit;
