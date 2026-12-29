import { defineConfig } from 'vitepress'

export default defineConfig({
  base: '/docs/',
  lang: 'zh-CN',
  title: 'ProofMesh',
  titleTemplate: ':title · ProofMesh 文档',
  description: 'ProofMesh v4 形式化数学协作平台使用与运维文档',
  cleanUrls: true,
  lastUpdated: false,
  head: [
    ['meta', { name: 'theme-color', content: '#f6f3ea', media: '(prefers-color-scheme: light)' }],
    ['meta', { name: 'theme-color', content: '#0b0e0a', media: '(prefers-color-scheme: dark)' }]
  ],
  markdown: {
    lineNumbers: false
  },
  themeConfig: {
    siteTitle: 'ProofMesh 文档',
    nav: [
      { text: '上手', link: '/guide/onboarding', activeMatch: '^/guide/' },
      { text: '工作流', link: '/workflow/tasks-and-dispatch', activeMatch: '^/workflow/' },
      { text: '运维', link: '/ops/verifier', activeMatch: '^/ops/' },
      { text: '参考', link: '/reference/mcp-tools', activeMatch: '^/reference/' }
    ],
    sidebar: [
      {
        text: '上手指南',
        items: [
          { text: '成员接入与凭据', link: '/guide/onboarding' },
          { text: '角色分工与演进', link: '/guide/roles' },
          { text: '本地 PG16 快速跑通', link: '/guide/local-quickstart' }
        ]
      },
      {
        text: '协作与工作流',
        items: [
          { text: '黑板任务、租约与调度', link: '/workflow/tasks-and-dispatch' },
          { text: 'v4 项目与研究台接力', link: '/workflow/projects-and-benches' },
          { text: '模型分档与派单门禁', link: '/workflow/model-tiers' }
        ]
      },
      {
        text: '验证与运维',
        items: [
          { text: '验证架构与专用档位', link: '/ops/verifier' },
          { text: '生产部署与回滚边界', link: '/ops/deployment' }
        ]
      },
      {
        text: '接口参考',
        items: [
          { text: 'MCP 规范正交工具（15）', link: '/reference/mcp-tools' },
          { text: 'HTTP 接口与证明树分页', link: '/reference/http-api' }
        ]
      }
    ],
    outline: {
      level: [2, 3],
      label: '本页目录'
    },
    docFooter: {
      prev: '上一篇',
      next: '下一篇'
    },
    darkModeSwitchLabel: '主题',
    lightModeSwitchTitle: '切换到浅色模式',
    darkModeSwitchTitle: '切换到暗色模式',
    sidebarMenuLabel: '目录',
    returnToTopLabel: '回到顶部',
    search: {
      provider: 'local',
      options: {
        translations: {
          button: {
            buttonText: '搜索文档',
            buttonAriaLabel: '搜索文档'
          },
          modal: {
            displayDetails: '显示匹配详情',
            resetButtonTitle: '清空查询',
            backButtonTitle: '关闭搜索',
            noResultsText: '未找到相关内容',
            footer: {
              selectText: '选择',
              selectKeyAriaLabel: '回车',
              navigateText: '切换',
              navigateUpKeyAriaLabel: '向上箭头',
              navigateDownKeyAriaLabel: '向下箭头',
              closeText: '关闭',
              closeKeyAriaLabel: 'Esc'
            }
          }
        }
      }
    }
  }
})
