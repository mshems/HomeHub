import { nextTick, ref, readonly, type Ref } from 'vue'

// How far the content travels while fading, as a percentage of its width
const TRAVEL = 30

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
