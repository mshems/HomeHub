import { getCategoriesList } from './categories'
import { ref as dbRef, update } from 'firebase/database'
import { DateTime } from 'luxon'
import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { useDatabase, useDatabaseList, useDatabaseObject } from 'vuefire'

import { getTransactionAmount } from '@/lib/balance'
import { getBudgetSummary, getCategoryBudgets, SPENDING_BUDGET_ID } from '@/lib/budgets'
import type { IBudget, ITransaction } from '@/lib/models'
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

/** The overall budget and, for each budgeted category, what was spent in the given month. */
export const useMonthBudgetSummary = (
  transactions: MaybeRefOrGetter<ITransaction[]>,
  month: MaybeRefOrGetter<DateTime>
) => {
  const { budgets, total, pending } = useCategoryBudgets()
  const names = getCategoriesList()
  const categories = computed(() => {
    const monthTx = toValue(transactions).filter(({ timestamp }) =>
      DateTime.fromSeconds(timestamp).hasSame(toValue(month), 'month')
    )
    return getBudgetSummary(monthTx, budgets.value).categories.map((item) => ({
      ...item,
      label: names.value.find(({ id }) => id === item.id)?.name ?? item.name ?? item.id
    }))
  })
  return { categories, total, pending }
}
