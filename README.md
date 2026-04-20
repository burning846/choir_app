# Choir App

一个面向合唱练习场景的前端本地 MVP。当前版本重点验证 4 条核心链路:

- 曲目管理
- PDF 乐谱查看
- 范唱播放
- 浏览器录音与本地保存

项目当前不是带账号和云同步的正式产品，而是运行在浏览器里的单机版练习工具。

## 当前状态

已完成:

- 登录页、邮件登录回调页、受保护路由
- 成员权限: 曲目浏览、练习、录音、查看和删除自己的录音
- 管理员权限: 额外开放曲目上传、编辑和删除
- 曲目列表页: 搜索、声部筛选、进入练习页
- 练习页: PDF 展示、范唱播放、录音、保存录音、录音与范唱对比播放
- 录音页: 列表、按曲目筛选、回放、删除
- 管理页: 新增曲目、替换 PDF/范唱、编辑元数据、删除曲目
- 本地存储: 曲目元数据走 LocalStorage，文件 Blob 走 IndexedDB

未完成:

- 管理员后台内的用户授权管理界面
- 多端同步、分享录音
- 真正的音频混音引擎和波形可视化
- PDF 缩放、翻页、批注等高级能力

## 技术栈

- React 18
- TypeScript
- Vite
- Tailwind CSS
- Zustand
- idb-keyval

## 本地数据说明

- 曲目与录音都保存在当前浏览器
- 更换浏览器、清空站点数据或使用无痕模式后，数据不会保留
- 删除曲目时，会同时删除该曲目关联的本地录音

## 开发命令

```bash
npm install
npm run dev
npm run check
npm run test
npm run lint
npm run build
```

## 数据后端选择

- 默认使用本地后端
- 可通过 `VITE_DATA_BACKEND=remote` 切换到 Supabase 远端 repository
- `.env.example` 提供了远端模式需要的环境变量
- 远端模式当前优先使用 `VITE_SUPABASE_URL` 和 `VITE_SUPABASE_PUBLISHABLE_KEY`
- 旧的 `VITE_SUPABASE_ANON_KEY` 仍保留兼容回退，但不再推荐
- Supabase 初始化脚本与操作说明在 `supabase/README.md`
- 登录模块依赖 Supabase Auth，远端模式下建议同步执行 `supabase/migrations/20260414_auth_permissions.sql`

## 目录概览

```text
src/
  auth/         登录态、角色判断、权限辅助函数
  components/   UI 组件
  pages/        页面入口
  repositories/ backend 接口与本地/远端实现
  services/     本地持久化与媒体解析辅助服务
  store/        Zustand 状态编排
  storage/      IndexedDB Blob 存储封装
  utils/        工具函数与测试
```

## 权限模型

- 未登录用户: 只能访问登录页
- `member`: 可浏览曲目、练习、录音，并查看/删除自己的录音
- `admin`: 继承 `member` 能力，并可进入 `/admin` 管理曲目资源

当前授权依赖 Supabase 中的 `public.user_permissions` 表。登录方式使用邮件 magic link，且默认只允许已存在的 Auth 用户登录。

## 交付定位

这个仓库当前适合做:

- 合唱练习流程验证
- 本地资源导入与试听演示
- 后续接入云端前的前端交互打样

如果要进入下一阶段，建议顺序是:

1. 接入真实资源存储与鉴权
2. 将当前 service 层替换为远端实现
3. 增加录音和曲目链路测试
4. 完善 PDF 与音频交互能力
