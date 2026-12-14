begin;

create table public.kisisel_arsiv (
  id uuid primary key default gen_random_uuid(),
  kullanici_id uuid not null references auth.users(id) on delete cascade,
  tip text not null check (tip in ('gorev', 'tablet')),
  referans_id text not null check (btrim(referans_id) <> ''),
  created_at timestamptz not null default now(),
  unique (kullanici_id, tip, referans_id)
);

create index kisisel_arsiv_kullanici_tarih_idx
  on public.kisisel_arsiv (kullanici_id, created_at desc, id desc);
create index kisisel_arsiv_tarih_idx
  on public.kisisel_arsiv (created_at desc, id desc);

alter table public.kisisel_arsiv enable row level security;
revoke all on table public.kisisel_arsiv from public, anon, authenticated;
grant select on table public.kisisel_arsiv to authenticated;

create policy kisisel_arsiv_sahibi_okur
  on public.kisisel_arsiv for select to authenticated
  using ((select auth.uid()) = kullanici_id);

-- Preserve the event and opaque source ID without copying source text.
create function public.gorev_kabulunu_arsive_yaz()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.durum = 'aktif' then
    insert into public.kisisel_arsiv (kullanici_id, tip, referans_id)
    select new.kullanici_id, 'gorev', g.id::text
    from public.gecit_noktalari as g
    where g.id = new.gorev_id and g.tip = 'gorev'
      and g.gizlilik_seviyesi = 'herkese_acik'
    on conflict (kullanici_id, tip, referans_id) do nothing;
  end if;
  return new;
end;
$$;

revoke all on function public.gorev_kabulunu_arsive_yaz()
  from public, anon, authenticated;

create trigger gorev_kabulu_arsiv after insert on public.gorev_kabulleri
  for each row execute function public.gorev_kabulunu_arsive_yaz();

create function public.tablet_kategorisini_arsivle(p_kategori text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  oyuncu_id uuid := auth.uid();
begin
  if oyuncu_id is null then
    raise exception 'Oturum gerekli' using errcode = '42501';
  end if;
  if p_kategori is null or p_kategori not in (
    'Kozmoloji', 'Geçitler', 'Kabileler', 'Oyun Yasaları', 'Theia Tarihi', 'Gaia Tarihi'
  ) then
    raise exception 'Geçersiz tablet kategorisi' using errcode = '22023';
  end if;

  insert into public.kisisel_arsiv (kullanici_id, tip, referans_id)
  values (oyuncu_id, 'tablet', p_kategori)
  on conflict (kullanici_id, tip, referans_id) do nothing;
end;
$$;

revoke all on function public.tablet_kategorisini_arsivle(text)
  from public, anon, authenticated;
grant execute on function public.tablet_kategorisini_arsivle(text) to authenticated;

create function public.yonetim_kisisel_arsiv(p_sayfa integer default 0)
returns setof public.kisisel_arsiv
language plpgsql stable security definer set search_path = ''
as $$
begin
  if auth.uid() is null or public.is_admin() is not true then
    raise exception 'Yönetici yetkisi gerekli' using errcode = '42501';
  end if;
  return query
    select a.* from public.kisisel_arsiv as a
    order by a.created_at desc, a.id desc
    limit 50 offset (50::bigint * greatest(p_sayfa, 0));
end;
$$;

revoke all on function public.yonetim_kisisel_arsiv(integer)
  from public, anon, authenticated;
grant execute on function public.yonetim_kisisel_arsiv(integer) to authenticated;

notify pgrst, 'reload schema';
commit;
