# Supabase Setup

项目 Supabase 配置已经收敛成一份初始化 SQL，再加一组前端环境变量。

## 1. 运行 SQL

在 Supabase Dashboard 的 `SQL Editor` 中执行:

- `supabase/migrations/20260406_init.sql`
- `supabase/migrations/20260414_auth_permissions.sql`

这个脚本会创建:

- `public.pieces`
- `public.recordings`
- `public.set_updated_at()` trigger function
- 基础索引
- MVP 用的 RLS policies
- 3 个 storage bucket
- `storage.objects` 上针对 bucket 的读写 policies
- `public.user_permissions`
- 登录/授权用 helper functions 与更严格的 RLS

表结构里保存的是 storage object path:

- `public.pieces.pdf_path`
- `public.pieces.demo_path`
- `public.recordings.audio_path`

这个 SQL 是幂等的，可以重复执行。
如果之前执行过旧版本脚本并留下了不完整的 `public.recordings` / `public.pieces` 表，最新版脚本会先补齐缺失列，再继续建索引和 policy。

## 2. Auth 与授权准备

当前登录流使用 Supabase Auth 邮件 magic link，并默认:

- 只允许已存在的 Auth 用户登录
- 通过 `public.user_permissions` 判定是否有访问权限

至少需要准备一名管理员用户，建议步骤:

1. 在 Dashboard 的 `Authentication` -> `Users` 中创建或邀请用户
2. 在 SQL Editor 中插入权限记录，例如:

```sql
insert into public.user_permissions (email, role)
values ('your-admin@example.com', 'admin')
on conflict (email) do update
set role = excluded.role;
```

成员账号把 `role` 改成 `member` 即可。

## 3. 检查 Storage Buckets

SQL 会直接创建下面 3 个 bucket:

- `piece-pdfs`
- `piece-demos`
- `recordings`

执行完 `20260414_auth_permissions.sql` 后，这些 bucket 会被切成 private，并通过 signed URL + RLS 提供访问。

## 4. 获取前端环境变量

在 Dashboard 的 `Project Settings` -> `Data API` / `API Keys` 中获取:

- Project URL
- Publishable key

前端 `.env` 里对应填写:

- `VITE_DATA_BACKEND=remote`
- `VITE_SUPABASE_URL=...`
- `VITE_SUPABASE_PUBLISHABLE_KEY=...`

兼容说明:

- 代码仍兼容旧的 `VITE_SUPABASE_ANON_KEY`
- 新配置统一优先使用 `VITE_SUPABASE_PUBLISHABLE_KEY`

当前仓库远端模式已经切到 Supabase SDK，数据库里保存的是 storage object path，前端会在 repository 层把它映射成 public URL。
执行完权限迁移后，前端会改为在 repository 层生成 signed URL，而不是直接使用 public URL。
