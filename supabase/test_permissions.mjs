// Run from the repo root with @electric-sql/pglite installed in a parent directory.
import { PGlite } from '@electric-sql/pglite'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const db = new PGlite()
const sql = path => readFileSync('supabase/migrations/' + path, 'utf8')
await db.exec(`
  create role authenticated;
  create role anon;
  create schema auth;
  create schema storage;
  create table storage.objects(bucket_id text);
  create table public.recordings(id int);
  create table auth.users(email text, deleted_at timestamp);
  insert into auth.users(email) values ('a@test.io'), ('b@test.io');
  create function auth.jwt() returns jsonb language sql as $$
    select jsonb_build_object('email',current_setting('test.email'))
  $$;
  create function public.set_updated_at() returns trigger language plpgsql as $$
    begin new.updated_at := now(); return new; end $$;
`)
await db.exec(sql('20260414_auth_permissions.sql').split('alter table public.recordings')[0] + 'commit;')
await db.exec(sql('20261216_manage_permissions.sql'))
await db.exec(`
  insert into public.user_permissions(email,role) values ('a@test.io','admin');
  insert into public.recordings values (1);
  insert into storage.objects values ('recordings'), ('other');
  grant usage on schema storage to authenticated;
  grant select on public.recordings, storage.objects to authenticated;
  alter table public.recordings enable row level security;
  alter table storage.objects enable row level security;
  create policy mock_owner on public.recordings for select using (true);
  create policy mock_storage_owner on storage.objects for select using (true);
  set role authenticated;
  set test.email = 'a@test.io';
`)
const change = (email, from, to) => db.query('select public.manage_permission($1,$2,$3)',[email,from,to])
const target = 'b@test.io'
await assert.rejects(change('A@test.io','admin',null), /forbidden/)
await assert.rejects(change('a@test.io','admin','member'), /forbidden/)
await assert.rejects(change('unknown@test.io',null,'member'), /account_missing/)
await change(' B@test.io ',null,'member')
await assert.rejects(change(target,null,'admin'), /permission_changed/)
await db.exec("set test.email = 'b@test.io'")
await assert.rejects(change(target,'member','admin'), /admin_required/)
await assert.rejects(db.exec("update public.user_permissions set role = 'admin'"), /permission denied/)
await db.exec("set test.email = 'a@test.io'")
await change(target,'member','admin')
await assert.rejects(change(target,'member',null), /permission_changed/)
await change(target,'admin','member')
await change(target,'member',null)
assert.equal((await db.query('select * from public.user_permissions')).rows.length,1)
await db.exec("set test.email = 'b@test.io'")
assert.equal((await db.query('select * from public.recordings')).rows.length,0)
assert.deepEqual((await db.query('select * from storage.objects')).rows,[{bucket_id:'other'}])
await db.exec('set role anon')
await assert.rejects(change(target,null,'admin'), /permission denied/)
await db.close()
console.log('Permission checks passed')
