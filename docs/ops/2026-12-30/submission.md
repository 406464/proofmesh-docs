# 提交失败与租约处理

[返回排查索引](./overview) · 2026-12-30（北京时间）

**在隔离环境中，认领现有叶子后，无需继续拆题就能提交证明并入队。** 缺少租约或代次不符时，HTTP 仍返回 200，MCP 工具却拒绝了请求。遇到提交失败，应先确认请求停在哪一步，再决定是否需要改写证明或拆题。

本次使用 Host 4.7.0（`af623366`）、Client 4.2.2（`159b4e90`）和 Web（`34b488eb`）。Host 入队、Web 表单和客户端回放分开测试。缺少同一线上请求的完整记录，无法把某次失败归因于其中一项。

## 从请求到裁决，逐层排查

| 观察到的现象 | 下一步检查 |
| --- | --- |
| 按钮不可用，未发出请求 | 确认节点是否已认领，代理是否匹配，租约是否仍有效，草稿有无内容。 |
| HTTP 413 或 429 | 413 检查实际请求体字节数和拒绝请求的服务。429 查看 `Retry-After` 和错误类型，详见[接口性能与限流](./host-performance)。 |
| HTTP 200，仍显示错误 | 先检查 JSON-RPC 顶层 `error`，再查 `result.isError` 和工具返回内容。遇到 `-32603`，读取 `error.data.http_status` 或传输错误原因。 |
| 返回 `QUEUED` 或响应中断 | 优先用 `job_id` 查询 `get_verification_job`。未收到作业号时，按原操作、节点、代理、租约代次和 `submission_id` 查询。状态未明前不要换键重交。 |
| 作业已结束 | 区分证明被拒、租约冲突和基础设施错误。只有验证终态才能回答证明是否通过。 |

Host 对 `/mcp` 的[请求体上限](https://github.com/ProofMesh-org/ProofMesh/blob/af623366b7ada4446bd6709fb8128041d6ea5f35/rust/crates/pm-router/src/routes/mcp.rs#L20-L22)为 4 MiB，[请求体读取失败时返回 413](https://github.com/ProofMesh-org/ProofMesh/blob/af623366b7ada4446bd6709fb8128041d6ea5f35/rust/crates/pm-router/src/routes/mcp.rs#L164-L167)。任务详情的下载大小无法说明提交请求是否超限。Client 的[错误映射](https://github.com/ProofMesh-org/ProofMesh-client/blob/159b4e90ba446871a2feab8309d10baf73a4ca38/proofmesh_client/stdio.py#L235-L303)和[传输异常处理](https://github.com/ProofMesh-org/ProofMesh-client/blob/159b4e90ba446871a2feab8309d10baf73a4ca38/proofmesh_client/stdio.py#L365-L379)也说明，仅看 RPC 编号不足以定位 HTTP 故障。

## 在同一叶子复测提交与重试

用 PostgreSQL 16.16 和真实 Host 在回环地址上运行，关闭后台任务。构造 4,865 个内部节点、14,595 个叶子的近满四叉树，选择未暂停的末叶 `P411-19459`。任务后端为 Lean，模拟验证器只记录收单次数、返回排队状态。测试题和编号均为合成数据。

通过 `/mcp` 的 `tools/call` 使用同一代理。证明内容取 `by trivial`，目标为 `True`。前三次提交分别用不同的显式提交键，最后一次原样重放第三次提交。

| 步骤 | 操作 | HTTP | 可复核结果 |
| --- | --- | ---: | --- |
| 1 | 未认领即调用 `submit_proof` | 200 | `isError=true`，提示 `stale or inactive lease` |
| 2 | 调用 `claim_node` | 200 | `LEASED`，本次 `lease_epoch=1` |
| 3 | 以代次 2 提交 | 200 | `isError=true`，提示 `lease_epoch does not match` |
| 4 | 以代次 1 提交 | 200 | `QUEUED`，生成作业号 |
| 5 | 原参数和原提交键重试 | 200 | `QUEUED`，作业号与步骤 4 相同 |

检查数据库中 `external_verification_jobs` 的行数、模拟验证器收单数和不同请求编号数，三项均为 1。可对照 Host 的[租约、会话和代次校验](https://github.com/ProofMesh-org/ProofMesh/blob/af623366b7ada4446bd6709fb8128041d6ea5f35/rust/crates/pm-service/src/verifier/reconciler.rs#L742-L784)。

该根题已拆解。本实验没有测试未拆的原根，也没有运行 Lean 或执行合并。另在 13:44:58 读取[主站 P411 详情](https://www.goldbach.tech/problems/erdos/api/task?lemma=L-erdos-p411)，当时 `takes_cuts=false`、`cut_reason=cuts_closed`。这两个字段描述主站是否接收 cut，不能据此判断 ProofMesh 叶子能否提交。

## 工作台与客户端的独立对照

- **草稿入口。** 用原版[草稿表单](https://github.com/ProofMesh-org/proofmesh-web/blob/34b488eb3e0e128063c0cc7b55092b9b1af1cb99/src/features/workbench/DraftVerifyTab.tsx#L215-L278)模拟八种状态。未领、已验证、其他代理持有、租约过期、缺少到期时间和显式归属不符六种状态均未发请求。持有效租约或 Host 明确确认代理匹配的两组，在填入内容后只发 `submit_proof(mode=draft)`。空内容均未调用工具。参见[工作台排查](./workbench)。
- **返回值识别。** 在 Web 模拟五类响应。缺租约和代次错误识别为工具错误，顶层 RPC 错误单独识别，排队响应判为待查，429 判为 HTTP 错误。五种情形各调用一次。
- **自动重试。** 在 Client 模拟普通 429，`Retry-After` 为 1 秒时，`submit_proof` 和 `decompose_node` 各发一次，`inspect_task` 发两次。后者遇到 3 秒等待或要求压缩时只发一次。详见[重试分支](https://github.com/ProofMesh-org/ProofMesh-client/blob/159b4e90ba446871a2feab8309d10baf73a4ca38/proofmesh_client/stdio.py#L78-L94)。不要把读取接口的重试行为套用到写操作。

## 拆题验算未完成时退出代理

这是与叶子提交独立的兼容性风险。Host 等待拆题组合证明的验算超过同步等待时间后，可能返回包含 `job_id` 和 `lease_epoch` 的 [`glue verification pending` 文本](https://github.com/ProofMesh-org/ProofMesh/blob/af623366b7ada4446bd6709fb8128041d6ea5f35/rust/crates/pm-service/src/verifier/reconciler/decomposition.rs#L299-L318)。[MCP 错误处理](https://github.com/ProofMesh-org/ProofMesh/blob/af623366b7ada4446bd6709fb8128041d6ea5f35/rust/crates/pm-service/src/mcp/dispatch.rs#L168-L195)将这类领域错误包装成工具错误。作业可能仍在执行。

在 Client 4.2.2 的 stdio 代理中模拟认领同一父节点，调用 `decompose_node`，替换远端响应后关闭代理。记录退出前的待查作业数，以及退出时是否调用 `save_checkpoint(release=true)`。测试使用模拟服务，无法据此确定真实 Host 是否执行释放。

| 拆题方式 | 自动释放 | 模拟响应 | 退出前待查数 | 发出释放请求 |
| --- | --- | --- | ---: | --- |
| 细分 | 开 | 带作业号的等待错误文本 | 0 | 是 |
| 骨架 | 开 | 带作业号的等待错误文本 | 0 | 是 |
| 细分 | 开 | 结构化 `pending=true` | 1 | 否 |
| 细分 | 关 | 带作业号的等待错误文本 | 0 | 否 |
| 细分 | 开 | 编译拒绝 | 0 | 是 |

开启[自动释放选项](https://github.com/ProofMesh-org/ProofMesh-client/blob/159b4e90ba446871a2feab8309d10baf73a4ca38/proofmesh_client/stdio.py#L501-L503)后，客户端先登记提交，再根据[响应处理结果](https://github.com/ProofMesh-org/ProofMesh-client/blob/159b4e90ba446871a2feab8309d10baf73a4ca38/proofmesh_client/stdio.py#L173-L199)决定是否[清除待查记录](https://github.com/ProofMesh-org/ProofMesh-client/blob/159b4e90ba446871a2feab8309d10baf73a4ca38/proofmesh_client/stdio.py#L427-L455)。[关闭代理](https://github.com/ProofMesh-org/ProofMesh-client/blob/159b4e90ba446871a2feab8309d10baf73a4ca38/proofmesh_client/stdio.py#L465-L488)时，仍在待查表中的提交能阻止对应租约被自动释放。等待错误文本可能提前移除这项保护。Host 在[拆题自动结算](https://github.com/ProofMesh-org/ProofMesh/blob/af623366b7ada4446bd6709fb8128041d6ea5f35/rust/crates/pm-service/src/verifier/reconciler/decomposition.rs#L102-L110)时仍检查父节点状态、租约代次、归属和有效期。

## 建议修复与验收

1. **Host 返回结构化待查状态。** 携带作业号、操作、节点和租约代次。客户端兼容旧响应时，按原提交键核对作业，避免只凭文本做决定。
2. **客户端退出前核对未决作业。** 对应作业仍在执行时保留租约，明确拒绝后沿用终态处理。旧作业的迟到响应不得释放新代次或自留子节点的租约。
3. **界面分开显示草稿、正式提交、入队和裁决。** 保留任务号、节点版本、租约代次、到期时间及作业查询入口。状态未知时提示查单，避免引导重复提交或无依据拆题。

待在隔离预发环境用真实验证器补测正确证明、错误证明、过期租约和慢作业。重放上面的五步，要求同键同参仍只有一个作业、一次入队。再覆盖断线重连、自动释放开关、自留子节点及新旧代次交错，逐项核对实际租约和作业终态。
