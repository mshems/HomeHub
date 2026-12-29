import { useDbList, useRtdb } from './rtdb'
import { ref as dbRef, update } from 'firebase/database'
import { DateTime } from 'luxon'
import { computed, type Ref } from 'vue'
import { useDatabase } from 'vuefire'

import type { IMeal } from '@/lib/models'
import { getPlannedDates, type PlannedDay } from '@/lib/recipes'

const MEAL_PLAN = 'data/mealprep'

const mealsPath = (day: string | null) => `${MEAL_PLAN}/${day}/meals`

/** Plans a meal on the day containing `timestamp`, resolving with its reference. */
export const useAddMeal = () => {
  const { add } = useRtdb()
  return (meal: Omit<IMeal, 'id'>, timestamp: number) =>
    add(mealsPath(DateTime.fromSeconds(timestamp).toISODate()), meal)
}

/**
 * Changes a meal planned on `day`, an ISO date, moving it to the day containing `timestamp`. Both
 * days are written at once, so a failure leaves the meal as it was.
 */
export const useUpdateMeal = () => {
  const db = useDatabase()
  return (day: string, id: string, meal: Omit<IMeal, 'id'>, timestamp: number) =>
    update(dbRef(db), {
      [`${mealsPath(day)}/${id}`]: null,
      // The same path when the day is unchanged, which replaces the removal above.
      [`${mealsPath(DateTime.fromSeconds(timestamp).toISODate())}/${id}`]: meal
    })
}

/**
 * When a recipe is next, or was last, in the meal plan, looking back a year at most. Only read
 * while `enabled`.
 */
export const usePlannedDates = (recipeId: string, enabled: Ref<boolean>) => {
  // Days are stored by ISO date, so their keys are in date order.
  const from = DateTime.now().minus({ years: 1 }).toISODate()
  const days = useDbList<PlannedDay>(() => (enabled.value ? MEAL_PLAN : undefined), { from })
  return computed(() => getPlannedDates(days.value, recipeId, DateTime.now().toISODate()))
}
