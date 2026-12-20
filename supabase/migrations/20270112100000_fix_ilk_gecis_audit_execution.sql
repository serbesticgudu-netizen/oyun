begin;

alter function public.ilk_gecis_denetim_tutarliligi()
    security definer;

alter function public.ilk_gecis_denetim_tutarliligi()
    set search_path = '';

revoke all on function
    public.ilk_gecis_denetim_tutarliligi()
    from public, anon, authenticated;

commit;