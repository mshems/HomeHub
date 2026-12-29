import { useDbList, useDbObject } from './rtdb'
import { ref as dbRef, update } from 'firebase/database'
import { computed } from 'vue'
import { useDatabase } from 'vuefire'

import { getTransactionAmount } from '@/lib/balance'
import { getCategoryBudgets, SPENDING_BUDGET_ID } from '@/lib/budgets'
import type { IBudget } from '@/lib/models'
import { monthlyBudget } from '@/lib/monthlySpending'

const BUDGETS = 'data/finance/budgets'

export const useSaveBudgets = () => {
  const db = useDatabase()
  return async (updates: Record<string, string | number | null>) => {
    if (Object.keys(updates).length) await update(dbRef(db, BUDGETS), updates)
  }
}

/** The overall monthly budget, using the default until one is stored. */
export const useMonthlyBudget = () => {
  const budget = useDbObject<IBudget>(`${BUDGETS}/${SPENDING_BUDGET_ID}`)
  const amount = computed(() => getTransactionAmount(budget.value?.amount) || monthlyBudget)
  return { amount, pending: budget.pending }
}

/** Category budgets as shown, with the derived "other" one, and what they are taken from. */
export const useCategoryBudgets = () => {
  const records = useDbList<IBudget>(BUDGETS)
  const { amount: total, pending: totalPending } = useMonthlyBudget()
  const budgets = computed(() => getCategoryBudgets(records.value, total.value))
  const pending = computed(() => records.pending.value || totalPending.value)
  return { records, budgets, total, pending }
}
