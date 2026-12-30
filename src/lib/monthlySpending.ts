import { DateTime } from 'luxon'

import { getTransactionAmount } from '@/lib/balance'
import type { ITransaction } from '@/lib/models'

/** The overall budget until one is stored. */
export const monthlyBudget = 8540

/** Spending over the `margin` share of the budget is shown as a warning. */
export const getBudgetVariant = (
  spent: number,
  budget: number = monthlyBudget,
  margin: number = 0.75
) => {
  if (spent > budget) return 'debit'
  if (spent > budget * margin) return 'warning'
  return 'credit'
}

// Index of the stacked segment covering `value`; values past the end belong to the last segment.
export const findSegment = (amounts: number[], value: number) => {
  let end = 0
  let last = -1
  for (const [index, amount] of amounts.entries()) {
    if (amount <= 0) continue
    end += amount
    last = index
    if (value <= end) break
  }
  return last
}

export const getMonthlySpendingQuarters = (
  transactions: ITransaction[],
  month: DateTime = transactions.length
    ? DateTime.fromSeconds(transactions[0].timestamp)
    : DateTime.local()
) => {
  const days = month.daysInMonth ?? 31
  const ranges = [
    { start: 1, end: 7 },
    { start: 8, end: 14 },
    { start: 15, end: 21 },
    { start: 22, end: days }
  ]

  return ranges.map(({ start, end }) => ({
    label: `Days ${start}–${end}`,
    amount: transactions.reduce((total, transaction) => {
      const date = DateTime.fromSeconds(transaction.timestamp)
      if (
        date.month !== month.month ||
        date.year !== month.year ||
        date.day < start ||
        date.day > end
      ) {
        return total
      }
      const amount = getTransactionAmount(transaction.amount)
      return total + (amount !== undefined && amount < 0 ? -amount : 0)
    }, 0)
  }))
}
