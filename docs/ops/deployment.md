# 生产部署与回滚边界

ProofMesh 生产环境按三层解耦部署：无头 Rust 控制面（`pm-host` + PostgreSQL 16）、独立静态前端与文档（`proofmesh-web` + `proofmesh-docs`）、独立验证服务（`pm-verifier-server` + `pm-worker`），统一由 Caddy 终止 TLS 并分发路由。

## 1. 单主源公网地址（`PROOFMESH_ORIGIN`）

- 组织变量 `PROOFMESH_PRODUCTION_ORIGIN` 必须为无路径、无尾斜线的规范 HTTPS 地址，且与 `pm-host` 的 `PROOFMESH_ORIGIN` 严格一致。
- 蓝绿部署从 `/etc/proofmesh/server.env` 读取（单实例缺省时回退 `/etc/proofmesh/github-login.env`），文件须由 `root` 持有且禁止组/其他用户写入；两文件同在时地址必须一致。
- 所有别名域名或 IP 应在 Caddy 层 308 跳转至规范 Origin，保证 `__Host-proofmesh_session` 与 `__Host-proofmesh_state` Cookie 的同源与 PKCE 校验不失效。

## 2. Caddy 路由与安全边界

生产 Caddyfile 必须按顺序隔离敏感路径、Worker 入口、Engine 接口、文档站与 Web SPA：

| 路径规则 | 目标上游 | 安全约束 |
| --- | --- | --- |
| `/metrics`、`/internal`、`/internal/*` | 直接返回 `404` | 仅本机回环直连采集，禁止公网穿透 |
| `/v1/{capacity,resource-claim,dispatch-ack,start,decline,claim,payload,runner-payload,renew,complete,enroll,draft/enroll,draft/plan}` | `127.0.0.1:8792`（Worker 端口） | 仅允许 `POST`，请求体 ≤ `64 KiB`；非 `POST` 返回 `405`；其他 `/v1/*` 直接 `404` |
| `/api/*`、`/mcp`、`/auth/github/{start,callback,session,logout,device/start,device/poll}`、`/install.sh`、`/install.ps1` | `127.0.0.1:8788`（`pm-host`） | `/mcp` 请求体 ≤ `4 MiB`；`/api/cluster/live` 等轮询路径启用 `zstd gzip` 压缩 |
| `GET /auth/github/account`（`Accept: *text/html*`） | Web 静态上游 | `Cache-Control: no-store` + `Vary: Accept`；API 客户端与 `POST` 走 `pm-host` |
| `/docs`、`/docs/*` | 静态文档目录 `production/docs` | 详见下方 `/docs/` 挂载片段，必须在 Web SPA 回退之前引入 |
| 其余路径 | `proofmesh-web` 静态目录 / SPA | 未命中静态文件回退 `index.html` |

### 挂载文档站 `/docs/`（`deploy/docs.caddy`）

在主站 Caddyfile 的 Web SPA 回退之前引入 `docs.caddy`（路径结构对齐主仓 `deploy/production/web-assets.caddy`）：

```nginx
@docsRoot path /docs
redir @docsRoot /docs/ 308

handle_path /docs/* {
	route {
		@docsAsset path /assets/*
		header @docsAsset Cache-Control "public, max-age=31536000, immutable"

		@docsHtml {
			not path /assets/*
		}
		header @docsHtml Cache-Control "public, max-age=300, must-revalidate"

		file_server {
			root {$PROOFMESH_PRODUCTION_ROOT:/opt/proofmesh/production}/docs
			try_files {path} {path}/ {path}.html /404.html
			pass_thru
		}
		@previousDocsAsset path_regexp previousDocsAsset ^/assets/[A-Za-z0-9_][A-Za-z0-9_.-]*\.[A-Za-z0-9_-]{8}\.(js|css|woff2?|ttf|png|svg)$
		file_server @previousDocsAsset {
			root {$PROOFMESH_PRODUCTION_ROOT:/opt/proofmesh/production}/docs-previous
			pass_thru
		}
		header Cache-Control "no-store"
		respond 404
	}
}
```

## 3. 蓝绿双槽与后台任务协调

- 同机部署双槽 `pm-host@.service` 时，必须预建持久空文件并配置 `PROOFMESH_RUST_BACKGROUND_LOCK_FILE`（规范绝对路径），确保任意时刻只有一个槽位执行后台租约回收与外部 Verifier 对账，避免双写竞争。
- 数据库迁移始终**只追加、不篡改历史脚本**；部署前执行 `pm-host --migrate`，可通过 `PROOFMESH_MIGRATION_LOCK_TIMEOUT_MS`（默认 `5000`）控制迁移锁等待上限。
- 正式发布 PR 合并前须在 `deploy/production/release.json` 固定经评审的 Client、Web 与 Verifier 提交 SHA，且全部为各仓 `main` 的祖先提交（由 BOM CI 自动核验）。

## 4. 分层回滚边界

各子系统彼此解耦，可独立回滚而不互相牵连：

| 故障域 | 最小回滚动作 | 数据库影响 |
| --- | --- | --- |
| **文档站 `/docs/`** | 将 `production/docs` 原子切回 `docs-previous` 或移除 `import docs.caddy` 并重载 Caddy | 无 |
| **Caddy 代理二进制** | 执行 `deploy/production/upgrade-caddy.sh --rollback`（要求 v2.11.7+，当前固定 v2.11.9） | 无 |
| **v4 Projects 试点** | 从 `PROOFMESH_CAPABILITIES` 移除 `projects` 并重启 `pm-host`（路由立即返回 `404 project_route_not_found`） | 保留表与交付，不回迁 |
| **独立 Verifier / 专用档位** | 清空 `PM_VERIFY_DELIVERY_LANES` 或移除 `PM_VERIFY_*` 并重启 `pm-host` | 保留台账，恢复 fail-closed |
| **租约新机制开关** | 将 `PROOFMESH_RUST_RELEASE_AFTER_SUBMIT=0` / `PROOFMESH_RUST_LEASE_PREEMPTION_ENABLED=0` / `PROOFMESH_RUST_LEASE_RECLAIM_COOLDOWN_SECS=0` 并重启 | 无（在途 `VERIFYING` 作业继续后台结算） |
| **Host 维护窗口** | `POST /api/admin/maintenance`（该路径豁免维护拦截，可随时关闭维护态） | 无 |
