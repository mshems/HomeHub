import { usePeriodSwipe } from './swipeNavigation'
import type { DateTime } from 'luxon'
import type { Ref } from 'vue'
import { useRouter } from 'vue-router'

/** Moves a page between months, kept in its `m` and `y` query, by calling `show` or by swiping. */
export const useMonthPaging = (date: Ref<DateTime>) => {
  const router = useRouter()
  const show = ({ month, year }: DateTime) => router.replace({ query: { m: month, y: year } })
  return { show, ...usePeriodSwipe((step) => show(date.value.plus({ months: step }))) }
}
