begin;

-- All changes go through this function. Keep the existing SELECT policy.
revoke insert, update, delete, truncate on public.user_permissions from authenticated, anon, public;

create or replace function public.manage_permission(
  target_email text, expected_role text, new_role text
) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  target text := lower(btrim(target_email));
  previous text;
begin
  if not public.is_admin_user() then
    raise exception 'admin_required' using errcode = '42501';
  end if;
  -- Serialize role changes and recheck after any concurrent demotion.
  lock table public.user_permissions in share row exclusive mode;
  if not public.is_admin_user() or target = public.current_user_email() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if target is null or target = '' or new_role not in ('member','admin') then
    raise exception 'invalid_permission';
  end if;
  select role into previous from public.user_permissions where email = target;
  if previous is distinct from expected_role or previous is not distinct from new_role then
    raise exception 'permission_changed';
  end if;

  if new_role is null then
    delete from public.user_permissions where email = target;
  else
    if not exists (select 1 from auth.users where lower(email) = target and deleted_at is null) then
      raise exception 'account_missing';
    end if;
    if previous is null then
      insert into public.user_permissions(email, role) values (target, new_role);
    else
      update public.user_permissions set role = new_role where email = target;
    end if;
  end if;
end;
$$;

revoke all on function public.manage_permission(text,text,text) from public, anon;
grant execute on function public.manage_permission(text,text,text) to authenticated;
-- Existing owner policies also match signed-in users after revocation.
create policy recordings_require_membership on public.recordings
as restrictive for all to authenticated
using (public.is_authorized_user()) with check (public.is_authorized_user());

create policy choir_audio_require_membership on storage.objects
as restrictive for all to authenticated
using (bucket_id <> 'recordings' or public.is_authorized_user())
with check (bucket_id <> 'recordings' or public.is_authorized_user());
commit;
