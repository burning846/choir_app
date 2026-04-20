begin;

create table if not exists public.user_permissions (
  email text primary key,
  role text not null check (role in ('member', 'admin')),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

alter table public.user_permissions
  add column if not exists email text,
  add column if not exists role text,
  add column if not exists created_at timestamptz,
  add column if not exists updated_at timestamptz;

alter table public.user_permissions
  alter column created_at set default timezone('utc', now()),
  alter column updated_at set default timezone('utc', now());

update public.user_permissions
set
  email = lower(email),
  created_at = coalesce(created_at, timezone('utc', now())),
  updated_at = coalesce(updated_at, timezone('utc', now()))
where created_at is null or updated_at is null or email <> lower(email);

drop trigger if exists set_user_permissions_updated_at on public.user_permissions;
create trigger set_user_permissions_updated_at
before update on public.user_permissions
for each row
execute function public.set_updated_at();

create or replace function public.current_user_email()
returns text
language sql
stable
security invoker
set search_path = ''
as $$
  select nullif(lower(auth.jwt() ->> 'email'), '')
$$;

create or replace function public.is_authorized_user()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.user_permissions permissions
    where permissions.email = public.current_user_email()
  )
$$;

create or replace function public.is_admin_user()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.user_permissions permissions
    where permissions.email = public.current_user_email()
      and permissions.role = 'admin'
  )
$$;

grant select on public.user_permissions to authenticated;
revoke all on public.user_permissions from anon;

alter table public.user_permissions enable row level security;

drop policy if exists user_permissions_select_self_or_admin on public.user_permissions;
create policy user_permissions_select_self_or_admin
on public.user_permissions
for select
to authenticated
using (
  email = public.current_user_email()
  or public.is_admin_user()
);

alter table public.recordings
  add column if not exists owner_user_id uuid default auth.uid();

create index if not exists recordings_owner_user_id_created_at_idx
on public.recordings (owner_user_id, created_at desc);

grant select, insert, update, delete on public.pieces to authenticated;
grant select, insert, update, delete on public.recordings to authenticated;
revoke all on public.pieces from anon;
revoke all on public.recordings from anon;

drop policy if exists pieces_read_mvp on public.pieces;
drop policy if exists pieces_insert_mvp on public.pieces;
drop policy if exists pieces_update_mvp on public.pieces;
drop policy if exists pieces_delete_mvp on public.pieces;

create policy pieces_read_authorized
on public.pieces
for select
to authenticated
using (public.is_authorized_user());

create policy pieces_insert_admin
on public.pieces
for insert
to authenticated
with check (public.is_admin_user());

create policy pieces_update_admin
on public.pieces
for update
to authenticated
using (public.is_admin_user())
with check (public.is_admin_user());

create policy pieces_delete_admin
on public.pieces
for delete
to authenticated
using (public.is_admin_user());

drop policy if exists recordings_read_mvp on public.recordings;
drop policy if exists recordings_insert_mvp on public.recordings;
drop policy if exists recordings_update_mvp on public.recordings;
drop policy if exists recordings_delete_mvp on public.recordings;

create policy recordings_read_authorized
on public.recordings
for select
to authenticated
using (
  public.is_admin_user()
  or owner_user_id = auth.uid()
);

create policy recordings_insert_authorized
on public.recordings
for insert
to authenticated
with check (
  public.is_authorized_user()
  and owner_user_id = auth.uid()
);

create policy recordings_update_authorized
on public.recordings
for update
to authenticated
using (
  public.is_admin_user()
  or owner_user_id = auth.uid()
)
with check (
  public.is_admin_user()
  or owner_user_id = auth.uid()
);

create policy recordings_delete_authorized
on public.recordings
for delete
to authenticated
using (
  public.is_admin_user()
  or owner_user_id = auth.uid()
);

update storage.buckets
set public = false
where id in ('piece-pdfs', 'piece-demos', 'recordings');

drop policy if exists storage_objects_read_mvp on storage.objects;
drop policy if exists storage_objects_insert_mvp on storage.objects;
drop policy if exists storage_objects_update_mvp on storage.objects;
drop policy if exists storage_objects_delete_mvp on storage.objects;

create policy storage_piece_assets_read_authorized
on storage.objects
for select
to authenticated
using (
  bucket_id in ('piece-pdfs', 'piece-demos')
  and public.is_authorized_user()
);

create policy storage_piece_assets_insert_admin
on storage.objects
for insert
to authenticated
with check (
  bucket_id in ('piece-pdfs', 'piece-demos')
  and public.is_admin_user()
);

create policy storage_piece_assets_update_admin
on storage.objects
for update
to authenticated
using (
  bucket_id in ('piece-pdfs', 'piece-demos')
  and public.is_admin_user()
)
with check (
  bucket_id in ('piece-pdfs', 'piece-demos')
  and public.is_admin_user()
);

create policy storage_piece_assets_delete_admin
on storage.objects
for delete
to authenticated
using (
  bucket_id in ('piece-pdfs', 'piece-demos')
  and public.is_admin_user()
);

create policy storage_recordings_read_authorized
on storage.objects
for select
to authenticated
using (
  bucket_id = 'recordings'
  and (
    public.is_admin_user()
    or (storage.foldername(name))[1] = auth.uid()::text
  )
);

create policy storage_recordings_insert_authorized
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'recordings'
  and public.is_authorized_user()
  and (storage.foldername(name))[1] = auth.uid()::text
);

create policy storage_recordings_update_authorized
on storage.objects
for update
to authenticated
using (
  bucket_id = 'recordings'
  and (
    public.is_admin_user()
    or (storage.foldername(name))[1] = auth.uid()::text
  )
)
with check (
  bucket_id = 'recordings'
  and (
    public.is_admin_user()
    or (storage.foldername(name))[1] = auth.uid()::text
  )
);

create policy storage_recordings_delete_authorized
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'recordings'
  and (
    public.is_admin_user()
    or (storage.foldername(name))[1] = auth.uid()::text
  )
);

commit;
