import { useEventListener } from '@vueuse/core'
import { computed, ref } from 'vue'

/**
 * The part of the screen that the on-screen keyboard leaves free, as CSS variables. Phones draw the
 * keyboard over fixed elements without resizing them, so what has to stay above it uses these.
 */
export const useVisibleViewport = () => {
  const viewport = typeof window === 'undefined' ? undefined : window.visualViewport
  const area = ref<{ top: number; height: number }>()
  const update = () => {
    // Zoomed in, the visible part is smaller for another reason.
    area.value =
      viewport && viewport.scale <= 1.01
        ? { top: viewport.offsetTop, height: viewport.height }
        : undefined
  }
  update()
  if (viewport) useEventListener(viewport, ['resize', 'scroll'], update)
  return computed(() =>
    area.value
      ? { '--visible-top': `${area.value.top}px`, '--visible-height': `${area.value.height}px` }
      : {}
  )
}
