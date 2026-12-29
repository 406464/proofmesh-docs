# 部署与运维指南

ProofMesh 生产环境采用清晰的三层解耦架构，全部对外流量统一由 Caddy 终止 TLS 并分发：

- **控制面**：无头 Rust 服务（`pm-host`）+ PostgreSQL 16；
- **静态页面**：前端应用（`proofmesh-web`）与本文档站（`proofmesh-docs`）；
- **验证服务**：独立的 `pm-verifier-server` + `pm-worker`。

这种拆分让每一层都能独立升级、独立回滚，互不拖累。

## 1. 统一主站公网地址

整套环境只认一个规范的 HTTPS 主站根地址（不含路径，也不带结尾斜线），避免登录会话和跳转校验出问题：

- 组织变量 `PROOFMESH_PRODUCTION_ORIGIN` 必须与 `pm-host` 的 `PROOFMESH_ORIGIN` 严格一致；
- 蓝绿部署从 `/etc/proofmesh/server.env` 读取配置（单实例缺省时回退到 `/etc/proofmesh/github-login.env`）。这两个文件必须归 `root` 所有，且禁止组或其他用户写入；如果两者同时存在，里面的地址必须一致；
- 其他别名域名或裸 IP 访问，都应在 Caddy 层以 `308` 永久重定向到主站地址，确保 `__Host-proofmesh_session` 和 `__Host-proofmesh_state` Cookie 的同源与登录校验正常工作。

## 2. Caddy 路由分工与安全边界

生产 Caddyfile 按以下顺序匹配路由，逐层隔离内部端点、Worker 端口、主服务接口、文档站和前端 SPA：

| 路径规则 | 转发上游 / 处理方式 | 安全与缓存约束 |
| --- | --- | --- |
| `/metrics`、`/internal`、`/internal/*` | 直接返回 `404` | 仅限本机回环直连采集，严禁暴露公网 |
| `/v1/{capacity,resource-claim,dispatch-ack,start,decline,claim,payload,runner-payload,renew,complete,enroll,draft/enroll,draft/plan}` | `127.0.0.1:8792`（Worker 端口） | 只放行 `POST`，请求体 ≤ `64 KiB`；非 `POST` 返回 `405`；其他 `/v1/*` 返回 `404` |
| `/api/*`、`/mcp`、`/auth/github/{start,callback,session,logout,device/start,device/poll}`、`/install.sh`、`/install.ps1` | `127.0.0.1:8788`（`pm-host`） | `/mcp` 请求体 ≤ `4 MiB`；`/api/cluster/live` 等轮询接口开启 `zstd gzip` 压缩 |
| `GET /auth/github/account`（浏览器 HTML 请求，`Accept: *text/html*`） | 前端静态上游 | 设置 `Cache-Control: no-store` 与 `Vary: Accept`；API 调用与 `POST` 走 `pm-host` |
| `/docs`、`/docs/*` | 静态目录 `production/docs` | 见下方 `/docs/` 挂载片段，**必须放在 Web SPA 回退规则之前** |
| 其余所有路径 | `proofmesh-web` 静态目录 | 未命中静态文件时回退到前端 `index.html` |

### 挂载文档站 `/docs/`

在主站 Caddyfile 的 Web SPA 回退规则之前引入 `deploy/docs.caddy`（目录结构与主仓 `deploy/production/web-assets.caddy` 一致）。它会把 `/docs` 自动 `308` 跳转到 `/docs/`，对带指纹的 `/assets/*` 启用长期缓存，并在发版过渡期自动用 `docs-previous` 兜底旧资源：

```nginx
# Import in the production site's route before the Web SPA fallback.
# Matches web-assets.caddy layout under {$PROOFMESH_PRODUCTION_ROOT}.
@docsRoot path /docs
redir @docsRoot /docs/ 308

handle_path /docs/* {
	route {
		@docsAsset path /assets/*
		handle @docsAsset {
			route {
				header Cache-Control "public, max-age=31536000, immutable"
				file_server {
					root {$PROOFMESH_PRODUCTION_ROOT:/opt/proofmesh/production}/docs
					pass_thru
				}
				# Allow fingerprinted VitePress assets to outlive a rolling docs swap.
				@previousDocsAsset path_regexp previousDocsAsset ^/assets/(chunks/)?[A-Za-z0-9_][A-Za-z0-9_.-]*\.[A-Za-z0-9_-]{8}(\.lean)?\.(js|css|woff2?|ttf|png|svg)$
				file_server @previousDocsAsset {
					root {$PROOFMESH_PRODUCTION_ROOT:/opt/proofmesh/production}/docs-previous
					pass_thru
				}
				header Cache-Control "no-store"
				respond 404
			}
		}

		header Cache-Control "public, max-age=300, must-revalidate"
		root * {$PROOFMESH_PRODUCTION_ROOT:/opt/proofmesh/production}/docs
		try_files {path} {path}/ {path}.html
		file_server {
			pass_thru
		}
		header Cache-Control "no-store"
		rewrite * /404.html
		file_server {
			status 404
		}
	}
}
```

## 3. 蓝绿切换、迁移与发版核验

- **防止双槽抢跑后台任务**：同机运行双槽 `pm-host@.service` 时，必须提前建好一个持久空文件并配置 `PROOFMESH_RUST_BACKGROUND_LOCK_FILE`（使用规范绝对路径）。这样任意时刻都只有一个槽位在后台执行租约回收与外部验证对账，避免双写冲突。
- **只追加的数据库迁移**：所有迁移脚本只新增、不修改历史文件。切换新版本前先运行 `pm-host --migrate`，可通过 `PROOFMESH_MIGRATION_LOCK_TIMEOUT_MS`（默认 `5000` 毫秒）控制等待迁移锁的上限。
- **发版物料清单核验**：正式发布 PR 合并前，需要在 `deploy/production/release.json` 中固定经评审的 Client、Web 与 Verifier 提交 SHA，且全部必须是各自仓库 `main` 分支的祖先提交（由 BOM CI 自动检查）。

## 4. 各模块独立回滚清单

线上某一层出现问题时，可以直接按模块独立回滚，不必牵连其他服务：

| 故障范围 | 最小回滚操作 | 对数据库的影响 |
| --- | --- | --- |
| **文档站 `/docs/`** | 将 `production/docs` 原子切回 `docs-previous`，或移除 `import docs.caddy` 后重载 Caddy | 无 |
| **Caddy 代理二进制** | 执行 `deploy/production/upgrade-caddy.sh --rollback`（要求 v2.11.7+，当前固定 v2.11.9） | 无 |
| **v4 项目研究台** | 从 `PROOFMESH_CAPABILITIES` 中移除 `projects` 并重启 `pm-host`（路由立即返回 `404 project_route_not_found`） | 表与交付完整保留，无需回迁 |
| **外部验证器 / 专用队列** | 清空 `PM_VERIFY_DELIVERY_LANES` 或移除 `PM_VERIFY_*` 并重启 `pm-host` | 保留台账，恢复默认保守拦截 |
| **租约新机制开关** | 将 `PROOFMESH_RUST_RELEASE_AFTER_SUBMIT=0`、`PROOFMESH_RUST_LEASE_PREEMPTION_ENABLED=0` 或 `PROOFMESH_RUST_LEASE_RECLAIM_COOLDOWN_SECS=0` 并重启 | 无（在途 `VERIFYING` 作业继续后台结算） |
| **临时维护窗口** | 调用 `POST /api/admin/maintenance`（该接口本身豁免维护拦截，可随时解除维护态） | 无 |
