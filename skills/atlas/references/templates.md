# Atlas 模板与示例

四层文档的骨架模板与一份填好的示例。生成任何一层的骨架前先读对应模板；示例展示填好的样子。

## 目录

1. 术语约定
2. L1 模板 · 系统总览
3. L2 模板 · 包 README
4. L3 模板 · 模块架构
5. L4 模板 · 能力合同
6. 示例 · acme-orders（填好的样子）

全部模板共同遵守：**层间引用 = 链接 + 一句话**。证据按层：L1/L3 的结构事实带可印证锚点（配置路径、代码入口）；L2/L4 用链接、命令或测试名作证据；叙述句不需锚点。

## 术语约定

| 词 | 指什么 | 落在哪层 |
| --- | --- | --- |
| 组件 | 运行时进程或服务（API、前端应用、worker、数据库、网关） | L1 |
| 包 / 模块 | 可独立交付的代码单元（workspace 包、语言包、库） | L2（对外定位）、L3（内部结构） |
| 能力 | 对外可调用的功能面（HTTP 端点、CLI 命令、公开 API） | L4 |

---

## L1 模板 · 系统总览

```markdown
# <系统名> System Overview

L1 系统总览：只回答「现在是什么样」。目录与分层边界归 <repo-structure 链接>；「为什么」归 <ADR 索引链接>。每行带锚点，核对方法见文末。

## 运行时组件

完整栈来自 <部署清单路径>（<N> 个服务）：

| 组件 | 位置 | 形态 | 端口 | 锚点 |
| --- | --- | --- | --- | --- |
| <组件> | <路径> | <一句话：它是什么> | <端口> | <compose / pyproject / Dockerfile> |

非服务类运行件（路由表、CLI、离线工具）单独一段说明，不进表。

## 调用与数据流

- <边缘：入口 / 网关>（<锚点>）
- <前端 → 后端：经过什么>（<锚点>）
- <装配点：谁进程内 / 进程间调用谁>（<锚点>）
- <认证>（<锚点>）
- <数据>（<锚点>）
- <产物 / 事实源>（<锚点>）

每条以「动词 + 对象」起，锚点括在句尾；读不出来的事实不写。

## 依赖边

方向规则归 <dependency-boundaries 链接>。以下是 <包清单字段> 声明的实际边：

- <装配中心：服务A → N 个包>
- <服务B → …>
- <能力包：X → {…}>
- <共享层：Y → {…}>

## 部署形态

| 形态 | 内容 | 锚点 |
| --- | --- | --- |
| <完整栈 / 发布子集 / 变体 / 本地开发 / CD> | <一句话> | <路径> |

## 同位主题（与总览同级，只持链接不代写）

| 主题 | 文档 | 一句话 |
| --- | --- | --- |
| 术语表 | `glossary.md` | 同一概念只一种叫法（建议必建） |
| 质量属性 / NFR | `quality-attributes.md` | SLO、容量、延迟、安全等级 |
| 外部系统 | `external-systems.md` | 用户、第三方服务、SaaS、数据源 |
| 横切关注点 | `cross-cutting.md` | 安全、可观测性、韧性、隐私 |

Atlas 不收这些内容，只登记入口；未建的行即缺口。

## 漂移核对

1. 组件行：<部署清单> 服务清单与本表对齐。
2. 端口：<服务描述字段> 与端口变量。
3. 依赖边：重解析 <包清单字段>。
4. 无法印证的行：修本文或记缺口；过期事实不静默保留。

owner: <归属> ｜ last-verified: <日期 + HEAD> ｜ status: <active / draft / deprecated>
```

## L2 模板 · 包 README

```markdown
# <包名>

<一句话定位：它是什么、给谁用。>

## 核心边界

- <对外提供什么>
- <不做什么，归谁>

## 导航表

| 阅读目的 | 文档 | 一句话 |
| --- | --- | --- |
| <想做什么> | <链接> | <那一句话> |

导航表登记本包全部 L3/L4 文档：新增即登记，删除即摘除；层间引用 = 链接 + 一句话。

owner: <归属> ｜ last-verified: <日期 + HEAD> ｜ status: <active / draft / deprecated>
```

## L3 模板 · 模块架构

```markdown
# <包名> 模块架构

内部子结构与扩展点。系统级事实归 L1，不在此重复。

## 子模块

| 子模块 | 职责 | 入口 |
| --- | --- | --- |
| <目录> | <一句话> | <文件路径> |

## 内部依赖

<目录间方向：一段文字或 Mermaid 图；须与包清单声明一致>

## 扩展点

- <扩展点：改哪里、遵守什么约束>

owner: <归属> ｜ last-verified: <日期 + HEAD> ｜ status: <active / draft / deprecated>
```

## L4 模板 · 能力合同

```markdown
# <能力名>

<一句话：这个能力做什么。>

## 接口

<调用方式：端点 / CLI / 函数签名；参数与返回的核心语义。生成型 schema（OpenAPI / typedoc）用链接，不复制>

## 边界

- <管什么>
- <不管什么，归谁>

## 验证与当前验收

- 验证命令：<命令>
- 当前状态：<通过 / 失败 / 未验证>

owner: <归属> ｜ last-verified: <日期 + HEAD> ｜ status: <active / draft / deprecated>
```

---

## 示例 · acme-orders（填好的样子）

同一个虚构小仓（pnpm monorepo：`apps/web`、`apps/api`、`packages/*`，compose 三服务）贯通四层。

### L1 示例 · `Docs/architecture/system-overview.md`

```markdown
# acme-orders System Overview

L1 系统总览：只回答「现在是什么样」。目录边界归 repo-structure.md；「为什么」归 adr/。每行带锚点。

## 运行时组件

完整栈来自 docker/compose.yml（3 个服务）：

| 组件 | 位置 | 形态 | 端口 | 锚点 |
| --- | --- | --- | --- | --- |
| web | apps/web | Next.js 订阅端 | 3000 | docker/compose.yml `web` |
| api | apps/api | Fastify 订单 API | 8080 | docker/compose.yml `api` 端口映射 |
| postgres | docker/ | 数据层 | 5432 | docker/compose.yml `postgres` |

packages/routing 不是运行时服务：纯数据路由表，由 web 消费（packages/routing/README.md 铁律）。

## 调用与数据流

- 前端 → api：经生成的客户端 @acme/api-client（apps/web/package.json workspace 依赖）。
- 数据：api 经连接池 → postgres（DATABASE_URL，docker/compose.yml env）。

## 依赖边

以下是 package.json `workspace:*` 声明的实际边：

- api → {db, api-client}
- web → {api-client, routing}
- db → {types}；api-client → {types}

## 部署形态

| 形态 | 内容 | 锚点 |
| --- | --- | --- |
| 完整栈 | 3 服务 | docker/compose.yml |
| 本地开发 | 根 `dev` 脚本 | package.json |

## 漂移核对

1. 组件行：compose 服务清单与本表对齐。
2. 端口：各 app description 与 compose 端口变量。
3. 依赖边：重解析 `workspace:*`。
4. 无法印证的行：修本文或记缺口。

## 同位主题

| 主题 | 文档 | 一句话 |
| --- | --- | --- |
| 术语表 | Docs/glossary.md | 订单域术语唯一叫法 |
| 质量属性 | quality-attributes.md | 缺口：未建 |

owner: core-team ｜ last-verified: 2026-12-13, HEAD a1b2c3d ｜ status: active
```

### L2 示例 · `apps/api/README.md`

```markdown
# @acme/api

订单域的 HTTP API：受理下单、查询与状态流转。

## 核心边界

- 提供订单域全部 HTTP 端点与业务规则。
- 不持有 schema 与迁移（归 @acme/db）；不做前端路由（归 web）。

## 导航表

| 阅读目的 | 文档 | 一句话 |
| --- | --- | --- |
| 模块内部结构 | docs/architecture.md | 三个子模块：路由、领域、仓储适配 |
| 下单接口合同 | docs/api/create-order.md | 事务边界与幂等键 |
| 数据访问边界 | ../db/README.md | schema 唯一归属 @acme/db |

owner: core-team ｜ last-verified: 2026-12-13, HEAD a1b2c3d ｜ status: active
```

### L3 示例 · `apps/api/docs/architecture.md`

```markdown
# @acme/api 模块架构

## 子模块

| 子模块 | 职责 | 入口 |
| --- | --- | --- |
| src/routes/ | 端点定义与参数校验 | src/routes/index.ts |
| src/domain/ | 订单状态机与业务规则 | src/domain/order.ts |
| src/repos/ | 领域对象与 db 包的映射 | src/repos/order.ts |

## 内部依赖

routes → domain → repos → @acme/db；routes 不直接 import repos 之外的 db 导出。

## 扩展点

- 新端点：加 src/routes/<resource>.ts 并在 index 注册；参数校验走 zod schema。
- 状态流转新增：改 src/domain/order.ts 状态表；不绕过状态机直接 UPDATE。

owner: core-team ｜ last-verified: 2026-12-13, HEAD a1b2c3d ｜ status: active
```

### L4 示例 · `apps/api/docs/api/create-order.md`

```markdown
# create-order

受理一次下单并返回订单号。

## 接口

POST /orders；body 见 apps/api/src/routes/orders.schema.ts（zod，OpenAPI 的唯一来源）。幂等键：Idempotency-Key 头。

## 边界

- 管参数校验、状态机初值、事务提交。
- 不管支付扣款（归 worker 的 payment 能力）；不管库存补偿（归 domain/compensation）。

## 验证与当前验收

- 验证命令：pnpm --filter @acme/api test -- create-order
- 当前状态：通过

owner: core-team ｜ last-verified: 2026-12-13, HEAD a1b2c3d ｜ status: active
```
