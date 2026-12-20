begin;

-- 1. Read chronicle entries.

create function public.persona_kronik_oku(hedef uuid)
returns table (
  id uuid,
  baslik text,
  anlati text,
  olay_tarihi date,
  paylasiliyor boolean,
  revizyon integer,
  created_at timestamptz,
  updated_at timestamptz
)
language sql stable security definer
set search_path = ''
as $$
  select
    c.id,
    c.baslik,
    c.anlati,
    c.olay_tarihi,
    c.paylasiliyor,
    case when k.kullanici_id = (select auth.uid())
      then c.revizyon end,
    c.created_at,
    c.updated_at
  from public.persona_kimlik_kronikleri c
  join public.karakterler k on k.id = c.persona_id
  where c.persona_id = hedef
    and (select auth.uid()) is not null
    and (
      k.kullanici_id = (select auth.uid())
      or (
        c.paylasiliyor
        and k.durum = 'tamamlandi'
        and exists (
          select 1
          from public.profiles p
          where p.id = (select auth.uid())
            and p.rol in ('oyun_arkadasi', 'kabileli')
        )
      )
    )
  order by c.created_at desc, c.id;
$$;


-- 2. Create a chronicle entry.

create function public.persona_kronik_olustur(
  hedef uuid,
  yeni_baslik text,
  yeni_anlati text,
  yeni_olay_tarihi date default null,
  yeni_paylasim boolean default false
)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  yeni_id uuid;
begin
  perform 1
  from public.karakterler k
  where k.id = hedef
    and k.kullanici_id = (select auth.uid())
  for update;

  if not found then
    raise exception using
      errcode = '42501',
      message = 'THEIA_CHRONICLE_FORBIDDEN';
  end if;

  yeni_baslik := regexp_replace(
    yeni_baslik,
    '^[[:space:]]+|[[:space:]]+$',
    '',
    'g'
  );

  yeni_anlati := regexp_replace(
    yeni_anlati,
    '^[[:space:]]+|[[:space:]]+$',
    '',
    'g'
  );

  if yeni_baslik is null
     or length(yeni_baslik) not between 1 and 120
     or yeni_anlati is null
     or length(yeni_anlati) not between 1 and 10000
     or yeni_paylasim is null
     or (
       yeni_olay_tarihi is not null
       and not isfinite(yeni_olay_tarihi)
     )
  then
    raise exception using
      errcode = '22023',
      message = 'THEIA_CHRONICLE_INVALID';
  end if;

  insert into public.persona_kimlik_kronikleri (
    persona_id,
    baslik,
    anlati,
    olay_tarihi,
    paylasiliyor
  )
  values (
    hedef,
    yeni_baslik,
    yeni_anlati,
    yeni_olay_tarihi,
    yeni_paylasim
  )
  returning id into yeni_id;

  return yeni_id;
end;
$$;


-- 3. Update an existing chronicle entry.

create function public.persona_kronik_guncelle(
  hedef uuid,
  kayit uuid,
  beklenen integer,
  yeni_baslik text,
  yeni_anlati text,
  yeni_olay_tarihi date,
  yeni_paylasim boolean
)
returns integer
language plpgsql security definer
set search_path = ''
as $$
declare
  eski public.persona_kimlik_kronikleri%rowtype;
  yeni_revizyon integer;
begin
  perform 1
  from public.karakterler k
  where k.id = hedef
    and k.kullanici_id = (select auth.uid())
  for update;

  if not found then
    raise exception using
      errcode = '42501',
      message = 'THEIA_CHRONICLE_FORBIDDEN';
  end if;

  select c.*
  into eski
  from public.persona_kimlik_kronikleri c
  where c.id = kayit
    and c.persona_id = hedef
  for update;

  if not found then
    raise exception using
      errcode = '42501',
      message = 'THEIA_CHRONICLE_FORBIDDEN';
  end if;

  if beklenen is null or beklenen < 1 then
    raise exception using
      errcode = '22023',
      message = 'THEIA_CHRONICLE_INVALID';
  end if;

  if eski.revizyon <> beklenen then
    raise exception using
      errcode = 'PT409',
      message = 'THEIA_CHRONICLE_CONFLICT';
  end if;

  yeni_baslik := regexp_replace(
    yeni_baslik,
    '^[[:space:]]+|[[:space:]]+$',
    '',
    'g'
  );

  yeni_anlati := regexp_replace(
    yeni_anlati,
    '^[[:space:]]+|[[:space:]]+$',
    '',
    'g'
  );

  if yeni_baslik is null
     or length(yeni_baslik) not between 1 and 120
     or yeni_anlati is null
     or length(yeni_anlati) not between 1 and 10000
     or yeni_paylasim is null
     or (
       yeni_olay_tarihi is not null
       and not isfinite(yeni_olay_tarihi)
     )
  then
    raise exception using
      errcode = '22023',
      message = 'THEIA_CHRONICLE_INVALID';
  end if;

  if (
    yeni_baslik,
    yeni_anlati,
    yeni_olay_tarihi,
    yeni_paylasim
  ) is not distinct from (
    eski.baslik,
    eski.anlati,
    eski.olay_tarihi,
    eski.paylasiliyor
  ) then
    return eski.revizyon;
  end if;

  update public.persona_kimlik_kronikleri c
  set baslik = yeni_baslik,
      anlati = yeni_anlati,
      olay_tarihi = yeni_olay_tarihi,
      paylasiliyor = yeni_paylasim,
      revizyon = eski.revizyon + 1,
      updated_at = now()
  where c.id = kayit
    and c.persona_id = hedef
  returning c.revizyon into yeni_revizyon;

  return yeni_revizyon;
end;
$$;


-- 4. Delete a chronicle entry.

create function public.persona_kronik_sil(
  hedef uuid,
  kayit uuid,
  beklenen integer
)
returns boolean
language plpgsql security definer
set search_path = ''
as $$
declare
  mevcut_revizyon integer;
begin
  perform 1
  from public.karakterler k
  where k.id = hedef
    and k.kullanici_id = (select auth.uid())
  for update;

  if not found then
    raise exception using
      errcode = '42501',
      message = 'THEIA_CHRONICLE_FORBIDDEN';
  end if;

  select c.revizyon
  into mevcut_revizyon
  from public.persona_kimlik_kronikleri c
  where c.id = kayit
    and c.persona_id = hedef
  for update;

  if not found then
    raise exception using
      errcode = '42501',
      message = 'THEIA_CHRONICLE_FORBIDDEN';
  end if;

  if beklenen is null or beklenen < 1 then
    raise exception using
      errcode = '22023',
      message = 'THEIA_CHRONICLE_INVALID';
  end if;

  if mevcut_revizyon <> beklenen then
    raise exception using
      errcode = 'PT409',
      message = 'THEIA_CHRONICLE_CONFLICT';
  end if;

  delete from public.persona_kimlik_kronikleri c
  where c.id = kayit
    and c.persona_id = hedef;

  return true;
end;
$$;


-- 5. Restrict execution permissions.

revoke all on function
  public.persona_kronik_oku(uuid),
  public.persona_kronik_olustur(
    uuid, text, text, date, boolean
  ),
  public.persona_kronik_guncelle(
    uuid, uuid, integer, text, text, date, boolean
  ),
  public.persona_kronik_sil(
    uuid, uuid, integer
  )
from public, anon, authenticated;

grant execute on function
  public.persona_kronik_oku(uuid),
  public.persona_kronik_olustur(
    uuid, text, text, date, boolean
  ),
  public.persona_kronik_guncelle(
    uuid, uuid, integer, text, text, date, boolean
  ),
  public.persona_kronik_sil(
    uuid, uuid, integer
  )
to authenticated;

notify pgrst, 'reload schema';

commit;