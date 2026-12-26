import { useRtdb } from './rtdb'
import { DateTime } from 'luxon'

import type { IMeal } from '@/lib/models'

/** Plans a meal on the day containing `timestamp`. */
export const useAddMeal = () => {
  const { add } = useRtdb()
  return (meal: Omit<IMeal, 'id'>, timestamp: number) =>
    add(`data/mealprep/${DateTime.fromSeconds(timestamp).toISODate()}/meals`, meal)
}
