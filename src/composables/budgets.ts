import { ref as dbRef, update } from 'firebase/database'
import { computed } from 'vue'
import { useDatabase, useDatabaseList, useDatabaseObject } from 'vuefire'

import { getTransactionAmount } from '@/lib/balance'
import { getCategoryBudgets, SPENDING_BUDGET_ID } from '@/lib/budgets'
import type { IBudget } from '@/lib/models'
import { monthlyBudget } from '@/lib/monthlySpending'

export const getBudgetsList = () => {
  const db = useDatabase()
  const budgets = useDatabaseList<IBudget>(dbRef(db, 'data/finance/budgets'))
  return budgets
}

export const useSaveBudgets = () => {
  const db = useDatabase()
  return async (updates: Record<string, string | number | null>) => {
    if (Object.keys(updates).length) await update(dbRef(db, 'data/finance/budgets'), updates)
  }
}

const getBudget = (budgetId: string) => {
  const db = useDatabase()
  const budget = useDatabaseObject<IBudget>(dbRef(db, `data/finance/budgets/${budgetId}`))
  return budget
}

export const useSpendingBudget = () => {
  return getBudget(SPENDING_BUDGET_ID)
}

// The overall monthly budget, using the default until one is stored.
export const useMonthlyBudget = () => {
  const budget = useSpendingBudget()
  const amount = computed(() => getTransactionAmount(budget.value?.amount) || monthlyBudget)
  return { amount, pending: budget.pending }
}

/** Category budgets as shown, with the derived "other" one, and what they are taken from. */
export const useCategoryBudgets = () => {
  const records = getBudgetsList()
  const { amount: total, pending: totalPending } = useMonthlyBudget()
  const budgets = computed(() => getCategoryBudgets(records.value, total.value))
  const pending = computed(() => records.pending.value || totalPending.value)
  return { records, budgets, total, pending }
}
