# 验证架构与专用档位

`pm-host` 本身不内嵌 Lean 4 编译器，也已移除历史内置验证表（`public_verification_jobs` / `verification_jobs` 由迁移 `0026` 删除）。所有编译与公理审计统一交由独立的 `ProofMesh-Verifier`（`pm-verifier-server` + `pm-worker --service`）完成，Host 仅负责派发、签名核验与落库。

## 1. 统一架构与数据归属

| 组件 / 表 | 职责 |
| --- | --- |
| `external_verification_jobs` | 迁移 `0028` / `0030` 建立的 MCP 外部验证派发记录（正式证明、草稿与拆题胶水）。 |
| `pm_delivery_verifications` | 迁移 `0028` 建立的 v4 项目交付验证台账，记录原文摘要、实际组装输入摘要与对账结果。 |
| `pm-verifier-server` | 管理本地队列、载荷、执行租约、超时换租、故障重排与 `pm-verifier-v1\n` HMAC-SHA256 签名回执；不连接 PM 数据库。 |
| `pm-worker --service` | 在受控 Lean 4.36.0 + Mathlib 环境中执行编译与检查；不持有 Host 凭据或签名密钥。 |

`pm-host` 默认 fail-closed：未配置 `PM_VERIFY_*` 时，MCP `submit_proof` / `decompose_node` 返回不可用错误（HTTP `503` / MCP `isError=true`），v4 交付保持 `unverified`。

## 2. 社区 Draft Verifier 与边缘接入（Edge Verifier）

面向社区成员志愿算力与边缘验证节点，统一 `pm-verifier-server` 拆分两个严格隔离的监听端口：

- **内部队列端口（默认回环 `:8791`）**：仅限本机 `pm-host` 通过 `PM_VERIFY_URL` 调用 `/v1/enqueue*`、`/v1/status`、`/v1/stats`；**严禁暴露到公网**。
- **外部 Worker 端口（默认 `:8792`，经 Caddy 反代）**：仅放行明确白名单路径的 `POST` 请求（`/v1/capacity`、`/v1/resource-claim`、`/v1/dispatch-ack`、`/v1/start`、`/v1/decline`、`/v1/claim`、`/v1/payload`、`/v1/runner-payload`、`/v1/renew`、`/v1/complete`、`/v1/enroll`、`/v1/draft/enroll`、`/v1/draft/plan`），请求体上限 `64 KiB`，非 `POST` 返回 `405`，其余 `/v1/*` 直接 `404`。

### 成员接入个人草稿节点

```sh
# Linux / macOS（需 Docker Compose v2）
curl -fsSL https://proofmesh.goldbach.tech/install.sh | sh -s -- verifier
```

- 个人节点仅消费 `lean4:l1-draft` 志愿草稿，回执恒为 `trusted: false`，绝不写入正式证明状态。
- 受信节点须由管理员单独准入配置，不会因重装客户端自动提权。
- 若启用负向金丝雀隔离回调（`PM_VERIFY_QUARANTINE_TOKEN`），异常节点触发回环接口 `POST /internal/verifiers/quarantine` 立即降级对应 PAT。
- **无 Docker 的 Linux 宿主机**：检出 `tests/cross_repo/workbenches-v1.json` 锁定的 `ProofMesh-Verifier` 提交，编译 `pm-worker` 并在 `bwrap` + systemd 用户资源限制下运行 `pm-worker --service`（原 Python Worker zipapp 已退役；普通宿主机禁用容器专用 `--sandbox-external`）。

## 3. Trusted Lean Lanes（六档受信队列）

针对高保障验证需求，每档独立部署受信 `pm-verifier-server` 与 `pm-worker --service`，按项目与档位隔离队列目录、端口、Worker ID 与密钥：

| 档位 | `auto_verify_capability` | 交付类型与验证含义 |
| --- | --- | --- |
| **L1** | `lean4:l1` | `leaf_proof`，冻结叶子命题主证明编译；**仅受信 L1 通过才将交付置为 `verified`**。 |
| **AXIOMS** | `lean4:axioms` | 对冻结命题的具名声明执行传递公理检查。 |
| **L2** | `lean4:l2` | Lean + Lake + 本地 toolkit / 官方守卫 + 公理全套预检。 |
| **BUILD_L1** | `lean4:module-build` | 签名环境后缀 `:build-l1`，独占锁构建模块（逐字节核对本地模块源码）。 |
| **BUILD_L2** | `lean4:module-build` | 签名环境后缀 `:build-l2`，在 L2 基线执行模块构建。 |
| **CERTIFICATE** | `lean4:certificate` | 预编译 `checklemma` 导出并二次校验叶子证书（回执 `detail` 仅记录 `sha256:<hex>`）。 |

::: warning 证据边界
`AXIOMS`、`L2`、`BUILD_L1`、`BUILD_L2`、`CERTIFICATE` 五个专用档位仅写入带签名的附加 `outcome`，不会将交付的 `verification_status` 变为 `verified`，也不会改变 `review_status`。
:::

## 4. 先对拍、再逐档放量与紧急回滚

1. **离线对拍（`PM_VERIFY_DELIVERY_LANES` 留空）**：使用 `pm-tools` 的 `verifier-shadow` 以只读 `PM_SHADOW_TOKEN` 对目标交付执行 `dispatch` 与 `receipt`，与独立参考执行比对 `agrees` / `differs` / `inconclusive`：
   ```sh
   cargo build --locked --manifest-path rust/Cargo.toml -p pm-tools --bin verifier-shadow
   rust/target/debug/verifier-shadow dispatch scope.json "$DELIVERY_ID"
   rust/target/debug/verifier-shadow receipt scope.json "$DELIVERY_ID"
   ```
2. **逐档启用**：在 Host 环境中为目标档位配置 `PM_VERIFY_<档位>_{PROJECT_ID,ENVIRONMENT,URL,WORKER_ID,SUBMIT_TOKEN,RECEIPT_KEY}`，设置 `PM_VERIFY_DELIVERY_LANES=AXIOMS` 并滚动重启 Host，核对 `/api/verifiers` 与签名回执后再逐步追加其余档位。
3. **紧急回滚**：清空 `PM_VERIFY_DELIVERY_LANES`（或移除异常单档 / 移除 `PM_VERIFY_*`）并重启 `pm-host`，立即停止新派发与结果轮询，恢复 fail-closed 默认态，**无需回退数据库迁移**。

## 5. 分档容量观测语义

`/api/cluster/live` 与 `/api/verifiers` 的 `capacity` 字段区分“未上报”与“实测为零”：
- `reported: false` 表示无该档位遥测，不可据此判定缺机；
- `reported: true` 且 `workers = 0` 表示已上报但全部离线；
- 正式档位读取 `available_trusted_slots`，草稿档位 `L1_MATHLIB` 读取 `available_draft_slots`；多档位可能共享物理槽位，不可逐行相加。
