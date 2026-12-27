import { DateTime } from 'luxon'

import { getTransactionAmount } from '@/lib/balance'
import type { ITransaction } from '@/lib/models'

export const getCashFlow = (transactions: ITransaction[]) => {
  let income = 0
  let spent = 0
  for (const transaction of transactions) {
    const amount = getTransactionAmount(transaction.amount) ?? 0
    if (amount > 0) income += amount
    else spent -= amount
  }
  return { income, spent, net: income - spent }
}

// Expenses only, largest first.
export const getSpendingByCategory = (transactions: ITransaction[]) => {
  const totals = new Map<string, number>()
  for (const transaction of transactions) {
    const amount = getTransactionAmount(transaction.amount) ?? 0
    if (amount >= 0) continue
    totals.set(transaction.category, (totals.get(transaction.category) ?? 0) - amount)
  }
  return [...totals]
    .map(([category, amount]) => ({ category, amount }))
    .sort((a, b) => b.amount - a.amount)
}

// Newest first, leaving out anything scheduled for later.
export const getRecentTransactions = (
  transactions: ITransaction[],
  limit: number,
  now = DateTime.now()
) =>
  transactions
    .filter((transaction) => transaction.timestamp <= now.toSeconds())
    .sort((a, b) => b.timestamp - a.timestamp)
    .slice(0, limit)

// Soonest first.
export const getUpcomingTransactions = (
  transactions: ITransaction[],
  days: number,
  now = DateTime.now()
) => {
  const end = now.plus({ days }).endOf('day').toSeconds()
  return transactions
    .filter(({ timestamp }) => timestamp > now.toSeconds() && timestamp <= end)
    .sort((a, b) => a.timestamp - b.timestamp)
}
