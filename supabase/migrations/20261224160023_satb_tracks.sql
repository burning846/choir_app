-- Private SATB versions. The existing pieces SELECT policy controls membership.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('choir-satb','choir-satb',false,52428800,array['audio/*']);

create table public.piece_stems (
  piece_id uuid primary key references public.pieces(id) on delete cascade,
  revision uuid not null default gen_random_uuid(),
  s uuid, a uuid, t uuid, b uuid
);
alter table public.piece_stems enable row level security;
revoke all on public.piece_stems from public, anon, authenticated;
grant select,insert on public.piece_stems to authenticated;
grant update(revision,s,a,t,b) on public.piece_stems to authenticated;

-- Legacy single-choir installations lack the organization ownership function.
do $migration$
begin
  if to_regprocedure('public.can_manage_piece(uuid)') is null and exists (
    select 1 from information_schema.columns where table_schema='public' and table_name='pieces' and column_name='owner_user_id'
  ) then raise exception 'Missing piece ownership check'; end if;
  execute format($ddl$
    create function public.satb_can_publish(target uuid) returns boolean
    language sql stable security invoker set search_path = ''
    as 'select public.is_admin_user() and exists (select 1 from public.pieces p where p.id = target %s)'
  $ddl$, case when to_regprocedure('public.can_manage_piece(uuid)') is not null
    then 'and public.can_manage_piece(p.id)' else '' end);
end
$migration$;
revoke all on function public.satb_can_publish(uuid) from public, anon;
grant execute on function public.satb_can_publish(uuid) to authenticated;

create policy satb_piece_read on public.piece_stems for select to authenticated
using ((select public.is_authorized_user()) and exists (select from public.pieces p where p.id=piece_id));
create policy satb_piece_insert on public.piece_stems for insert to authenticated
with check (public.satb_can_publish(piece_id));
create policy satb_piece_update on public.piece_stems for update to authenticated
using (public.satb_can_publish(piece_id)) with check (public.satb_can_publish(piece_id));

create policy satb_file_create on storage.objects for insert to authenticated
with check (bucket_id='choir-satb' and name ~ '^[0-9a-f-]{36}/[SATB]/[0-9a-f-]{36}$'
  and exists (select from public.pieces p where p.id::text=split_part(name,'/',1)
    and public.satb_can_publish(p.id)));

create policy satb_file_read on storage.objects for select to authenticated
using (bucket_id='choir-satb' and (
  exists (select from public.piece_stems m where m.piece_id::text=split_part(name,'/',1)
    and name in (m.piece_id::text||'/S/'||m.s::text,m.piece_id::text||'/A/'||m.a::text,
                 m.piece_id::text||'/T/'||m.t::text,m.piece_id::text||'/B/'||m.b::text))
  or exists (select from public.pieces p where p.id::text=split_part(name,'/',1)
    and public.satb_can_publish(p.id))
));

-- Only unpublished versions can be collected, including failed batches.
create policy satb_file_cleanup on storage.objects for delete to authenticated
using (bucket_id='choir-satb' and exists (select from public.pieces p
  where p.id::text=split_part(name,'/',1) and public.satb_can_publish(p.id))
  and not exists (select from public.piece_stems m where m.piece_id::text=split_part(name,'/',1)
    and name in (m.piece_id::text||'/S/'||m.s::text,m.piece_id::text||'/A/'||m.a::text,
                 m.piece_id::text||'/T/'||m.t::text,m.piece_id::text||'/B/'||m.b::text)));
