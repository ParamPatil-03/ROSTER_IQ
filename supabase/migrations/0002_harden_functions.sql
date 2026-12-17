-- Incremental hardening for databases where 0001_init.sql was already applied
alter function public.save_workspace(uuid, integer, jsonb)
  security invoker
  set search_path = public, pg_temp;

alter function public.purge_old_workspaces(integer)
  security invoker
  set search_path = public, pg_temp;

revoke all on function public.save_workspace(uuid, integer, jsonb) from public, anon, authenticated;
grant execute on function public.save_workspace(uuid, integer, jsonb) to service_role;

revoke all on function public.purge_old_workspaces(integer) from public, anon, authenticated;
grant execute on function public.purge_old_workspaces(integer) to service_role;
