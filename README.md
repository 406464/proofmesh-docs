# ProofMesh 文档站

基于 [VitePress](https://vitepress.dev/) 构建的 ProofMesh 官方文档站，部署于主站 `/docs/` 路径下，延续 `proofmesh-web` 的 Avocado 主题（支持浅色/暗色切换，零外部 CDN 依赖）。

## 本地预览与构建

需要 Node.js 22 或更高版本：

```sh
npm ci
npm run docs:dev        # 本地热更新预览（默认 http://localhost:5173/docs/）
npm run docs:build      # 构建静态产物至 docs/.vitepress/dist/
npm run docs:preview    # 预览构建产物（挂载于 /docs/）
```

## 挂载到主站 `/docs/`

将构建产物 `docs/.vitepress/dist/` 发布到 `{$PROOFMESH_PRODUCTION_ROOT:/opt/proofmesh/production}/docs`，并在主站 Caddyfile 的 Web SPA 回退之前引入 [deploy/docs.caddy](deploy/docs.caddy)：

```caddy
import /etc/proofmesh-proxy/docs.caddy
```

核心路由行为：
- 访问 `/docs` 自动 `308` 重定向到 `/docs/`；
- `/docs/assets/*` 带哈希指纹的资源启用长期缓存，更新期间自动兜底回退到 `docs-previous`；
- 启用干净路径（`cleanUrls: true`），自动匹配对应的静态 HTML 文件。

## 内容涵盖

包含新成员快速上手、角色与协作方式、本地一键体验、黑板任务与认领机制、研究台与接力协作、模型分档规则、验证节点与生产部署运维，以及 MCP 工具与 HTTP 接口参考。
