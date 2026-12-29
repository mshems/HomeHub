import { useDbList, useRtdb } from './rtdb'
import { DateTime } from 'luxon'
import { computed, type Ref } from 'vue'

import type { IMeal } from '@/lib/models'
import { getPlannedDates, type PlannedDay } from '@/lib/recipes'

const MEAL_PLAN = 'data/mealprep'

/** Plans a meal on the day containing `timestamp`, resolving with its reference. */
export const useAddMeal = () => {
  const { add } = useRtdb()
  return (meal: Omit<IMeal, 'id'>, timestamp: number) =>
    add(`${MEAL_PLAN}/${DateTime.fromSeconds(timestamp).toISODate()}/meals`, meal)
}

/** When a recipe is next, or was last, in the meal plan. Only read while `enabled`. */
export const usePlannedDates = (recipeId: string, enabled: Ref<boolean>) => {
  const days = useDbList<PlannedDay>(() => (enabled.value ? MEAL_PLAN : undefined))
  return computed(() => getPlannedDates(days.value, recipeId, DateTime.now().toISODate()))
}
