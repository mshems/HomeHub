import { useSwipe } from '@vueuse/core'
import { nextTick, ref, readonly, type ComponentPublicInstance, type Ref } from 'vue'

// How far the content travels while fading, as a percentage of its width
const TRAVEL = 30

// Swipes starting this close to a side of the screen, in pixels, belong to the browser's back and
// forward gestures
const EDGE = 30

export function useSwipeNavigation(contentEl: Ref<HTMLElement | undefined>) {
  const isAnimating = ref(false)

  const animateAndNavigate = async (direction: 'left' | 'right', navigateFn: () => unknown) => {
    const el = contentEl.value
    if (isAnimating.value || !el) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      await navigateFn()
      return
    }
    isAnimating.value = true

    const offset = direction === 'left' ? -TRAVEL : TRAVEL
    // Holds the old content out of sight until the new content is ready
    const exit = el.animate(
      { transform: ['translateX(0)', `translateX(${offset}%)`], opacity: [1, 0] },
      { duration: 120, easing: 'ease-in', fill: 'forwards' }
    )

    try {
      await exit.finished
      await navigateFn()
      await nextTick()

      const enter = el.animate(
        { transform: [`translateX(${-offset}%)`, 'translateX(0)'], opacity: [0, 1] },
        { duration: 200, easing: 'ease-out' }
      )
      exit.cancel()
      await enter.finished
    } finally {
      exit.cancel()
      isAnimating.value = false
    }
  }

  return {
    isAnimating: readonly(isAnimating),
    animateAndNavigate
  }
}

/**
 * Swiping across a page steps back or forward a period. Returns the refs for the page, which takes
 * the swipes, and for the part of it that moves.
 */
export function usePeriodSwipe(step: (amount: -1 | 1) => unknown) {
  const containerEl = ref<ComponentPublicInstance>()
  const contentEl = ref<HTMLElement>()
  const { animateAndNavigate } = useSwipeNavigation(contentEl)
  const { coordsStart } = useSwipe(() => containerEl.value?.$el, {
    onSwipeEnd(event, direction) {
      // The browser cancels the touch when it takes it over for a gesture of its own
      if (event.type === 'touchcancel') return
      if (coordsStart.x < EDGE || coordsStart.x > window.innerWidth - EDGE) return
      if (direction === 'right') animateAndNavigate('right', () => step(-1))
      else if (direction === 'left') animateAndNavigate('left', () => step(1))
    }
  })
  return { containerEl, contentEl }
}
