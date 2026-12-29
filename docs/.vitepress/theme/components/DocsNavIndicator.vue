<script setup lang="ts">
import { onBeforeUnmount, onMounted } from 'vue'

interface IndicatorTarget {
  x: number
  y: number
  width: number
  height: number
}

const STIFFNESS = 240
const DAMPING = 16
const STOP_DISTANCE = 0.25
const STOP_VELOCITY = 0.25

let teardown: (() => void) | null = null

onBeforeUnmount(() => teardown?.())

/**
 * A renderless helper that ports proofmesh-web's spring-driven navigation
 * pill to VitePress' navbar. VitePress owns the nav DOM, so the indicator is
 * attached to `.VPNavBarMenu` directly and follows its `.active` link.
 */
onMounted(() => {
  const menu = document.querySelector<HTMLElement>('.VPNavBarMenu')
  if (!menu) return

  const indicator = document.createElement('span')
  indicator.className = 'pm-nav-indicator'
  indicator.setAttribute('aria-hidden', 'true')
  menu.appendChild(indicator)

  let current: IndicatorTarget | null = null
  let target: IndicatorTarget = { x: 0, y: 0, width: 0, height: 0 }
  let velocity = 0
  let frame: number | null = null
  let lastTime = 0

  const apply = (value: IndicatorTarget) => {
    indicator.style.setProperty('--indicator-left', `${value.x}px`)
    indicator.style.setProperty('--indicator-width', `${Math.max(0, value.width)}px`)
    indicator.style.setProperty('--indicator-top', `${value.y}px`)
    indicator.style.setProperty('--indicator-height', `${Math.max(0, value.height)}px`)
    indicator.style.setProperty('--indicator-opacity', value.width > 0 ? '1' : '0')
  }

  const settle = () => {
    if (frame !== null) {
      cancelAnimationFrame(frame)
      frame = null
    }
  }

  const runSpring = () => {
    if (frame !== null) return

    const step = (now: number) => {
      const from = current
      if (!from) {
        frame = null
        return
      }
      const dt = Math.min(0.032, Math.max(0.001, (now - lastTime) / 1000))
      lastTime = now

      const maxX = Math.max(0, menu.scrollWidth - from.width)
      const targetX = Math.min(target.x, maxX)
      const dx = targetX - from.x
      const acceleration = dx * STIFFNESS - velocity * DAMPING
      velocity += acceleration * dt
      from.x = Math.min(Math.max(0, from.x + velocity * dt), maxX)
      from.width = target.width
      from.y = target.y
      from.height = target.height

      if (Math.abs(dx) < STOP_DISTANCE && Math.abs(velocity) < STOP_VELOCITY) {
        from.x = targetX
        from.width = target.width
        from.y = target.y
        from.height = target.height
        velocity = 0
        apply(from)
        frame = null
        return
      }

      apply(from)
      frame = requestAnimationFrame(step)
    }

    lastTime = performance.now()
    frame = requestAnimationFrame(step)
  }

  const measure = () => {
    const active = menu.querySelector<HTMLElement>('.VPNavBarMenuLink.active')
    const menuRect = menu.getBoundingClientRect()
    const activeRect = active?.getBoundingClientRect()
    const width = activeRect && activeRect.width > 0 ? activeRect.width : 0

    if (!activeRect || width <= 0) {
      // The docs home has no active section tab. Hide the pill but keep the
      // last position so the next visited section slides in from there.
      const last = current
      apply(last ? { ...last, width: 0, height: 0 } : { x: 0, y: 0, width: 0, height: 0 })
      velocity = 0
      settle()
      return
    }

    const maxX = Math.max(0, menu.scrollWidth - width)
    target = {
      x: Math.min(
        Math.max(
          0,
          activeRect.left - menuRect.left + menu.scrollLeft - menu.clientLeft,
        ),
        maxX,
      ),
      y: activeRect.top - menuRect.top + menu.scrollTop - menu.clientTop,
      width,
      height: activeRect.height,
    }

    const reduceMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (!current || reduceMotion) {
      current = { ...target }
      velocity = 0
      apply(current)
      settle()
      return
    }

    current.width = target.width
    current.y = target.y
    current.height = target.height
    apply(current)
    runSpring()
  }

  const resizeObserver =
    typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => measure())
  const observeItems = () => {
    resizeObserver?.disconnect()
    if (!resizeObserver) return
    resizeObserver.observe(menu)
    for (const child of Array.from(menu.children)) {
      if (child !== indicator) resizeObserver.observe(child)
    }
  }

  const mutations = new MutationObserver(() => {
    observeItems()
    measure()
  })
  mutations.observe(menu, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['class', 'aria-current'],
  })

  const onResize = () => measure()
  window.addEventListener('resize', onResize)

  const fonts = document.fonts
  if (fonts) void fonts.ready.then(measure).catch(() => undefined)

  observeItems()
  measure()
  const initialFrame = requestAnimationFrame(measure)

  teardown = () => {
    settle()
    cancelAnimationFrame(initialFrame)
    mutations.disconnect()
    resizeObserver?.disconnect()
    window.removeEventListener('resize', onResize)
    indicator.remove()
  }
})
</script>

<template>
  <span class="pm-nav-indicator-anchor" aria-hidden="true" />
</template>
