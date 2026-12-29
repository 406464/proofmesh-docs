<script setup lang="ts">
import { withBase } from 'vitepress'

interface DocItem {
  title: string
  href: string
  summary: string
}

interface DocSection {
  heading: string
  items: DocItem[]
}

const quickEntries = [
  { label: '接入客户端与 PAT', href: '/guide/onboarding' },
  { label: '黑板任务与租约机制', href: '/workflow/tasks-and-dispatch' },
  { label: '15 个 MCP 工具速查', href: '/reference/mcp-tools' }
]

const sections: DocSection[] = [
  {
    heading: '上手指南',
    items: [
      {
        title: '成员接入与凭据',
        href: '/guide/onboarding',
        summary: 'GitHub 登录、3 级角色、pmt_ PAT 签发、v4 安装器与 401/429 排查。'
      },
      {
        title: '角色分工与演进',
        href: '/guide/roles',
        summary: 'Prover / Planner / Admin 权限边界，以及 Researcher 复用 Prover 凭据后的迁移路径。'
      },
      {
        title: '本地 PG16 快速跑通',
        href: '/guide/local-quickstart',
        summary: '使用 pm-tools local-up 在临时 PostgreSQL 16 schema 上跑通项目与交付闭环。'
      }
    ]
  },
  {
    heading: '协作与工作流',
    items: [
      {
        title: '黑板任务、租约与调度',
        href: '/workflow/tasks-and-dispatch',
        summary: 'Lean 黑板建题、300s 释放冷却、VERIFYING 锁与提前归还、两段式抢占与重规划。'
      },
      {
        title: 'v4 项目与研究台接力',
        href: '/workflow/projects-and-benches',
        summary: '建项目、绑定研究台清单、挂 work、异人复核与 research-1227 跨台接力。'
      },
      {
        title: '模型分档与派单门禁',
        href: '/workflow/model-tiers',
        summary: 'S/A/B/C/U 三榜规则、骨架孔准入、ChatGPT Dot / MiniMax 路由与热重载覆盖。'
      }
    ]
  },
  {
    heading: '验证与运维',
    items: [
      {
        title: '验证架构与专用档位',
        href: '/ops/verifier',
        summary: '社区 Draft Verifier、统一 pm-verifier-server、五档受信队列与对拍回滚。'
      },
      {
        title: '生产部署与回滚边界',
        href: '/ops/deployment',
        summary: '单主源 Origin、Caddy /docs/ 与 /v1/* 挂载边界、蓝绿切换与故障回滚。'
      }
    ]
  },
  {
    heading: '接口参考',
    items: [
      {
        title: 'MCP 规范正交工具（15）',
        href: '/reference/mcp-tools',
        summary: 'Prover 13 个与 Planner/Admin 15 个规范工具参数、RBAC 与旧别名迁移表。'
      },
      {
        title: 'HTTP 接口与证明树分页',
        href: '/reference/http-api',
        summary: '核心 REST 路由、单题证明树分页（/tree、/nodes、/path）与状态码语义。'
      }
    ]
  }
]
</script>

<template>
  <div class="pm-home">
    <header class="pm-home-header">
      <div class="pm-home-top">
        <div>
          <h1 class="pm-home-title">ProofMesh 文档</h1>
          <p class="pm-home-lead">v4 成员接入、Lean 4 黑板调度、项目研究台、独立验证节点与接口参考。</p>
        </div>
        <div class="pm-home-actions">
          <a
            v-for="(entry, idx) in quickEntries"
            :key="entry.href"
            :href="withBase(entry.href)"
            :class="idx === 0 ? 'pm-btn pm-btn-primary' : 'pm-btn'"
          >
            {{ entry.label }}
          </a>
        </div>
      </div>
    </header>

    <section class="pm-home-grid" aria-label="文档目录">
      <div v-for="section in sections" :key="section.heading" class="pm-home-group">
        <h2 class="pm-home-group-title">{{ section.heading }}</h2>
        <ul class="pm-home-list">
          <li v-for="item in section.items" :key="item.href" class="pm-home-item">
            <a :href="withBase(item.href)" class="pm-home-link">
              <span class="pm-home-item-head">
                <span class="pm-home-item-title">{{ item.title }}</span>
                <span class="pm-home-item-arrow" aria-hidden="true">→</span>
              </span>
              <span class="pm-home-item-summary">{{ item.summary }}</span>
            </a>
          </li>
        </ul>
      </div>
    </section>

    <footer class="pm-home-meta">
      <span>基线 <code>origin/dev @ 42adf5ee</code></span>
      <span class="pm-home-meta-sep" aria-hidden="true">·</span>
      <span>主站：<a href="/">首页</a> / <a href="/workbench">工作台</a> / <a href="/projects">研究台</a></span>
    </footer>
  </div>
</template>
