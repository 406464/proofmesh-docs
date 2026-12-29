# 本地 PG16 快速跑通

`pm-host` 只支持 PostgreSQL 16 且不在进程内执行 Lean 编译。通过原生 Rust 工具 `pm-tools` 提供的 `local-up` 命令，可以在本机零 Lean 依赖下，一键跑通临时 PG16 schema 迁移、项目/研究台绑定、认领、交付、异人复核与清理全流程。

## 1. 前置条件

- Rust 工具链（`cargo`）；
- 以下 PostgreSQL 16 来源之一：
  1. 本地运行中的 Docker 容器 `pm-pg16`（默认自动复用，可用 `--container` 修改）；
  2. Docker 可用（`--docker` 自动拉起一次性 `postgres:16-alpine` 容器，退出即删，可用 `--image` 换镜像）；
  3. 外部 PostgreSQL 16，通过 `--dsn` 或 `PROOFMESH_DATABASE_URL` 提供连接串。

## 2. 一键冒烟闭环

在主仓（`ProofMesh`）根目录执行：

```sh
cargo build --locked --manifest-path rust/Cargo.toml -p pm-tools --bin local-up
rust/target/debug/local-up
```

成功退出码为 `0` 并输出 `=== ProofMesh 本地一键跑通：PASS ===`。该命令自动执行以下动作：

1. 构建或复用 `target/debug/pm-host`；
2. 创建随机独立 schema `pm_localup_<32位十六进制>`，执行 `pm-host --migrate` 应用完整迁移；
3. 以 `PROOFMESH_CAPABILITIES=health,projects` 在随机空闲端口启动独立 `pm-host`；
4. 铸造 `Plan`、`Author`、`Ada` 等静态测试身份，绑定合成研究台清单 `local-demo@0.1.0`；
5. 依次验证：建私有项目 → 建工作 → 认领 → 提交交付 → 幂等重放 → 自审被拒 → 非作者复核 `accepted` → 引用建 `followup` → 回查；
6. 停止进程并清理随机 schema 或临时容器。

## 3. 常用运行选项

```sh
# 复用外部 PG16（结束自动 DROP 本次随机 schema）
local-up --dsn postgresql://proofmesh:proofmesh@127.0.0.1:5432/proofmesh

# 一次性容器（可选指定国内镜像）
local-up --docker --image docker.m.daocloud.io/library/postgres:16

# 固定端口并保留现场供 curl 调试
local-up --port 8787 --keep

# 调试完毕按输出的 state.json 清理现场
local-up --cleanup --state-file "<state.json 路径>"

# 机器可读 JSON 输出（进度与错误走 stderr）
local-up --json
```

## 4. 离线校验自定义研究台清单

在向 v4 项目绑定研究台前，可离线校验清单 JSON（无需 PostgreSQL）：

```sh
cargo run --quiet --locked --manifest-path rust/Cargo.toml -p pm-tools --bin check-bench-manifest -- \
  --bench-id parity-725 path/to/bench.json
```

清单核心约束（`BenchManifest::validate_for`）：
- `schema_version` 必须为 `1`，`bench_id` 与 PUT 路径一致；
- `work_kinds` 与 `delivery_kinds` 各含 1–64 项；
- `auto_accept_on_verify_pass` 只能省略或为 `false`；
- 同一 `bench_id` + `version` 绑定后内容不可变，修改内容必须升级 `version` 并携带当前 `expected_revision`。

## 5. 运行本地原生 PG16 契约测试

如需在本地对运行中的 `pm-host` 核对热点接口契约（需配置测试成员与验证令牌）：

```sh
PROOFMESH_CONTRACT_MEMBER_TOKEN="<member_pat>" \
PROOFMESH_CONTRACT_VERIFIER_TOKEN="<verifier_token>" \
cargo run --locked --manifest-path rust/Cargo.toml -p pm-tools --bin check-host-contract -- \
  --base-url http://127.0.0.1:8788
```
