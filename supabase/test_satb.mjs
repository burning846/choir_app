// Isolated PostgreSQL test. Run from the project root with @electric-sql/pglite installed.
import { PGlite } from '@electric-sql/pglite'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const db = new PGlite()
const id = '00000000-0000-4000-8000-000000000001'
const path = id + '/S/' + id
const count = async table => (await db.query('select count(*)::int n from ' + table)).rows[0].n
await db.exec(`
  create role anon;
  create role authenticated;
  create schema storage;
  grant usage on schema storage to authenticated;
  create table storage.buckets (id text, name text, public boolean, file_size_limit int, allowed_mime_types text[]);
  create table storage.objects (bucket_id text, name text);
  alter table storage.objects enable row level security;
  grant select, insert, delete on storage.objects to authenticated;
  create table public.pieces(id uuid primary key);
  insert into public.pieces values ('${id}');
  grant select on public.pieces to authenticated;
  alter table public.pieces enable row level security;
  create policy visible on public.pieces for select to authenticated using (current_setting('test.shared')='yes');
  create function public.is_admin_user() returns boolean language sql as $$select current_setting('test.role')='admin'$$;
  create function public.is_authorized_user() returns boolean language sql as $$select current_setting('test.role') in ('member','admin')$$;
  create function public.can_manage_piece(uuid) returns boolean language sql as $$select current_setting('test.owner')='yes'$$;
`)
await db.exec(readFileSync('supabase/migrations/20261224160023_satb_tracks.sql', 'utf8'))
await db.exec(`
  set role authenticated;
  set test.shared = 'yes';
  set test.owner = 'yes';
  set test.role = 'admin';
  insert into storage.objects values ('choir-satb','${path}'),('choir-satb','${id}/T/${id}');
  insert into public.piece_stems(piece_id,s) values ('${id}','${id}') returning revision;
  delete from storage.objects where name='${path}';
`)
assert.equal(await count('storage.objects'), 2)
await db.exec("set test.owner = 'no'")
assert.equal((await db.query('update public.piece_stems set s=null returning revision')).rows.length, 0)
await db.exec("set test.role = 'member'")
assert.equal(await count('storage.objects'), 1)
assert.equal(await count('piece_stems'), 1)
await assert.rejects(db.exec(`insert into storage.objects values ('choir-satb','${path}')`), /row-level security/)
await db.exec('delete from storage.objects')
assert.equal(await count('storage.objects'), 1)
assert.equal((await db.query('update public.piece_stems set s=null returning revision')).rows.length, 0)
await db.exec("set test.shared = 'no'")
assert.equal(await count('storage.objects'), 0)
assert.equal(await count('piece_stems'), 0)
await db.exec("set test.shared = 'yes'; set test.role = 'admin'; set test.owner = 'yes'")
assert.equal((await db.query('update public.piece_stems set s=null,revision=gen_random_uuid() returning revision')).rows.length, 1)
await db.exec('delete from storage.objects')
assert.equal(await count('storage.objects'), 0)
await db.exec('set role anon')
await assert.rejects(db.exec('select * from public.piece_stems'), /permission denied/)
await db.close()
console.log('SATB policy tests passed')
