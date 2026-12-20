begin;

alter function public.handle_new_user()
  set search_path = '';

revoke execute on function public.handle_new_user()
  from public, anon, authenticated;

revoke execute on function public.rls_auto_enable()
  from public, anon, authenticated;

revoke execute on function public.is_admin()
  from public, anon;

grant execute on function public.is_admin()
  to authenticated;

commit;