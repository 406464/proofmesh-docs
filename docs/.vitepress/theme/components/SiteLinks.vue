<script setup lang="ts">
defineProps<{
  mobile?: boolean
}>()

const links = [
  { label: '主站', href: '/' },
  { label: '工作台', href: '/workbench' },
  { label: '研究项目', href: '/projects' }
]
</script>

<template>
  <nav
    :class="mobile ? 'pm-site-links pm-site-links-mobile' : 'pm-site-links'"
    aria-label="ProofMesh 主站入口"
  >
    <a
      v-for="item in links"
      :key="item.href"
      :href="item.href"
      class="pm-site-link"
    >
      {{ item.label }}
    </a>
  </nav>
</template>
