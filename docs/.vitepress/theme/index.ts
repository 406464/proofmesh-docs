import { h } from 'vue'
import DefaultTheme from 'vitepress/theme'
import type { Theme } from 'vitepress'
import SiteLinks from './components/SiteLinks.vue'
import DocsHome from './components/DocsHome.vue'
import DocsNavIndicator from './components/DocsNavIndicator.vue'
import './custom.css'

export default {
  extends: DefaultTheme,
  Layout() {
    return h(DefaultTheme.Layout, null, {
      'nav-bar-content-before': () => h(DocsNavIndicator),
      'nav-bar-content-after': () => h(SiteLinks),
      'nav-screen-content-after': () => h(SiteLinks, { mobile: true })
    })
  },
  enhanceApp({ app }) {
    app.component('DocsHome', DocsHome)
  }
} satisfies Theme
