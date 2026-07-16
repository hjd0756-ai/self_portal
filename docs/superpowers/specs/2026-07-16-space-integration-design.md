# 个人门户空间接入协议设计规格

## 1. 目标

在不破坏个人门户现有视觉和职责边界的前提下，将具体空间建设为同一 Git 仓库中的独立应用。首个接入空间是“我的第二大脑”。用户始终从门户的统一地址进入空间，不感知子应用实际运行端口。

本规格只定义 Monorepo 边界、轻量空间接入协议、统一地址转发和门户可见状态；第二大脑的知识模型、编辑、检索和资料管理能力另行设计。

## 2. 已确认决策

- 采用同仓库 Monorepo，而不是多个 Git 仓库或 Git submodule。
- 门户与第二大脑是两个可独立启动、测试和构建的 Next.js 应用。
- 用户通过门户统一地址访问第二大脑：`/spaces/second-brain`。
- 门户内部将空间请求转发到第二大脑进程，浏览器不显示独立端口。
- 门户继续使用自身 SQLite，只保存场景、焦点和最近访问等门户数据。
- 第二大脑拥有自己的业务代码和数据库，不直接读写门户数据库。
- 当前不引入独立网关服务、统一登录、跨空间搜索、消息队列或云数据库。

## 3. 目标目录结构

```text
self_portal/
├── apps/
│   ├── portal/
│   └── second-brain/
├── packages/
│   └── space-contract/
├── docs/
├── package.json
└── package-lock.json
```

- `apps/portal`：现有门户应用，默认监听 `127.0.0.1:3100`。
- `apps/second-brain`：第二大脑独立应用，默认监听 `127.0.0.1:3201`。
- `packages/space-contract`：只保存空间清单、健康状态及其运行时校验，不保存任何具体空间业务代码。
- 根目录使用 npm workspaces 提供统一安装、启动、测试和构建命令。

## 4. 轻量空间协议

### 4.1 空间清单

每个空间必须提供满足以下结构的静态清单：

```ts
export interface SpaceManifest {
  protocolVersion: 1
  id: string
  name: string
  category: 'work' | 'life'
  basePath: `/spaces/${string}`
  healthPath: '/api/health'
}
```

第二大脑清单固定为：

```ts
export const secondBrainManifest: SpaceManifest = {
  protocolVersion: 1,
  id: 'second-brain',
  name: '我的第二大脑',
  category: 'life',
  basePath: '/spaces/second-brain',
  healthPath: '/api/health',
}
```

清单不保存端口或主机名。运行地址属于环境配置，由门户注册表通过 `SECOND_BRAIN_ORIGIN` 读取，开发环境默认值为 `http://127.0.0.1:3201`。

### 4.2 健康检查

每个空间必须提供健康检查：

```http
GET /spaces/second-brain/api/health
```

成功响应：

```json
{
  "protocolVersion": 1,
  "spaceId": "second-brain",
  "status": "ready"
}
```

门户使用共享 schema 校验响应。连接失败、超时、非 2xx、空间 ID 不一致或协议版本不支持，都视为不可用。健康检查只表示应用可以接收请求，不携带业务统计或个人数据。

## 5. 统一地址与转发

### 5.1 用户入口

门户中的第二大脑卡片路径从 `/scenes/second-brain` 迁移为：

```text
/spaces/second-brain
```

这个入口由门户拥有。门户在 700ms 超时内检查第二大脑状态：

- 可用：重定向到 `/spaces/second-brain/home`。
- 不可用：在原地址显示门户风格的“空间尚未启动”页面。

### 5.2 子应用路径

第二大脑设置固定 `basePath: '/spaces/second-brain'`，真实首页为 `/home`。门户使用 Next.js fallback rewrite 将以下请求转发到 `SECOND_BRAIN_ORIGIN`：

```text
/spaces/second-brain/:path*
```

门户自身的精确入口页优先于 fallback rewrite，因此空间未启动时不会直接暴露代理错误。页面、API、静态资源和 Next.js 资源都保持在统一前缀下。

## 6. 门户可见变化

门户整体布局、色彩、工作与生活分区保持不变，只增加与真实空间接入有关的状态：

- 第二大脑卡片显示“首个建设空间 · 独立应用”。
- 卡片操作改为“进入第二大脑”。
- 入口使用 `/spaces/second-brain`，不展示 `3201` 端口。
- 第二大脑不可用时显示统一风格落地页，包括“空间尚未启动”“检查空间状态”和“返回门户”。
- 不显示伪造知识数量、同步进度或活动数据。

## 7. 数据与依赖边界

- 门户可以依赖 `space-contract`，但不得依赖 `apps/second-brain` 内部模块。
- 第二大脑可以依赖 `space-contract`，但不得依赖门户的 service、repository 或 SQLite 文件。
- `space-contract` 不依赖任何应用，只允许使用 TypeScript 和运行时 schema 校验库。
- 门户和第二大脑分别拥有环境配置、数据库路径和迁移记录。
- 跨空间数据访问在本协议 V1 中禁止；未来如确有需求，必须通过新协议版本设计。

## 8. 启动和开发体验

根目录提供：

```powershell
npm.cmd run dev
npm.cmd run dev:portal
npm.cmd run dev:second-brain
npm.cmd test
npm.cmd run build
```

- `dev` 同时启动两个应用。
- 单独开发门户或第二大脑时可只启动对应应用。
- 只启动门户时，第二大脑卡片和入口必须显示真实不可用状态，不能出现浏览器 500 页面。

## 9. 错误处理

- 健康检查必须使用 700ms 有界超时，不能拖慢门户首页。
- 空间不可用是预期状态，不记录为门户内部错误，也不展示堆栈。
- 协议响应不合法时，门户显示“空间版本暂不兼容”。
- 未注册的 `/spaces/<id>` 显示门户的未知空间页面，并提供返回门户和场景管理入口。
- 转发后的业务错误由第二大脑应用自己处理，门户不解释其业务错误。

## 10. 测试与验收

### 协议测试

- 接受合法的 V1 清单和健康响应。
- 拒绝错误 `protocolVersion`、非法 `basePath`、空间 ID 不一致和额外敏感字段。

### 门户测试

- 第二大脑卡片使用 `/spaces/second-brain`。
- 健康时入口重定向到 `/spaces/second-brain/home`。
- 停止第二大脑后，入口显示“空间尚未启动”，并且门户仍可正常使用。
- 未注册空间显示安全回退页。

### 集成测试

- 根命令可以同时启动门户和第二大脑。
- 浏览器地址始终保持 `127.0.0.1:3100/spaces/second-brain/...`。
- 第二大脑页面、API 和静态资源能够通过统一前缀加载。
- 门户与第二大脑使用不同数据库，停止或重启其中一个不会破坏另一个的数据。

### 工作区清洁度

- 按 Next.js 16 当前官方建议，将自动生成的 `next-env.d.ts` 加入 `.gitignore`，不纳入版本控制。
- `typecheck` 在运行 TypeScript 前先执行 `next typegen`，确保全新检出也能生成所需声明。
- `tsconfig.json` 预先包含 `.next/types/**/*.ts` 和 `.next/dev/types/**/*.ts`，运行 `dev` 或 `build` 后不再自动补写配置。
- `*.tsbuildinfo` 加入 `.gitignore`。
- 执行开发、类型检查、测试和构建命令后，`git status --short` 不产生新的生成文件变化。

## 11. 交付顺序

1. 在当前门户分支修复 Next.js 生成文件污染，完成全部验证并合并到 `main`。
2. 从更新后的 `main` 创建新的 `codex/second-brain-foundation` 分支。
3. 将仓库迁移为 npm workspaces Monorepo，并保持门户行为不变。
4. 建立 `space-contract` 和第二大脑最小应用，实现统一入口与不可用状态。
5. 通过接入验收后，再为第二大脑业务能力编写独立设计规格。

## 12. 明确不包含

- 第二大脑知识条目、标签、关联、全文搜索和编辑功能。
- 登录、云同步、移动端、通知和多人权限。
- 门户与第二大脑共享数据库。
- 动态空间发现、插件市场或远程空间安装。
- 独立 Nginx、Caddy、Node 网关或容器编排。
