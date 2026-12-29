import { useRtdb } from './rtdb'
import { ref as dbRef } from 'firebase/database'
import { DateTime } from 'luxon'
import { computed, type Ref } from 'vue'
import { useDatabase, useDatabaseList } from 'vuefire'

import type { IMeal } from '@/lib/models'
import { getPlannedDates, type PlannedDay } from '@/lib/recipes'

/** Plans a meal on the day containing `timestamp`, resolving with its reference. */
export const useAddMeal = () => {
  const { add } = useRtdb()
  return (meal: Omit<IMeal, 'id'>, timestamp: number) =>
    add(`data/mealprep/${DateTime.fromSeconds(timestamp).toISODate()}/meals`, meal)
}

/** When a recipe is next, or was last, in the meal plan. Only read while `enabled`. */
export const usePlannedDates = (recipeId: string, enabled: Ref<boolean>) => {
  const db = useDatabase()
  const days = useDatabaseList<PlannedDay>(
    computed(() => (enabled.value ? dbRef(db, 'data/mealprep') : null))
  )
  return computed(() => getPlannedDates(days.value, recipeId, DateTime.now().toISODate()))
}
