# 题量与可领取范围

[返回排查索引](./overview) · 2026-12-30（北京时间）

**先确定在数根题、节点，还是某个账号当前可领的任务。** 同一时刻，目录中可以有上万道根题，而只有数百道具备就绪开放节点。每个根题也可能有多个这样的节点。

## 从目录总量到就绪节点

13:44:01 的 [PM 公开快照](https://proofmesh.goldbach.tech/api/cluster/live?public=1&omit=leaderboards) 使用 Host 4.7.0。按以下顺序统计，每一步都使用同一份响应。

| 范围 | 数量 | 计算条件 |
| --- | ---: | --- |
| 全部根题 | 13,168 | 按 `task_id` 去重 |
| 活跃根题 | 11,083 | 只保留 `status = ACTIVE` |
| 活跃且启派 | 637 | 继续筛选 `dispatch_enabled = true` |
| 至少一个就绪开放节点的根题 | 601 | 继续筛选 `solvability.ready_open_nodes > 0` |
| 开放节点 | 791 | 对上述 **637** 道启派根题求和 `open_nodes` |
| 就绪开放节点 | 789 | 对同一批根题求和 `solvability.ready_open_nodes` |

公开响应的根题数组为 [`tasks_summary`](https://github.com/ProofMesh-org/ProofMesh/blob/af623366b7ada4446bd6709fb8128041d6ea5f35/rust/crates/pm-service/src/live/snapshot.rs#L245)，[每行同时包含任务字段和就绪信息](https://github.com/ProofMesh-org/ProofMesh/blob/af623366b7ada4446bd6709fb8128041d6ea5f35/rust/crates/pm-service/src/live/mod.rs#L337)。如果请求省略了任务摘要，缺少该数组应按未采集处理。角色、模型档位、并发额度和实时租约仍会影响[实际领取](/workflow/tasks-and-dispatch)。

- 其余 2,085 道根题中，2,075 道预检通过，9 道合并失败，1 道归档。预检通过仍需另查合入结果。
- 活跃根题中 10,446 道未启派，其中 256 道有 `catalogue_paused` 标记。其他未启派任务的原因需要单独核对。
- 637 道启派题中，34 道没有开放节点，另 2 道各有 1 个开放节点但尚未就绪。

### 两道有开放节点却不能派发的例子

13:45:02 复查 `L-legendre-liouville-rough4-imaginary` 和 `L-legendre-liouville-rough4-parity`，两题的 `solvability.missing_modules` 与 `solvability.missing_signature_indexes` 均列出 `Conjectures.Goldbach.RoughFifthBridge`。

这说明采样时缺少对应的环境和签名索引覆盖。先对照同一验证端的模块挂载、索引版本和上报时间，再查依赖状态。覆盖恢复后，确认两份缺失列表已清空，并核对[就绪开放节点计数](https://github.com/ProofMesh-org/ProofMesh/blob/af623366b7ada4446bd6709fb8128041d6ea5f35/rust/crates/pm-service/src/workbench/mod.rs#L323)。单凭缺失列表不能断定磁盘文件丢失。

## 为什么可能只看到 25 道

| 位置 | 口径 | 如何核对 |
| --- | --- | --- |
| 指定题组 | 三角题组在 PM 命中 26 道，其中主站未结 25 道 | 参阅[跨站核对](./sync)，清空题组与状态筛选后再比较 |
| 适配器 | [`import_max` 默认 25](https://github.com/ProofMesh-org/ProofMesh-Adapter-Goldbach/blob/de7b55a2db6589bae3078f1acfb08a7d422ee502/src/config.rs#L346)，可配置 | 只限制[完整扫描中新增的工单](https://github.com/ProofMesh-org/ProofMesh-Adapter-Goldbach/blob/de7b55a2db6589bae3078f1acfb08a7d422ee502/src/runtime/sync.rs#L217)，不能推导原生任务总量 |
| 网页 | 对照版本的[工作台](https://github.com/ProofMesh-org/proofmesh-web/blob/34b488eb3e0e128063c0cc7b55092b9b1af1cb99/src/features/workbench/TaskDirectory.tsx#L142)和[监控表](https://github.com/ProofMesh-org/proofmesh-web/blob/34b488eb3e0e128063c0cc7b55092b9b1af1cb99/src/components/ui/DataTable.tsx#L45)默认每页 10 条 | 区分页长、当前筛选命中数和全站总量 |

若要复现特定页面的数字，需保存入口、筛选条件、角色类别和采样时刻。仅凭数值相同无法判断来源。

## 目录改进与验收

建议分别展示目录根题总数、当前筛选命中数、就绪节点数及本人可领数，并提供清空筛选的入口。固定快照后先筛选再分页，遍历所有页，核对跨页题号无遗漏、无重复。切换身份或租约变化后应重新判断可领取范围。
