import { ref as dbRef } from 'firebase/database'
import { toValue, type MaybeRefOrGetter, type Ref } from 'vue'
import { useDatabase, useDatabaseList, useDatabaseObject } from 'vuefire'

import type { IBudget } from '@/lib/models'

export const getBudgetsList = () => {
  const db = useDatabase()
  const budgets = useDatabaseList<IBudget>(dbRef(db, 'data/finance/budgets'))
  return budgets
}

const getBudget = (budgetId: string) => {
  const db = useDatabase()
  const budget = useDatabaseObject<IBudget>(dbRef(db, `data/finance/budgets/${budgetId}`))
  return budget
}

export const useSpendingBudget = () => {
  return getBudget('spending')
}
