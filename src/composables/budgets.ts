import { ref as dbRef } from 'firebase/database'
import { computed } from 'vue'
import { useDatabase, useDatabaseList, useDatabaseObject } from 'vuefire'

import { getTransactionAmount } from '@/lib/balance'
import { SPENDING_BUDGET_ID } from '@/lib/budgets'
import type { IBudget } from '@/lib/models'
import { monthlyBudget } from '@/lib/monthlySpending'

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
  return getBudget(SPENDING_BUDGET_ID)
}

// The overall monthly budget, using the default until one is stored.
export const useMonthlyBudget = () => {
  const budget = useSpendingBudget()
  const amount = computed(() => getTransactionAmount(budget.value?.amount) || monthlyBudget)
  return { amount, pending: budget.pending }
}
