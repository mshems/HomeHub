import { DateTime } from 'luxon'

import { getTransactionAmount } from '@/lib/balance'
import type { IBudget, ITransaction } from '@/lib/models'

/** Key of the overall budget; every other budget is keyed by its category ID. */
export const SPENDING_BUDGET_ID = 'spending'
/** The category whose budget is whatever the others leave of the overall one. */
export const OTHER_BUDGET_ID = 'other'
/** Money moved between accounts, which is neither spending nor income. */
export const TRANSFER_CATEGORY_ID = 'transfer'

/** Whether transactions in a category count as spending, where refunds offset it. */
export const isSpendingCategory = (id: string) => id !== 'income' && id !== TRANSFER_CATEGORY_ID

/** The sum of the category budgets that are set, leaving out the one in `except`. */
export const getAllocatedBudget = (budgets: IBudget[], except?: string) =>
  budgets
    .filter(({ id }) => ![SPENDING_BUDGET_ID, OTHER_BUDGET_ID, except].includes(id))
    .reduce((sum, { amount }) => sum + (getTransactionAmount(amount) ?? 0), 0)

/** The category budgets, with "other" set to what is left of `total`. */
export const getCategoryBudgets = (budgets: IBudget[], total: number): IBudget[] => [
  ...budgets.filter(({ id }) => id !== SPENDING_BUDGET_ID && id !== OTHER_BUDGET_ID),
  {
    id: OTHER_BUDGET_ID,
    name: 'Other',
    // In cents, so that rounding errors do not show up as money left over.
    amount: Math.max(0, Math.round((total - getAllocatedBudget(budgets)) * 100) / 100)
  }
]

export interface ICategoryBudget {
  id: string
  label: string
  budget?: number
}

/**
 * The database writes, relative to the budgets, that turn `before` into `after`.
 * A budget of nothing is removed.
 */
export const getBudgetUpdates = (before: ICategoryBudget[], after: ICategoryBudget[]) => {
  const previous = new Map(before.map(({ id, budget }) => [id, budget ?? 0]))
  const updates: Record<string, string | number | null> = {}
  for (const { id, label, budget = 0 } of after) {
    if (budget === (previous.get(id) ?? 0)) continue
    if (budget > 0) {
      updates[`${id}/name`] = label
      updates[`${id}/amount`] = budget
    } else {
      updates[id] = null
    }
  }
  return updates
}

/** What a transaction adds to its category's total: money in for income, money out otherwise. */
const getCategoryAmount = ({ category, amount }: ITransaction) => {
  const value = getTransactionAmount(amount) ?? 0
  return category === 'income' ? value : -value
}

/** Spending per category in each of the `months` ending with `lastMonth`, oldest first. */
export const getSpendingHistory = (
  transactions: ITransaction[],
  lastMonth: DateTime,
  months: number
) => {
  const first = lastMonth.startOf('month').minus({ months: months - 1 })
  const history = new Map<string, number[]>()
  for (const transaction of transactions) {
    const { category, timestamp } = transaction
    const month = DateTime.fromSeconds(timestamp).startOf('month')
    const index = Math.round(month.diff(first, 'months').months)
    if (index < 0 || index >= months) continue
    const totals = history.get(category) ?? new Array<number>(months).fill(0)
    totals[index] += getCategoryAmount(transaction)
    history.set(category, totals)
  }
  // A month of net refunds counts as nothing spent, as in the summary.
  for (const totals of history.values()) {
    totals.forEach((total, index) => (totals[index] = Math.max(0, total)))
  }
  return history
}

/** Everything the category page shows about `category` as of `month`. */
export const getCategoryStats = (
  transactions: ITransaction[],
  category: string,
  month: DateTime,
  months: number,
  now = DateTime.now()
) => {
  const own = transactions.filter((transaction) => transaction.category === category)
  const trend =
    getSpendingHistory(own, month, months).get(category) ?? new Array<number>(months).fill(0)

  const first = month.startOf('month').minus({ months: months - 1 })
  const end = month.endOf('month')
  const expenses = own
    .filter(({ timestamp }) => timestamp >= first.toSeconds() && timestamp <= end.toSeconds())
    .map(getCategoryAmount)
    .filter((amount) => amount > 0)

  // Scheduled transactions are not recent until their day comes.
  const latest = Math.min(end.toSeconds(), now.toSeconds())
  const past = own
    .filter(({ timestamp }) => timestamp <= latest)
    .sort((a, b) => b.timestamp - a.timestamp)
  const monthStart = month.startOf('month').toSeconds()

  return {
    trend,
    spent: trend[trend.length - 1],
    average: trend.reduce((sum, total) => sum + total, 0) / months,
    perTransaction: expenses.length
      ? expenses.reduce((sum, expense) => sum + expense, 0) / expenses.length
      : 0,
    count: own.filter(({ timestamp }) => DateTime.fromSeconds(timestamp).hasSame(month, 'month'))
      .length,
    /** Those in `month`, newest first. */
    recent: past.filter(({ timestamp }) => timestamp >= monthStart),
    /** Those before `month`, newest first. */
    earlier: past.filter(({ timestamp }) => timestamp < monthStart)
  }
}

// Totals match the Overview: every spending category counts, and refunds offset spending.
export const getBudgetSummary = (transactions: ITransaction[], budgets: IBudget[]) => {
  const totals = new Map<string, number>()
  for (const { category, amount } of transactions) {
    if (!isSpendingCategory(category)) continue
    totals.set(category, (totals.get(category) ?? 0) - (getTransactionAmount(amount) ?? 0))
  }

  const categories = budgets
    .filter(({ id }) => id !== SPENDING_BUDGET_ID && isSpendingCategory(id))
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
