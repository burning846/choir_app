# Agent Notes

## 维护约定

- 后续执行过程中，凡是需要为项目持续保留的结论、配置状态、验证结果、阻塞项和下一步决策，都同步写入本文件。
- 这份文件作为当前仓库的执行备忘录持续维护，而不是一次性结论。

## 项目结论

- 当前项目是 React + TypeScript + Vite 的本地 MVP，不是已完成账号体系和云同步的正式产品。
- 已打通的核心链路: 曲目管理、PDF 乐谱查看、范唱播放、浏览器录音、本地录音回放与删除。
- 本地模式下，曲目元数据主要走 LocalStorage，文件与录音 Blob 走 IndexedDB。
- 删除曲目时会级联删除关联录音，本地 object URL 回收问题已经处理。

## 代码结构现状

- `src/store/` 只负责 Zustand 状态编排。
- `src/services/` 承担本地持久化和媒体解析辅助逻辑。
- `src/repositories/` 已抽象出可替换的数据后端。
- 当前支持 `local` 和 `remote` 两套 repository 选择逻辑。
- `remote` 已切到真实 Supabase SDK，实现了数据库表与 Storage bucket 的读写。

## 已完成的工程推进

- README、PRD、TD 已同步到真实实现状态，不再描述不存在的 Supabase/认证能力。
- 已增加 repository 抽象、远端配置解析、DTO 映射和远端请求骨架。
- 已安装 `@supabase/supabase-js` 并把远端 repository 改为 Supabase 实现。
- 2026-04-08: 已安装 Supabase agent skills:
  - `.agents/skills/supabase`
  - `.agents/skills/supabase-postgres-best-practices`
- 2026-04-08: Supabase 前端 key 配置已切到新版 `publishable key` 命名，运行时代码优先读取 `VITE_SUPABASE_PUBLISHABLE_KEY`，旧 `VITE_SUPABASE_ANON_KEY` 仅保留兼容回退。
- 2026-04-09: 用户提供了 Supabase publishable key，已写入本地 `.env.local`，未写入可提交文件。
- 2026-04-09: 已用 `.env.local` 中的 `VITE_SUPABASE_URL` + `VITE_SUPABASE_PUBLISHABLE_KEY` 做 Supabase 只读联通验证，`public.pieces` 查询成功，当前远端曲目数为 0。
- 2026-04-09: 为 Vercel 部署补充了 `vercel.json` SPA rewrite 和 `.vercelignore`，避免 React Router 刷新 404，并避免上传 `.env.local`。
- 2026-04-09: Vercel CLI 已登录用户 `burning846`。
- 2026-04-09: 旧 Vercel 项目 `choir-app` 的 Root Directory 被配置成 `web`，与当前仓库不匹配，已放弃继续使用。
- 2026-04-09: 已新建并链接 Vercel 项目 `burning846s-projects/choir-app-vite`。
- 2026-04-09: 已完成 Vercel 部署，地址为 `https://choir-app-vite-offymp572-burning846s-projects.vercel.app`。
- 2026-04-09: 外部 HTTP 检查返回 `401`，说明部署已受 Vercel Deployment Protection / Authentication 保护，当前不是公开可匿名访问状态。
- 2026-04-14: 已实现 Supabase 登录与权限模块，新增登录页、邮件登录回调页、受保护路由和角色判断。
- 2026-04-14: 权限模型为 `member` / `admin` 两级；`admin` 额外开放 `/admin` 曲目管理。
- 2026-04-14: 已新增迁移 `supabase/migrations/20260414_auth_permissions.sql`，用于创建 `public.user_permissions`、收紧 `pieces` / `recordings` / `storage.objects` 的 RLS，并把 bucket 切到 private。
- 2026-04-14: 远端 repository 已改为使用 signed URL 访问私有 bucket；录音文件路径按 `auth.uid()/pieceId/...` 分层，便于按用户做 storage policy。
- 2026-04-14: 已重新部署包含登录与权限模块的前端版本，Vercel 预览地址为 `https://choir-app-vite-qoifz4lbf-burning846s-projects.vercel.app`。
- 2026-04-14: 对新预览地址执行外部 `curl -I` 检查返回 `HTTP/2 401`，说明 auth 版部署同样仍受 Vercel Deployment Protection 保护。
- 2026-04-14: 已用 publishable key 做匿名 Supabase 联通验证；`public.user_permissions`、`public.recordings`、`public.pieces` 都返回 `42501 permission denied`，说明新的授权边界已经在线上生效，未登录客户端无法直接读表。
- 2026-04-14: 已将当前版本发布到 Vercel 生产环境，正式地址为 `https://choir-app-vite.vercel.app`。
- 2026-04-14: 对生产地址执行外部 `curl -I` 检查返回 `HTTP/2 200`，说明正式域名当前可公开访问，不受预览环境的 `401` 保护影响。
- 已补 Supabase 初始化资料:
  - `supabase/migrations/20260406_init.sql`
  - `supabase/migrations/20260414_auth_permissions.sql`
  - `supabase/README.md`
- TypeScript 约束比初始状态更严格，但 `strict` 仍未开启。

## Supabase 当前状态

- Supabase 项目 ref: `gueixluzzcybezukciji`
- Dashboard: `https://supabase.com/dashboard/project/gueixluzzcybezukciji`
- 2026-04-06: 用户确认 Supabase 初始化 SQL 已成功执行完毕。
- 当前前端远端模式依赖环境变量:
  - `VITE_DATA_BACKEND=remote`
  - `VITE_SUPABASE_URL`
  - `VITE_SUPABASE_PUBLISHABLE_KEY`
- 旧 `VITE_SUPABASE_ANON_KEY` 仍兼容，但已降级为回退配置。
- 当前远端实现会:
  - 从 `public.pieces` 和 `public.recordings` 读写元数据
  - 向 `piece-pdfs`、`piece-demos`、`recordings` bucket 上传和删除文件
  - 在 repository 层把 storage object path 映射为 signed URL
- 新增 `public.user_permissions` 授权表，登录态通过 Supabase Auth magic link 获取。
- 初始化 SQL 包含:
  - `public.pieces`
  - `public.recordings`
  - `public.set_updated_at()`
  - 索引
  - MVP 级 RLS
  - 3 个 storage bucket
  - `storage.objects` policy
- SQL 文件是幂等的，可直接在 Supabase SQL Editor 执行。
- 2026-04-06: 用户执行旧版 SQL 时遇到 `ERROR: 42703: column "piece_id" does not exist`。
- 原因判断: 数据库里已存在旧的 `public.recordings` 表，`create table if not exists` 没有修正旧表结构，后续索引创建阶段引用了缺失列。
- 已调整 `supabase/migrations/20260406_init.sql`，现在会先补齐缺失列和默认值，再继续创建约束、索引和 policies。
- 2026-04-06: 用户已手动删除旧表，当前可按“空库初始化”路径重新执行最新 SQL。

## 当前阻塞

- 浏览器 DevTools MCP 连接仍然报 `Transport closed`，所以线上 Dashboard 的点击式操作依然不可用。
- SQL 初始化和前端 `.env.local` 真实联通都已完成；当前主要剩余项是验证“已登录用户”视角下的实际权限行为。
- 当前 Vercel 预览环境仍受 Deployment Protection 影响，匿名访问预览地址会返回 `401`；正式生产域名当前返回 `200`。
- `20260414_auth_permissions.sql` 已在线上执行成功；当前剩余验证点不在 schema，而在真实登录后的权限行为是否符合预期。
- 即使前端 auth 版已经部署，线上权限闭环仍依赖 Supabase Auth 用户和 `public.user_permissions` 授权数据保持一致。
- 由于当前没有可复用的已登录会话，尚未完成“已登录用户”视角的端到端验证；现阶段已确认的只是未登录访问会被拦截。

## 已验证状态

- `npm run check` 通过
- `npm run test` 通过
- `npm run lint` 通过
- `npm run build` 通过
- 当前测试状态: 6 个测试文件，21 个用例通过
- 本地构建通过；主 JS chunk 约 `549.26 kB`，存在 chunk size warning，但未阻塞构建
- Vercel 云端构建已通过；最新 auth 版预览地址为 `https://choir-app-vite-qoifz4lbf-burning846s-projects.vercel.app`
- 对最新 auth 版预览地址执行外部 `curl -I` 检查返回 `HTTP/2 401`
- 当前正式生产地址为 `https://choir-app-vite.vercel.app`
- 对正式生产地址执行外部 `curl -I` 检查返回 `HTTP/2 200`
- 使用匿名客户端访问 `public.user_permissions`、`public.recordings`、`public.pieces` 均返回 `42501 permission denied`

## 下一步

1. 用刚创建的 Supabase 用户实际完成一次 magic link 登录
2. 验证登录后首页曲目可读、成员录音只可见本人、管理员可进入 `/admin`
3. 验证私有 bucket 的 signed URL 是否能正常加载 PDF、范唱和录音
4. 继续做生产环境登录联调，确认 magic link 登录、角色控制和私有资源访问在正式域名上正常工作

## 成员管理开发记录
新增 /admin 成员面板和 20261216 迁移，使用已有 Auth 账号，限制撤销后的录音访问。类型、lint、21 项测试、构建和 PGlite 权限测试通过。尚未部署，需在测试环境用两个实际账号联调。


## 云端同步联调
- 真实 Supabase 普通成员双会话验证通过。专用临时曲目、录音行与文件已清理。测试账号保留，未保留本地测试密码。
- 线上包含组织授权，和仓库初始策略不同。未部署前端，未执行成员管理迁移。管理员新增及替换乐谱、范唱和级联删除的文件清理需要在预发布环境单独验证。
- 联调使用测试字节验证传输和签名下载，未验证真机麦克风、浏览器邮件回调及实际音频播放。


## 乐谱与范唱练习
- 使用按需导入的 PDF.js 与自托管资源。按账号、曲目及存储路径或本地文件键记录页码、缩放、滚动比例。进度仅保存在当前浏览器。
- 范唱支持七档变速、AB 选段、整曲循环。录音和混音对比速度不变。
- 32 项单元测试通过。无头 Chrome 使用三页测试 PDF 和静音媒体时钟验证翻页、刷新恢复、1.5 倍速 AB 回跳、退出循环及 320/375 像素布局。真机音高与长时间后台播放未验证。


## SATB 练习
- 练习页通过模式切换挂载独立的 PartPlayer。PartMixer 以最长轨为同步时钟，处理短轨结束、循环回跳、静音独奏和释放资源。使用浏览器原生媒体时钟及 Web Audio 增益，不保证采样级同步。
- 文件使用 IndexedDB，音量使用 localStorage，按账号、曲目、声部分开。没有修改远端数据模型或生产环境。
- Chrome 使用四条静音测试轨验证独立进度、同步、1.5 倍速循环、静音与独奏、音量保存、账号隔离、模式切换及无效文件处理。真机和真实人声听感尚未验证。


## 共享声部
- 线上已应用 20261224160023_satb_tracks。私有桶 choir-satb 的对象路径为曲目 ID / 声部 / 文件 UUID，版本表 piece_stems 与曲目权限关联，使用旧 revision 做并发校验。
- 线上回滚事务验证了管理权限、组织共享前后可见性与成员只读。存储对象的权限测试使用本地 PGlite，浏览器使用模拟接口和静音文件。未向线上桶上传真实音频，前端未部署。
- 上一阶段的本机分轨模式仍可切换。SharedParts 首次打开和手动刷新时载入云端分轨。
