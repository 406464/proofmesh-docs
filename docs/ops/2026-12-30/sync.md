# 指定题接入与跨站同步

[返回排查索引](./overview) · 2026-12-30（北京时间）

**按完整题号查找，再分别核对两站允许的操作。** 例如 [`L-triangle-log-saving-og05` 工作台](https://proofmesh.goldbach.tech/workbench/L-triangle-log-saving-og05) 在 13:44:01 和 13:45:02 的 PM 目录记录均有 1 个就绪开放节点、0 个租约。该题当时已收录，能否领取取决于[实时检查](./catalogue)。

## 区分就绪、结题、认领与 cut

| 主站详情 | 已结 `resolved` | `readiness` | `claims_closed` | `takes_cuts` | PM 就绪开放节点 |
| --- | --- | --- | --- | --- | ---: |
| [og05](https://www.goldbach.tech/problems/triangle-log-saving/api/task?lemma=L-triangle-log-saving-og05) | false | ready | false | false | 1 |
| [pv05](https://www.goldbach.tech/problems/triangle-log-saving/api/task?lemma=L-triangle-log-saving-pv05) | true | ready | false | false | 1 |

两题在主站都显示 `ready`，但 pv05 已被反驳。只筛就绪条件会漏掉结题状态。两题当时均不接受主站 cut，原因分别为 `cuts_closed` 与 `settled`。PM 内部拆题、PM 提交叶子证明和向主站提交 cut 是三种操作，应分别核对。

## 与主站三个题组对账

取 PM [活跃且启派的 637 道根题](./catalogue)，按完整 `task_id` 与主站 [Erdős](https://www.goldbach.tech/problems/erdos/api/catalogue-status?view=compact)、[Goldbach](https://www.goldbach.tech/api/catalogue-status?view=compact)、[Triangle log saving](https://www.goldbach.tech/problems/triangle-log-saving/api/catalogue-status?view=compact) 目录的题号精确匹配。主站目录修订为 `944da691d2d02f918c8112399310a7a406da20d1`。各站采样时间在 13:44 至 13:47 之间，期间状态可能变化。

| 主站题组 | 同号题 | 主站已结 | 其中 PM 仍就绪 | 未结但关闭认领 |
| --- | ---: | ---: | ---: | ---: |
| Erdős | 132 | 11 | 7 | 0 |
| Goldbach | 41 | 21 | 21 | 4 |
| Triangle log saving | 26 | 1 | 1 | 0 |
| 合计 | 199 | 33 | 29 | 4 |

三角题组在主站有 1,777 道，490 道未结。与 PM 的交集为 26 道，25 道主站未结。这批交集在 PM 均就绪。

三组已结的 33 道中，8 道已证、25 道已反驳。其中仍就绪的 29 道在 PM 共 55 个就绪开放节点。另 4 道关闭认领的题共 5 个就绪开放节点。**37 道是需要核对来源和政策的同号题，不能直接计为误派。**

<details>
<summary>展开 37 道题的历史核对清单</summary>

| 完整题号 | 主站状态 | PM 就绪开放节点 |
| --- | --- | ---: |
| `L-triangle-log-saving-pv05` | 已反驳 | 1 |
| `L-erdos-p137` | 已反驳 | 1 |
| `L-erdos-p334` | 已证 | 0 |
| `L-erdos-p366` | 已反驳 | 0 |
| `L-erdos-p388` | 已证 | 8 |
| `L-erdos-p432` | 已反驳 | 0 |
| `L-erdos-p436` | 已证 | 4 |
| `L-erdos-p451` | 已证 | 1 |
| `L-erdos-p585` | 已证 | 1 |
| `L-erdos-p61` | 已反驳 | 1 |
| `L-erdos-p686` | 已反驳 | 0 |
| `L-erdos-p931` | 已证 | 10 |
| `L-goldbach-blue-linnik-short-two-power-variance` | 已证 | 8 |
| `L-goldbach-gn01-prime-bounded-bend` | 已反驳 | 1 |
| `L-goldbach-gn23-simpson-reversal` | 已反驳 | 1 |
| `L-goldbach-gn28-dyadic-midpoint-subtree` | 已反驳 | 1 |
| `L-goldbach-gn29-prime-norm-coordinate` | 已反驳 | 1 |
| `L-goldbach-gn33-growth-bow` | 已反驳 | 1 |
| `L-goldbach-gn48-bounded-strip-annotation` | 已反驳 | 1 |
| `L-goldbach-gn51-torus-knot-central-jump` | 已反驳 | 1 |
| `L-goldbach-gn54-anticommuting-rational-model` | 已反驳 | 1 |
| `L-goldbach-kc-omega-betahat-sum` | 已反驳 | 1 |
| `L-goldbach-kc-omega-mean-short-long` | 已反驳 | 1 |
| `L-goldbach-kc-omega-modm-equidist` | 已反驳 | 1 |
| `L-goldbach-kc-omega-parity-exceptional-interval` | 未结，关闭认领 | 1 |
| `L-goldbach-kc-omega-singular-series` | 已反驳 | 1 |
| `L-goldbach-kc-omega-target-modm` | 已反驳 | 1 |
| `L-goldbach-kc-radical-large-sieve-few-chars` | 已反驳 | 1 |
| `L-goldbach-kc-radical-short-char-sums` | 已反驳 | 1 |
| `L-goldbach-kc-shift-lem126-first-coefficient-regular` | 已反驳 | 1 |
| `L-goldbach-kc-shift-lem146-first-coefficient-size-x` | 已反驳 | 1 |
| `L-goldbach-kc-target-lem161-burgess-short` | 已反驳 | 1 |
| `L-goldbach-kc-target-lem162-large-sieve` | 已反驳 | 1 |
| `L-goldbach-kc-target-lem166-reciprocal` | 未结，关闭认领 | 1 |
| `L-goldbach-kc-target-lem23-character-sums` | 未结，关闭认领 | 1 |
| `L-goldbach-modular-inversion-orbit-pairing` | 未结，关闭认领 | 2 |
| `L-goldbach-ogp01-angles-typical` | 已证 | 1 |

</details>

## 适配器回放和部署核对

从适配器 `de7b55a` 提取 [`ExternalState::parse`](https://github.com/ProofMesh-org/ProofMesh-Adapter-Goldbach/blob/de7b55a2db6589bae3078f1acfb08a7d422ee502/src/goldbach_sync.rs#L272)，将 199 条记录的已证、已结、关闭认领与反驳标志分别映射到 `proved`、`resolved`、`claims_closed` 和 `refutation`。独立回放得到 33 条 `Solved`、4 条 `ClosedClaims` 和 162 条 `Open`。再用详情摘录复测，og05、P411 为 `Open`，pv05 为 `Solved`。

[同步逻辑](https://github.com/ProofMesh-org/ProofMesh-Adapter-Goldbach/blob/de7b55a2db6589bae3078f1acfb08a7d422ee502/src/runtime/sync.rs#L119)还涉及扫描、缓存及工单导入。仅回放解析函数无法说明线上同步结果。[适配器 #58](https://github.com/ProofMesh-org/ProofMesh-Adapter-Goldbach/pull/58) 涉及保留详情停派状态及 429 后续扫，合入时间晚于本次采样。复查时先核对部署版本。

## 处理建议与验收

1. 逐题核对来源题组、目录修订、冻结题面摘要、PM 原生任务与 v4 工单的映射，以及最近一次完整同步时间。来源不可用或题面不同的条目留待复核。
2. 仅在确认同一命题且同步政策要求联动时，才对已结题停止新派发。保留既有租约、历史回执和人工停派。允许独立研究的任务注明保留原因，关闭认领的条目单独核对。
3. 在隔离环境复测完整刷新、限流后恢复、目录修订变化和重复导入。确认已结题不会误开，人工停派不会被刷新覆盖，同一任务不会重复导入。按题号保存复核时间与决定。
