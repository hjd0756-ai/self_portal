# Self Portal｜个人门户

一个仅供本人使用的本地个人门户，用统一入口连接工作与生活中的不同数字空间。

当前项目只建设“门户壳”：首页负责聚焦、导航、搜索和扩展；简历筛选、第二大脑、读书、健身等具体空间将在门户稳定后分别设计和开发。

## 项目状态

| 项目项 | 当前状态 |
| --- | --- |
| 产品定位 | 已确认 |
| 门户视觉 | 已确认：深色沉浸式风格 |
| V1 设计规格 | 已完成 |
| 实施计划 | 已完成 |
| 门户开发 | 已完成 |
| 空间接入协议 | 已确认设计 |
| 具体空间开发 | 不属于门户 V1 |

当前阶段：**门户 V1 已完成开发与验收；具体空间仍未建设。**

## 本地运行

```powershell
npm.cmd install
npm.cmd run dev
```

## Workspace and unified entry

This repository is an npm-workspaces monorepo:

- `apps/portal` owns the portal, registration, health checks, and the user-facing entry.
- `apps/second-brain` is the first independent space shell.
- `packages/space-contract` defines the strict V1 space protocol.

Use the root commands for the complete workspace: `npm.cmd run lint`, `npm.cmd run typecheck`, `npm.cmd test`, `npm.cmd run build`, and `npm.cmd run test:e2e`.

The portal is the only browser origin presented to users. The Second Brain entry is `/spaces/second-brain`; its internal development port is an implementation detail and must not be linked in portal UI. The first-space shell is connected and reports its construction status, while Second Brain business features remain explicitly unbuilt. The protocol rules are in [the space integration design](docs/superpowers/specs/2026-07-16-space-integration-design.md).

## V1 范围

门户 V1 包含：

- 深色沉浸式首页。
- 工作与生活两个一级分区。
- 四个首发入口：简历筛选、我的第二大脑、读书、健身。
- 当前焦点、最近访问和场景级全局搜索。
- 场景新增、编辑、排序和启用状态管理。
- 各场景的统一占位页。
- 本机运行与 SQLite 本地持久化。

门户 V1 不包含任何具体空间的内部业务功能，例如简历解析、知识库编辑、图书管理或训练记录。

## 首发空间

### 工作空间

| 场景 | V1 状态 | 后续方向 |
| --- | --- | --- |
| 简历筛选 | 仅提供入口与占位页 | 简历上传、快速路由、完整评估、人工复核和批次报告 |

### 生活空间

| 场景 | V1 状态 | 后续方向 |
| --- | --- | --- |
| 我的第二大脑 | 仅提供入口与占位页 | 知识沉淀、关联、检索和项目资料管理 |
| 读书 | 仅提供入口与占位页 | 阅读计划、进度、摘录、感想和书评 |
| 健身 | 仅提供入口与占位页 | 训练计划、动作、重量和身体状态记录 |

每个具体空间都应作为独立项目经历“设计规格 → 实施计划 → 开发 → 验收”，不把未确认的业务功能直接塞进门户。

已确认采用同仓库 Monorepo：门户与具体空间是独立应用，通过共享的轻量空间协议接入。首个建设空间为“我的第二大脑”，用户通过门户统一地址 `/spaces/second-brain` 进入，不感知子应用端口。

## 已确认的设计原则

1. **一个门户，两个空间。** 工作与生活统一入口，但数据、视图和统计清晰分开。
2. **门户只做入口。** V1 不提前实现具体空间业务，避免范围失控。
3. **场景可扩展。** 新入口通过场景配置添加，不重写首页结构。
4. **本地优先。** 首版仅在本机运行，不加入账号、云同步和多人权限。
5. **真实状态。** 未建设的空间显示占位状态，不展示伪造统计或进度。
6. **视觉克制。** 使用近黑背景、深蓝灰卡片和低强度冷色光晕，避免传统管理后台感。

## 技术基线

- TypeScript + Next.js 本地全栈 Web 应用。
- 当前继续使用 Next.js App Router、Route Handlers 和服务层提供后端能力，不另建独立后端服务。
- 前后端同仓库、同进程运行，服务只绑定本机地址。
- SQLite 保存场景、当前焦点和最近访问。
- 数据输入使用 schema 校验。
- 数据库文件、环境文件、构建产物和临时视觉稿不提交 Git。

### 后端演进边界

- 门户只负责入口、场景配置、当前焦点、搜索和最近访问，不保存具体空间的业务数据。
- 简历筛选、第二大脑、读书和健身分别设计自己的业务模块和数据边界，默认不共用门户数据库。
- 只有出现跨设备同步、公网部署、统一登录、移动端共享数据或后台异步任务时，才评估抽取独立后端并将 SQLite 升级为服务端数据库。
- 在触发上述需求之前，不提前引入独立 Java、NestJS、微服务、消息队列或云数据库。

具体框架、目录结构、数据表和接口以实施计划和代码为准；README 只记录已经确认的项目级约束。

## 文档索引

| 文档 | 用途 | 状态 |
| --- | --- | --- |
| [门户 V1 设计规格](docs/superpowers/specs/2026-07-15-personal-portal-design.md) | 产品目标、信息架构、视觉、数据边界和验收标准 | 已确认 |
| [门户 V1 实施计划](docs/superpowers/plans/2026-07-15-personal-portal-v1.md) | 开发步骤、技术选型、接口、测试与交付顺序 | 已完成 |
| [空间接入协议设计规格](docs/superpowers/specs/2026-07-16-space-integration-design.md) | Monorepo 边界、统一入口、健康检查和第二大脑接入规则 | 已确认 |

后续文档按项目归档：

```text
docs/
└── superpowers/
    ├── specs/       # 已确认的设计规格
    └── plans/       # 可直接执行的实施计划
```

文件名统一使用：

```text
YYYY-MM-DD-<project-or-feature>-design.md
YYYY-MM-DD-<project-or-feature>-implementation.md
```

## 开发工作流

每个项目或功能按以下顺序推进：

1. 在 README 中确认项目位置、当前状态和相关文档。
2. 编写或更新设计规格，明确范围与验收标准。
3. 编写决策完整的实施计划。
4. 从 `main` 创建 `codex/<topic>` 分支。
5. 按计划开发，并完成测试、构建和视觉验证。
6. 提交草稿 PR，核对实现与设计规格是否一致。
7. 合并后更新 README 的状态、文档索引和路线图。

不在同一个分支中混合门户与具体空间的实现。

## 路线图

- [x] 确认门户定位与视觉方向。
- [x] 完成门户 V1 设计规格。
- [x] 完成门户 V1 实施计划。
- [x] 实现并验收门户 V1。
- [x] 确认轻量空间接入协议设计。
- [ ] 设计并建设我的第二大脑。
- [ ] 设计并建设简历筛选空间。
- [ ] 设计并建设读书空间。
- [ ] 设计并建设健身空间。

路线顺序可调整，但具体空间应在门户 V1 稳定后启动。

## 信息维护规则

README 是项目级索引，不代替详细规格。发生以下变化时必须同步更新：

- 项目阶段或路线图状态变化。
- 新增、停用或重命名空间。
- 新建设计规格或实施计划。
- 项目级技术基线、范围边界或开发流程改变。

详细业务规则只写入对应项目文档，README 保留摘要和链接，避免内容重复与版本冲突。
