# ProofMesh 官方文档站

基于 [VitePress](https://vitepress.dev/) 构建的 ProofMesh v4 平台文档站，挂载于生产站 `/docs/` 路径下，视觉遵循 `proofmesh-web` 的 Avocado 主题（浅/暗双色、零远程 CDN 依赖）。

## 本地开发与构建

要求 Node.js 22+。

```sh
npm ci
npm run docs:dev        # 本地热更新预览（默认 http://localhost:5173/docs/）
npm run docs:build      # 构建静态产物至 docs/.vitepress/dist/
npm run docs:preview    # 预览构建产物（挂载于 /docs/）
```

## 生产挂载（`/docs/`）

构建产物 `docs/.vitepress/dist/` 可直接发布至 `{$PROOFMESH_PRODUCTION_ROOT:/opt/proofmesh/production}/docs`，并在主站 Caddyfile 的 Web SPA 回退之前引入 [deploy/docs.caddy](deploy/docs.caddy)：

```caddy
import /etc/proofmesh-proxy/docs.caddy
```

规则要点：
- `/docs` 自动 `308` 重定向至 `/docs/`；
- `/docs/assets/*` 带指纹文件启用 `immutable` 长缓存，支持 `docs-previous` 平滑滚更回退；
- 干净路径（`cleanUrls: true`）通过 `try_files {path} {path}/ {path}.html` 匹配静态 HTML。

## 文档基线

内容对齐 `ProofMesh` 主仓 `origin/dev @ 42adf5ee`（v4 控制面、3 级角色、15 个规范正交 MCP 工具、租约冷却/提前归还/两段式抢占、单题证明树分页、v4 Projects 与研究台接力、独立 Verifier 专用档位）。
