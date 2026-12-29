# 本地一键体验

如果你想在本机先试跑一遍 ProofMesh 的完整流程，**完全不需要安装 Lean 4**。`pm-host` 只依赖 PostgreSQL 16，主仓自带的 `local-up` 工具可以帮你两条命令、不到 1 分钟跑通全套项目协作闭环，跑完自动清理现场。

## 1. 准备工作

开始前，本机只需要具备：

1. **Rust 工具链**（`cargo`）；
2. **PostgreSQL 16**（以下三种方式任选其一）：
   - 本机已有正在运行的 Docker 容器 `pm-pg16`（工具默认自动复用，可用 `--container` 改名）；
   - 本机装有 Docker（加上 `--docker` 会自动拉起一次性 `postgres:16-alpine` 容器，用完即删，可用 `--image` 换镜像）；
   - 已有外部 PostgreSQL 16 数据库（通过 `--dsn` 或环境变量 `PROOFMESH_DATABASE_URL` 传入连接串）。

## 2. 两条命令跑通全流程

在 ProofMesh 主仓根目录运行：

```sh
cargo build --locked --manifest-path rust/Cargo.toml -p pm-tools --bin local-up
rust/target/debug/local-up
```

运行成功后退出码为 `0`，终端会打印 `=== ProofMesh 本地一键跑通：PASS ===`。

这条命令在背后自动完成了整套验证：

1. 编译或复用本地的 `target/debug/pm-host`；
2. 在 PostgreSQL 16 里建一个随机独立的临时 schema，并自动执行完整数据库迁移；
3. 在随机空闲端口启动独立的 `pm-host`（启用 `PROOFMESH_CAPABILITIES=health,projects`）；
4. 准备 `Plan`、`Author`、`Ada` 这几个测试身份，并绑定一份演示用的研究台清单 `local-demo@0.1.0`；
5. 按真实流程依次走完：创建私有项目 → 发布工单 → 认领 → 提交交付 → 验证断线重试不重复提交 → 验证自己审自己被拒绝 → 由非作者复核通过（`accepted`）→ 引用该成果发起后续接力工单（`followup`）→ 回查确认；
6. 停止本地服务，并彻底删掉临时 schema 或一次性容器。

## 3. 常用运行选项

如果你想自己拿 `curl` 调试接口，或者指定特定数据库与镜像，可以加上对应参数：

```sh
# 连接外部 PostgreSQL 16（跑完自动清理本次临时 schema）
local-up --dsn postgresql://proofmesh:proofmesh@127.0.0.1:5432/proofmesh

# 用一次性 Docker 容器（可替换为国内镜像源）
local-up --docker --image docker.m.daocloud.io/library/postgres:16

# 固定监听在 8787 端口，并保留服务与数据供手动调试
local-up --port 8787 --keep

# 调试结束后，按启动时输出的 state.json 路径一键清理
local-up --cleanup --state-file "<state.json 路径>"

# 输出机器可读的 JSON 结果（进度与日志走 stderr）
local-up --json
```

## 4. 离线检查自定义研究台清单

准备给 v4 项目绑定自己的研究台之前，可以先离线检查清单 JSON 是否符合规范（不需要数据库）：

```sh
cargo run --quiet --locked --manifest-path rust/Cargo.toml -p pm-tools --bin check-bench-manifest -- \
  --bench-id parity-725 path/to/bench.json
```

清单必须满足以下基本要求：

- `schema_version` 固定为 `1`，清单里的 `bench_id` 要与绑定路径中的 ID 一致；
- `work_kinds` 和 `delivery_kinds` 各自包含 1 到 64 项定义；
- `auto_accept_on_verify_pass` 只能省略或设为 `false`；
- 同一组 `bench_id` + `version` 绑定后内容不可原地修改，如需调整请升级 `version` 并带上当前的 `expected_revision`。

## 5. 检查本地服务接口契约

如果你已经在本地跑起了 `pm-host`，可以用配套工具核对核心接口行为是否符合契约（需提前准备好测试成员令牌与验证令牌）：

```sh
PROOFMESH_CONTRACT_MEMBER_TOKEN="<member_pat>" \
PROOFMESH_CONTRACT_VERIFIER_TOKEN="<verifier_token>" \
cargo run --locked --manifest-path rust/Cargo.toml -p pm-tools --bin check-host-contract -- \
  --base-url http://127.0.0.1:8788
```
