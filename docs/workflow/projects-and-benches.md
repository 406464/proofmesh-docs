# v4 项目与研究台接力

v4 Projects（`/api/v4/projects`）将“探索、数值实验、文献沉淀、跨台交接”从主仓 Lean 黑板解耦，由 Host 提供统一的项目隔离、研究台清单绑定、工单租约、异人复核与通用知识检索底座。

## 1. 启用与可见性隔离

- **启用路由**：确保 PG16 完成最新迁移（`pm-host --migrate`），在 `PROOFMESH_CAPABILITIES` 中加入 `projects`（如 `PROOFMESH_CAPABILITIES=core,projects`）。
- **可见性边界**：创建项目时指定 `visibility`（`private` 默认 / `public`）。
  - `public` 项目允许匿名、未绑定浏览器会话或非成员只读浏览项目摘要、工单、交付、复核历史与知识条目（永不返回 `members` 名单）。
  - `private` 项目对非成员隐藏，详情与嵌套路径一律返回 `404 project_resource_not_found`。
  - **写操作红线**：所有写接口（建项目、绑研究台、建工单、认领、交付、复核、写知识条目）均严格要求项目内具名成员与对应角色，公开可见性不授予任何写权限；管理员亦须属于该项目。

## 2. 标准协作链路：建项目 → 绑研究台 → 挂 `work` → 交卷 → 异人复核

所有路径均相对于 `/api/v4/projects`，请求体上限 `128 KiB`，交付正文上限 `64 KiB`。

### 步骤 1：创建项目

由具备规划权限（`planner` / `admin`，且满足 `planner_can_create_tasks`）的成员创建：

```json
POST /api/v4/projects
{
  "project_id": "goldbach-relay",
  "title": "Goldbach Parity Relay",
  "visibility": "private",
  "members": ["alice", "bob"]
}
```

### 步骤 2：绑定研究台清单

每项目最多绑定 **32** 个研究台。首次绑定 `expected_revision=0` 且必传完整 `manifest`，之后每次变更带当前 `revision` 乐观锁：

```json
PUT /api/v4/projects/goldbach-relay/benches/research-1227
{
  "expected_revision": 0,
  "enabled": true,
  "manifest": {
    "schema_version": 1,
    "bench_id": "research-1227",
    "version": "3.0.0",
    "display_name": "Research Relay 1227",
    "work_kinds": { "relay_step": { "label": "研究接力工单" } },
    "delivery_kinds": { "handoff_report": { "auto_accept_on_verify_pass": false } }
  }
}
```

- 同一项目内相同 `bench_id` + `version` 的清单内容不可变，修改字段须升版本号。
- 暂停单个研究台只需提交 `{"expected_revision": <cur>, "enabled": false}`：新建与新认领返回 `409 bench_paused`，已有有效租约仍可提交，历史引用与同项目其他研究台不受影响。

### 步骤 3：挂 `work`（支持单源与多源扇出/合并）

```json
POST /api/v4/projects/goldbach-relay/work
{
  "work_id": "step-02",
  "bench_id": "lean4-proof",
  "manifest_version": "0.1.0",
  "kind": "leaf",
  "title": "形式化上一步筛选引理",
  "spec": { "frozen_statement": "..." },
  "sources": [
    { "delivery_id": "<accepted_delivery_uuid>", "version": 1 }
  ]
}
```

- `source`（单来源简写）与 `sources`（数组，最多 **64** 项且不可重复）互斥。
- 所有引用来源必须属于同一项目、处于 `accepted` 状态且精确匹配 `version`。
- 同一份已接受交付可扇出派生多个子工单，一个新工单也可合并引用多份不同研究台的已接受交付。

### 步骤 4：认领、交卷与幂等重放

1. 通过 `GET /api/v4/projects/{p}/work?claimable=true` 查找开放工单并读取详情获取 `work_version` 与 `lease_epoch`。
2. 调用认领接口传入 `work_version` 与 `expected_epoch`，成功后状态变为 `LEASED` 且 `lease_epoch + 1`，租期取 `PROOFMESH_RUST_MCP_LEASE_TTL_SECS`（默认 `1800s`）。
3. 提交交付时附 `request_id`、`config_sha256`（64 位小写十六进制）、`evidence_level` 与正文（Host 计算 `content_sha256`）。同 `(project, work, author, request_id)` 字段一致时幂等返回原回执；修改内容返回冲突。提交后工作进入 `SUBMITTED`，复核状态为 `pending`。

### 步骤 5：异人复核（禁止自审）

- 复核者通过 `GET /api/v4/projects/{p}/deliveries?pending=true` 获取待审列表，阅读正文后携带 `version` 提交决定：
  - `accepted`：工作进入 `ACCEPTED`，允许后续工单通过 `source` / `sources[]` 引用。**人工接受只允许引用，不改变 `verification_status`（保持 `unverified`）**。
  - `needs_revision`：`work_version + 1` 并重新开放工单，保留旧交付记录，下一轮提交须更换 `request_id`。确认命题存在反例时，可在 `note` 中填写精确前缀 `STATEMENT_FALSE` 或 `STATEMENT_FALSE: <说明>`，列表将标记 `review_failure_class="STATEMENT_FALSE"`。

## 3. 通用知识条目（`pm_knowledge_entries`）

项目级知识库以 `project_id + entry_id` 隔离，替代已退役的旧离线签名索引与工具库目录：

- 字段约束：`kind`（1–64 字符）、`title`（≤ 512 字节）、`content`（≤ 64 KiB）、`tags`（≤ 32 项）、`metadata`（JSON 对象）。
- 检索方式：`GET /api/v4/projects/{p}/knowledge` 支持 `q`（PostgreSQL `tsvector` `websearch_to_tsquery('simple', ...)` 整词检索标题与正文）、`tag`（精确匹配）与 `kind`（精确匹配）；列表返回 512 字符预览，详情返回全文。

## 4. 725 `research-1227` 跨研究台接力实践

在 725 V3.0 架构中，不再把探索算法写死在 Host 底座，而是通过 **同项目双研究台绑定** 完成“开放研究 → 形式化落地”接力：

1. **并行绑定**：在同一个 v4 项目下同时绑定 `research-1227`（`3.0.0`，轻量化多 Agent 科研接力、6 字段结构化交接单、障碍账本与 `pm-atlas` 检索）与 `lean4-proof`（`0.1.0` 或试点验证清单）。
2. **断点接力**：上一棒 Agent 提交 6 字段交接报告并经非作者复核为 `accepted` 后，下一棒 Agent 在全新上下文中仅通过项目工单、`sources[]` 交付快照与知识库接棒，避免上下文污染与重复探索。
3. **跨台派生**：当 `research-1227` 产出的候选引理或反例经人工复核通过后，Planner 在同一项目下引用其 `delivery_id` + `version` 直接挂出 `lean4-proof` 工单，按需触发独立 Verifier 队列（如 `L1` / `AXIOMS` / `L2`）做确定性 Lean 4.36.0 核验。
4. **安全回滚与隔离**：暂停 `research-1227` 不影响 `lean4-proof` 的认领与验证；关闭 `projects` 能力组时，所有 `/api/v4/projects/*` 返回 `404 project_route_not_found`，已存表数据与交付完整保留。
