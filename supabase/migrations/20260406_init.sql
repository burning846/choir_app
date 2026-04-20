begin;

create extension if not exists pgcrypto with schema extensions;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at := timezone('utc', now());
  return new;
end;
$$;

create table if not exists public.pieces (
  id uuid primary key default extensions.gen_random_uuid(),
  title text not null check (char_length(btrim(title)) > 0),
  composer text,
  difficulty text not null check (difficulty in ('easy', 'medium', 'hard')),
  voice_parts text[] not null check (
    cardinality(voice_parts) > 0
    and voice_parts <@ array['soprano', 'alto', 'tenor', 'bass', 'other']::text[]
  ),
  pdf_path text not null check (char_length(btrim(pdf_path)) > 0),
  demo_path text not null check (char_length(btrim(demo_path)) > 0),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

alter table public.pieces
  add column if not exists id uuid,
  add column if not exists title text,
  add column if not exists composer text,
  add column if not exists difficulty text,
  add column if not exists voice_parts text[],
  add column if not exists pdf_path text,
  add column if not exists demo_path text,
  add column if not exists created_at timestamptz,
  add column if not exists updated_at timestamptz;

create table if not exists public.recordings (
  id uuid primary key default extensions.gen_random_uuid(),
  piece_id uuid not null references public.pieces(id) on delete cascade,
  piece_title_snapshot text not null check (char_length(btrim(piece_title_snapshot)) > 0),
  duration_sec integer not null check (duration_sec >= 0),
  mime_type text not null check (char_length(btrim(mime_type)) > 0),
  audio_path text not null check (char_length(btrim(audio_path)) > 0),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

alter table public.recordings
  add column if not exists id uuid,
  add column if not exists piece_id uuid,
  add column if not exists piece_title_snapshot text,
  add column if not exists duration_sec integer,
  add column if not exists mime_type text,
  add column if not exists audio_path text,
  add column if not exists created_at timestamptz,
  add column if not exists updated_at timestamptz;

alter table public.pieces
  alter column id set default extensions.gen_random_uuid(),
  alter column created_at set default timezone('utc', now()),
  alter column updated_at set default timezone('utc', now());

alter table public.recordings
  alter column id set default extensions.gen_random_uuid(),
  alter column created_at set default timezone('utc', now()),
  alter column updated_at set default timezone('utc', now());

update public.pieces
set
  id = coalesce(id, extensions.gen_random_uuid()),
  created_at = coalesce(created_at, timezone('utc', now())),
  updated_at = coalesce(updated_at, timezone('utc', now()))
where id is null or created_at is null or updated_at is null;

update public.recordings
set
  id = coalesce(id, extensions.gen_random_uuid()),
  created_at = coalesce(created_at, timezone('utc', now())),
  updated_at = coalesce(updated_at, timezone('utc', now()))
where id is null or created_at is null or updated_at is null;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.pieces'::regclass
      and contype = 'p'
  ) then
    if exists (select 1 from public.pieces where id is null) then
      raise notice 'Skipping pieces primary key because null ids still exist.';
    elsif exists (
      select 1
      from public.pieces
      group by id
      having count(*) > 1
    ) then
      raise notice 'Skipping pieces primary key because duplicate ids exist.';
    else
      alter table public.pieces
      add constraint pieces_pkey primary key (id);
    end if;
  end if;
end
$$;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.recordings'::regclass
      and contype = 'p'
  ) then
    if exists (select 1 from public.recordings where id is null) then
      raise notice 'Skipping recordings primary key because null ids still exist.';
    elsif exists (
      select 1
      from public.recordings
      group by id
      having count(*) > 1
    ) then
      raise notice 'Skipping recordings primary key because duplicate ids exist.';
    else
      alter table public.recordings
      add constraint recordings_pkey primary key (id);
    end if;
  end if;
end
$$;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'pieces_title_required'
  ) then
    alter table public.pieces
    add constraint pieces_title_required
    check (title is not null and char_length(btrim(title)) > 0) not valid;
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'pieces_difficulty_valid'
  ) then
    alter table public.pieces
    add constraint pieces_difficulty_valid
    check (difficulty is not null and difficulty in ('easy', 'medium', 'hard')) not valid;
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'pieces_voice_parts_valid'
  ) then
    alter table public.pieces
    add constraint pieces_voice_parts_valid
    check (
      voice_parts is not null
      and cardinality(voice_parts) > 0
      and voice_parts <@ array['soprano', 'alto', 'tenor', 'bass', 'other']::text[]
    ) not valid;
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'pieces_pdf_path_required'
  ) then
    alter table public.pieces
    add constraint pieces_pdf_path_required
    check (pdf_path is not null and char_length(btrim(pdf_path)) > 0) not valid;
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'pieces_demo_path_required'
  ) then
    alter table public.pieces
    add constraint pieces_demo_path_required
    check (demo_path is not null and char_length(btrim(demo_path)) > 0) not valid;
  end if;
end
$$;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'recordings_piece_id_required'
  ) then
    alter table public.recordings
    add constraint recordings_piece_id_required
    check (piece_id is not null) not valid;
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'recordings_piece_title_required'
  ) then
    alter table public.recordings
    add constraint recordings_piece_title_required
    check (
      piece_title_snapshot is not null
      and char_length(btrim(piece_title_snapshot)) > 0
    ) not valid;
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'recordings_duration_nonnegative'
  ) then
    alter table public.recordings
    add constraint recordings_duration_nonnegative
    check (duration_sec is not null and duration_sec >= 0) not valid;
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'recordings_mime_type_required'
  ) then
    alter table public.recordings
    add constraint recordings_mime_type_required
    check (mime_type is not null and char_length(btrim(mime_type)) > 0) not valid;
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'recordings_audio_path_required'
  ) then
    alter table public.recordings
    add constraint recordings_audio_path_required
    check (audio_path is not null and char_length(btrim(audio_path)) > 0) not valid;
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'recordings_piece_id_fkey'
  ) then
    alter table public.recordings
    add constraint recordings_piece_id_fkey
    foreign key (piece_id) references public.pieces(id) on delete cascade not valid;
  end if;
end
$$;

create index if not exists pieces_created_at_idx on public.pieces (created_at desc);
create index if not exists pieces_difficulty_idx on public.pieces (difficulty);
create index if not exists pieces_voice_parts_idx on public.pieces using gin (voice_parts);
create index if not exists recordings_piece_id_created_at_idx on public.recordings (piece_id, created_at desc);
create index if not exists recordings_created_at_idx on public.recordings (created_at desc);

drop trigger if exists set_pieces_updated_at on public.pieces;
create trigger set_pieces_updated_at
before update on public.pieces
for each row
execute function public.set_updated_at();

drop trigger if exists set_recordings_updated_at on public.recordings;
create trigger set_recordings_updated_at
before update on public.recordings
for each row
execute function public.set_updated_at();

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.pieces to anon, authenticated;
grant select, insert, update, delete on public.recordings to anon, authenticated;

alter table public.pieces enable row level security;
alter table public.recordings enable row level security;

drop policy if exists pieces_read_mvp on public.pieces;
create policy pieces_read_mvp
on public.pieces
for select
to anon, authenticated
using (true);

drop policy if exists pieces_insert_mvp on public.pieces;
create policy pieces_insert_mvp
on public.pieces
for insert
to anon, authenticated
with check (true);

drop policy if exists pieces_update_mvp on public.pieces;
create policy pieces_update_mvp
on public.pieces
for update
to anon, authenticated
using (true)
with check (true);

drop policy if exists pieces_delete_mvp on public.pieces;
create policy pieces_delete_mvp
on public.pieces
for delete
to anon, authenticated
using (true);

drop policy if exists recordings_read_mvp on public.recordings;
create policy recordings_read_mvp
on public.recordings
for select
to anon, authenticated
using (true);

drop policy if exists recordings_insert_mvp on public.recordings;
create policy recordings_insert_mvp
on public.recordings
for insert
to anon, authenticated
with check (true);

drop policy if exists recordings_update_mvp on public.recordings;
create policy recordings_update_mvp
on public.recordings
for update
to anon, authenticated
using (true)
with check (true);

drop policy if exists recordings_delete_mvp on public.recordings;
create policy recordings_delete_mvp
on public.recordings
for delete
to anon, authenticated
using (true);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('piece-pdfs', 'piece-pdfs', true, 52428800, array['application/pdf']),
  ('piece-demos', 'piece-demos', true, 104857600, array['audio/*']),
  ('recordings', 'recordings', true, 104857600, array['audio/*'])
on conflict (id) do update
set
  name = excluded.name,
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists storage_objects_read_mvp on storage.objects;
create policy storage_objects_read_mvp
on storage.objects
for select
to anon, authenticated
using (bucket_id in ('piece-pdfs', 'piece-demos', 'recordings'));

drop policy if exists storage_objects_insert_mvp on storage.objects;
create policy storage_objects_insert_mvp
on storage.objects
for insert
to anon, authenticated
with check (bucket_id in ('piece-pdfs', 'piece-demos', 'recordings'));

drop policy if exists storage_objects_update_mvp on storage.objects;
create policy storage_objects_update_mvp
on storage.objects
for update
to anon, authenticated
using (bucket_id in ('piece-pdfs', 'piece-demos', 'recordings'))
with check (bucket_id in ('piece-pdfs', 'piece-demos', 'recordings'));

drop policy if exists storage_objects_delete_mvp on storage.objects;
create policy storage_objects_delete_mvp
on storage.objects
for delete
to anon, authenticated
using (bucket_id in ('piece-pdfs', 'piece-demos', 'recordings'));

commit;
