## 1. 当前技术结论

本项目当前是纯前端本地架构，不依赖后端服务。

- 运行时: 浏览器
- 应用层: React + TypeScript + Vite
- UI: Tailwind CSS
- 状态管理: Zustand
- 文件存储: IndexedDB Blob
- 元数据持久化: LocalStorage

当前没有:

- Supabase 客户端
- 服务端 API
- 数据库
- 登录鉴权

## 2. 当前架构

```mermaid
graph TD
    A[Browser] --> B[React App]
    B --> C[Zustand Store]
    C --> D[LocalStorage]
    C --> E[IndexedDB via idb-keyval]
    B --> F[Browser Media APIs]
```

### 2.1 关键模块

- `src/pages`: 页面入口
- `src/components`: 业务组件
- `src/repositories`: 数据后端契约、本地实现、远端 stub、选择器
- `src/services`: 本地持久化与媒体资源解析接口
- `src/store/piecesStore.ts`: 曲目元数据与资源 URL 管理
- `src/store/recordingsStore.ts`: 录音元数据与资源 URL 管理
- `src/storage/blobStore.ts`: Blob 的读写与删除

## 3. 数据模型

### 3.1 Piece

```ts
type Piece = {
  id: string
  title: string
  composer?: string
  difficulty: 'easy' | 'medium' | 'hard'
  voiceParts: ('soprano' | 'alto' | 'tenor' | 'bass' | 'other')[]
  pdf: { kind: 'remote'; url: string } | { kind: 'blob'; key: string }
  demo: { kind: 'remote'; url: string } | { kind: 'blob'; key: string }
  createdAt: number
}
```

### 3.2 Recording

```ts
type Recording = {
  id: string
  pieceId: string
  pieceTitleSnapshot: string
  durationSec: number
  mimeType: string
  audio: { kind: 'remote'; url: string } | { kind: 'blob'; key: string }
  createdAt: number
}
```

## 4. 页面与能力映射

| 路由 | 页面 | 当前能力 |
|------|------|----------|
| `/` | 曲目列表 | 搜索、声部筛选、进入练习 |
| `/practice/:pieceId` | 练习页 | PDF iframe、范唱播放、录音、保存、对比播放 |
| `/recordings` | 我的录音 | 列表、筛选、回放、删除 |
| `/admin` | 本地管理 | 新增、编辑、替换、删除曲目 |

## 5. 浏览器能力依赖

### 5.1 录音

- `navigator.mediaDevices.getUserMedia`
- `MediaRecorder`

说明:

- 不同浏览器支持的录音 MIME type 不同
- 当前实现会优先尝试 `audio/webm;codecs=opus`

### 5.2 PDF

- 当前使用 `iframe` 直接预览 PDF
- 没有引入 PDF.js
- 缩放、翻页、标注等能力仍未实现

### 5.3 音频对比

- 当前实现是两个 `HTMLAudioElement` 同时从头播放
- 通过分别调节两个音量模拟对比
- 没有做音轨对齐、导出和真正的混音渲染

## 6. 当前实现细节

### 6.1 状态初始化

- 页面挂载时主动调用 store 的 `init()`
- store 通过 repository 读取数据，而不直接操作 LocalStorage/IndexedDB
- 当前通过 `VITE_DATA_BACKEND` 选择数据后端，默认是 `local`
- `init()` 会把 Blob key 解析成可播放/可展示的 object URL
- store 维护 `initialized` 状态，避免页面首次渲染时闪出错误态

### 6.2 资源清理

- store 重新初始化时会回收旧的 blob URL，避免 object URL 泄漏
- 删除曲目时会一并删除关联录音，避免出现悬空数据

### 6.3 种子数据

- 当本地没有曲目时，会自动注入一条示例曲目
- 示例 PDF 和示例音频来自远程公开测试资源

### 6.4 Remote Repository 骨架

- `remote` 模式通过 `VITE_REMOTE_API_BASE_URL` 指向后端
- 支持可选的 `VITE_REMOTE_API_TOKEN`
- 目前仓库假定后端暴露以下接口:
  - `GET /pieces`
  - `POST /pieces`
  - `PATCH /pieces/:id`
  - `POST /pieces/:id/files`
  - `DELETE /pieces/:id`
  - `GET /recordings`
  - `POST /recordings`
  - `DELETE /recordings/:id`
  - `DELETE /recordings?pieceId=...`
- DTO 映射采用 snake_case 到前端 camelCase 的转换
- 当前更像是 REST/Edge Function-ready 骨架，还没有绑定具体 Supabase SDK

## 7. 工程状态

当前可用:

- `npm run check`
- `npm run test`
- `npm run lint`
- `npm run build`

当前约束偏宽松:

- TypeScript 未开启 `strict`
- ESLint 仍是基础配置
- 自动化测试覆盖很低

## 8. 后续演进建议

### 8.1 如果继续走本地优先

- 增加更多录音和 store 层测试
- 提高 TypeScript 与 ESLint 约束
- 优化 PDF 体验和音频同步体验

### 8.2 如果切到云端版本

1. 实现 remote repository，替换当前 stub
2. 引入认证与角色模型
3. 将 Blob 存储迁移到对象存储
4. 将曲目和录音元数据迁移到数据库
5. 保留本地缓存作为离线补充，而不是主存储
