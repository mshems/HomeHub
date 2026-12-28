import { DateTime } from 'luxon'

import { getTransactionAmount } from '@/lib/balance'
import type { IRecurringTransaction, ITransaction } from '@/lib/models'
import { expandRecurringTransactions, isRecurringOccurrence } from '@/lib/recurrences'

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

// Everything but the income category counts as spending, so refunds offset it.
export const getPeriodTotals = (transactions: ITransaction[], start: DateTime, end: DateTime) => {
  let income = 0
  let spent = 0
  for (const { timestamp, category, amount } of transactions) {
    if (timestamp < start.toSeconds() || timestamp > end.toSeconds()) continue
    const value = getTransactionAmount(amount) ?? 0
    if (category === 'income') income += value
    else spent += value
  }
  return { income, spent, net: income + spent }
}

/**
 * Running spending for each day of the month (index 0 is before the 1st), alongside what would
 * be expected by then: recurring bills on their due dates and the rest of the budget spread evenly.
 */
export const getSpendingPace = (
  transactions: ITransaction[],
  budget: number,
  today = DateTime.now()
) => {
  const days = today.daysInMonth!
  const spent = new Array<number>(days + 1).fill(0)
  const bills = new Array<number>(days + 1).fill(0)
  for (const transaction of transactions) {
    const date = DateTime.fromSeconds(transaction.timestamp)
    if (transaction.category === 'income' || !date.hasSame(today, 'month')) continue
    const value = -(getTransactionAmount(transaction.amount) ?? 0)
    spent[date.day] += value
    if (isRecurringOccurrence(transaction)) bills[date.day] += value
  }
  for (let day = 1; day <= days; day++) {
    spent[day] += spent[day - 1]
    bills[day] += bills[day - 1]
  }
  const flexible = Math.max(0, budget - bills[days])
  const expected = bills.map((amount, day) => amount + (flexible * day) / days)
  return { spent, expected }
}

/** Recurring cash flow per month over the next year, so weekly and yearly ones count fairly. */
export const getMonthlyCommitment = (
  recurrences: IRecurringTransaction[],
  now = DateTime.now()
) => {
  const { income, spent, net } = getCashFlow(
    expandRecurringTransactions(recurrences, now, now.plus({ years: 1 }).minus({ seconds: 1 }))
  )
  return { income: income / 12, spent: spent / 12, net: net / 12 }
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
