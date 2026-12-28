import { computed } from 'vue'
import { useRoute } from 'vue-router'

/** The month in the URL, to be carried along by links so that it survives navigation. */
export const useMonthQuery = () => {
  // There is no route when a component is rendered on its own.
  const route = useRoute()
  return computed(() => {
    const { m, y } = route?.query ?? {}
    return typeof m === 'string' && typeof y === 'string' ? { m, y } : {}
  })
}
