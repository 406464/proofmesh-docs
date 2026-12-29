# HTTP 接口与证明树分页

`pm-host` 为无头 Rust 控制面（Axum 路由），错误响应统一返回 `{"error": "<message>"}`（部分附 `retry` 等辅助字段）。任务列表与详情 GET 支持基于身份隔离的 `ETag` / `If-None-Match`（命中返回 `304`）；所有写操作在 Cookie 鉴权下强制同源 `Origin` 校验。

## 1. 发现、认证与成员凭据

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| `GET` | `/`、`/api/runtime` | 能力发现、版本 `commit`、`deployed_at`、已启用 `capabilities` 与端点清单（公开大屏开启时可匿名读）。 |
| `GET` | `/api/web/bootstrap` | 前端启动发现（匿名只读，`no-store`），返回 `github_enabled`、`project_api`（`"v4"` / `"legacy"`）、`task_tree_pages`、`capabilities` 等。 |
| `GET` | `/api/health` | 健康检查、`api_mode: "headless"`、verifier 模式与当前身份角色（受保护 Host 需凭据）。 |
| `GET` | `/api/cluster/live` | 集群实时快照；`?public=1` 公开视图省略具名成员榜与验证节点榜，仅保留聚合指标。 |
| `GET` | `/api/models/tiers` | 模型分档目录；带 `?model_id=<id>` 按当前认证身份计算有效档位与命中依据。 |
| `GET` | `/auth/github/start`、`/auth/github/callback`、`/auth/github/session` | GitHub PKCE S256 网页登录与会话状态查询。 |
| `POST` | `/auth/github/logout`、`/auth/github/account` | 吊销网页会话；获取账号 `tier`、角色、在途工作与验证历史。 |
| `POST` | `/auth/github/device/start`、`/auth/github/device/poll` | v4 客户端设备授权。 |
| `GET`/`POST` | `/api/me/tokens`、`POST /api/me/tokens/{token_id}/revoke` | 查询、签发（单成员上限 20）与自吊销 `pmt_` PAT。 |
| `GET`/`POST` | `/api/me/agents`、`/api/me/agents/{attach,revoke,heartbeat,disconnect}` | Prover 实例名额、心跳与断连管理。 |

## 2. 黑板任务、交付与规划接口

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| `GET` / `POST` | `/api/tasks` | 列出任务或新建 Lean 黑板任务（`shared_prelude` 须空白或省略，非空返回 `400`）。 |
| `GET` | `/api/dispatch/queue`、`/api/leaderboard`、`/api/verifiers` | 调度队列预览、跨任务贡献榜、Verifier 分档容量。 |
| `GET` | `/api/tasks/{task_id}/credits` | 单任务成员贡献与可复制鸣谢统计。 |
| `POST` | `/api/tasks/{task_id}/policy` | 更新任务策略；传非 `null` 的 `exploration_*` 字段返回 `501 exploration_policy_unsupported`。 |
| `POST` | `/api/tasks/{task_id}/nodes/{node_id}/{guidance,routing,release,review-count-counterexample}` | Planner 节点指引、难度路由、强制释放与计数反例审核。 |
| `POST` | `/api/tasks/{task_id}/proposals/{proposal_id}/review` | 审批或驳回重规划提案。 |
| `POST` / `GET` | `/api/verification-jobs`、`/api/verification-jobs/{job_id}` | 与 MCP `submit_proof` / `get_verification_job` 共享同一强类型服务链；未配置外部 Verifier 时入队返回 `503`。 |

## 3. 单题证明树服务端分页（`#1351`）

当 `/api/web/bootstrap` 返回 `task_tree_pages: true` 时，大题证明树按分支与游标服务端分页加载（所有路径相对 `/api/tasks/{task_id}`，均设 `Cache-Control: no-store`）：

| 路径 | 返回内容与语义 |
| --- | --- |
| `GET /tree` | 任务元数据、`server_time`、`root`（空树为 `null`）、全题 `counts` 及目录口径的叶子进度与派发计数。显式传 `?include_context=1` 才附带 `imports`、`frozen_statement`、`shared_prelude`。 |
| `GET /nodes?parent_node_id=P` | 返回父节点 `P` 的直接主子节点与活跃共享子节点（去重后按 `(seq, node_id)` 升序分页）。共享行标记 `is_shared: true`，`parent_node_id` 始终指向主父节点。 |
| `GET /nodes?q=文本&status=OPEN` | 省略 `parent_node_id` 即执行全题检索（`q` 与 `status` 可单传或组合）。每条结果附至多 8 级主路径 `ancestor_ids`（从上至下）与 `ancestors_truncated`。 |
| `GET /nodes/{node_id}/path` | 返回 `{task_id, items, next_parent_id}`：首项为目标节点，其后沿主父节点向上追溯；若 `next_parent_id` 非空，以其作为新起点继续按需读取更早祖先。 |
| `GET /nodes/{node_id}` | 单节点详情，含完整 `statement` 与 `depends_on`；已剪枝节点的该两字段分别返回 `""` 与 `[]`。 |

### 分页参数、筛选与状态码约束

- **游标与页长**：`limit` 默认 `50`，范围 `1–100`；列表返回 `{task_id, items, next_cursor}`（末页为 `null`），翻页时将 `next_cursor` 原样传入 `after`。
- **`status` 筛选**：默认 `ALL`，支持 `OPEN`（含过期租约）、`LEASED`、`VERIFYING`、`VERIFIED`、`DECOMPOSED`、`NEEDS_REPLAN`、`PAUSED`、`FAILED_HISTORY`（仅对有权查看当前版本失败历史者开放，无权返回 `403`）。
- **`VERIFYING` 隐私**：处于 `VERIFYING` 锁态的节点在分页与路径响应中不公开 `job_id`、持有者或 `lease_epoch`。
- **`q` 匹配**：不区分大小写的字面子串（≤ 256 字符），匹配节点 ID、状态、完整命题、认领者、贡献者、指引与暂停原因；摘要命题截断至 240 字符。
- **并发快照一致性**：跨任务/分支/筛选条件复用旧游标返回 `400`；翻页期间父版本变化、发生重规划或游标末行失效返回 `409`，客户端须从当前范围首页重读。

## 4. v4 Projects 与管理端点摘要

### v4 Projects（相对 `/api/v4/projects`，启用 `projects` 能力组）

- 项目：`GET /`、`POST /`、`GET /{p}`
- 研究台绑定：`PUT /{p}/benches/{b}`
- 工单：`GET /{p}/work`（支持 `?claimable=true`）、`POST /{p}/work`、`GET /{p}/work/{w}`、认领/提交端点
- 交付与复核：`GET /{p}/deliveries`（支持 `?pending=true`）、`GET /{p}/deliveries/{d}`、复核端点
- 知识条目：`GET /{p}/knowledge`（支持 `q`、`tag`、`kind`）、`POST /{p}/knowledge`、`GET /{p}/knowledge/{e}`
- 四个集合接口统一游标分页：`limit` 默认 `20`（`1–50`），返回 `{"items": [...], "next_after": "..."}`。

### 管理端点（`/api/admin/*`，仅 `admin`）

- 治理与状态：`overview`、`settings`、`tokens`、`github`、`notices`、`notices/revoke`、`maintenance`
- 模型分档热重载：`POST /api/admin/model-tiers/reload`
- 节点归属更正：`GET /api/admin/nodes/{node_id}`、`POST /api/admin/nodes/{node_id}/contributor`（`#1169`，支持 `expected_contributor` CAS）
- Verifier 运维：`verifiers/cooldown`、`verifiers/health-events`
