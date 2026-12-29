import { DateTime } from 'luxon'
import { computed } from 'vue'

/** The month a page shows, from its `m` and `y` props. */
export const useDateProps = (props: { m: number; y: number }) => {
  const month = computed(() => props.m)
  const year = computed(() => props.y)
  const date = computed(() => DateTime.fromObject({ month: month.value, year: year.value }))
  return { month, year, date }
}
