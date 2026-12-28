import { DateTime } from 'luxon'

import { getTransactionAmount } from '@/lib/balance'
import type { IBudget, ITransaction } from '@/lib/models'

/** Key of the overall budget; every other budget is keyed by its category ID. */
export const SPENDING_BUDGET_ID = 'spending'

/** Spending per category in each of the `months` ending with `lastMonth`, oldest first. */
export const getSpendingHistory = (
  transactions: ITransaction[],
  lastMonth: DateTime,
  months: number
) => {
  const first = lastMonth.startOf('month').minus({ months: months - 1 })
  const history = new Map<string, number[]>()
  for (const { category, amount, timestamp } of transactions) {
    const month = DateTime.fromSeconds(timestamp).startOf('month')
    const index = Math.round(month.diff(first, 'months').months)
    if (index < 0 || index >= months) continue
    const totals = history.get(category) ?? new Array<number>(months).fill(0)
    totals[index] -= getTransactionAmount(amount) ?? 0
    history.set(category, totals)
  }
  // A month of net refunds counts as nothing spent, as in the summary.
  for (const totals of history.values()) {
    totals.forEach((total, index) => (totals[index] = Math.max(0, total)))
  }
  return history
}

// Totals match the Overview: everything but income counts, and refunds offset spending.
export const getBudgetSummary = (transactions: ITransaction[], budgets: IBudget[]) => {
  const totals = new Map<string, number>()
  for (const { category, amount } of transactions) {
    if (category === 'income') continue
    totals.set(category, (totals.get(category) ?? 0) - (getTransactionAmount(amount) ?? 0))
  }

  const categories = budgets
    .filter(({ id }) => id !== SPENDING_BUDGET_ID)
    .map(({ id, name, amount }) => ({
      id,
      name,
      budget: getTransactionAmount(amount) ?? 0,
      spent: Math.max(0, totals.get(id) ?? 0)
    }))
  const budgeted = new Set(categories.map(({ id }) => id))

  let spent = 0
  let unbudgeted = 0
  for (const [category, total] of totals) {
    spent += total
    if (!budgeted.has(category)) unbudgeted += Math.max(0, total)
  }

  return { spent: Math.max(0, spent), unbudgeted, categories }
}
