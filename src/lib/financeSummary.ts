import { DateTime } from 'luxon'

import { getTransactionAmount } from '@/lib/balance'
import { isSpendingCategory } from '@/lib/budgets'
import type { IRecurringTransaction, ITransaction } from '@/lib/models'
import {
  expandRecurringTransactions,
  getOccurrenceReferences,
  isRecurringOccurrence
} from '@/lib/recurrences'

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

// Goes by category rather than sign, so refunds offset spending. Transfers count as neither.
export const getPeriodTotals = (transactions: ITransaction[], start: DateTime, end: DateTime) => {
  let income = 0
  let spent = 0
  for (const { timestamp, category, amount } of transactions) {
    if (timestamp < start.toSeconds() || timestamp > end.toSeconds()) continue
    const value = getTransactionAmount(amount) ?? 0
    if (category === 'income') income += value
    else if (isSpendingCategory(category)) spent += value
  }
  return { income, spent, net: income + spent }
}

/**
 * Running spending for each day of the month (index 0 is before the 1st), alongside what would
 * be expected by then: recurring bills on their due dates and the rest of the budget spread evenly.
 * `byDay` has the transactions that make up each day's spending.
 */
export const getSpendingPace = (
  transactions: ITransaction[],
  budget: number,
  today: DateTime = DateTime.now()
) => {
  const days = today.daysInMonth!
  const spent = new Array<number>(days + 1).fill(0)
  const bills = new Array<number>(days + 1).fill(0)
  const byDay = Array.from({ length: days + 1 }, (): ITransaction[] => [])
  for (const transaction of transactions) {
    const date = DateTime.fromSeconds(transaction.timestamp)
    if (!isSpendingCategory(transaction.category) || !date.hasSame(today, 'month')) continue
    const value = -(getTransactionAmount(transaction.amount) ?? 0)
    spent[date.day] += value
    byDay[date.day].push(transaction)
    if (isRecurringOccurrence(transaction)) bills[date.day] += value
  }
  for (let day = 1; day <= days; day++) {
    spent[day] += spent[day - 1]
    bills[day] += bills[day - 1]
  }
  const flexible = Math.max(0, budget - bills[days])
  const expected = bills.map((amount, day) => amount + (flexible * day) / days)
  return { spent, expected, byDay }
}

/** Round amounts for the axis of a chart from 0 to `maximum`, at most five of them. */
export const getAxisTicks = (maximum: number) => {
  if (!(maximum > 0)) return [0]
  const magnitude = 10 ** Math.floor(Math.log10(maximum / 5))
  const step = [1, 2, 5, 10].map((size) => size * magnitude).find((size) => maximum / size < 5)!
  return Array.from({ length: Math.floor(maximum / step) + 1 }, (_, index) => index * step)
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

/**
 * What a recurrence comes to over the next year, or undefined when that says nothing new: it
 * already repeats yearly, or it stops at some point.
 */
export const getYearlyAmount = (recurrence: IRecurringTransaction, now = DateTime.now()) => {
  if (recurrence.endDate != null || /(?:FREQ=YEARLY|UNTIL=|COUNT=)/i.test(recurrence.rrule)) {
    return undefined
  }
  const start = now.startOf('day')
  // Confirmed and deleted occurrences are excluded from the recurrence, but not from its price.
  const occurrences = expandRecurringTransactions(
    [{ ...recurrence, id: recurrence.id, excludedOccurrences: undefined }],
    start,
    start.plus({ years: 1 }).minus({ seconds: 1 })
  )
  const amount = getTransactionAmount(recurrence.amount)
  return amount === undefined || !occurrences.length ? undefined : amount * occurrences.length
}

/** A recurrence's occurrences through today, confirmed or not, newest first. */
export const getRecurrencePayments = (
  recurrence: IRecurringTransaction,
  transactions: ITransaction[],
  now = DateTime.now()
): ITransaction[] => {
  const end = now.endOf('day')
  // VueFire's `id` is non-enumerable, so spreading alone would drop it.
  const confirmed = transactions
    .filter(
      (transaction) =>
        transaction.timestamp <= end.toSeconds() &&
        getOccurrenceReferences(transaction).some(
          ({ recurrenceId }) => recurrenceId === recurrence.id
        )
    )
    .map((transaction) => ({ ...transaction, id: transaction.id, confirmed: true }))
  return [
    ...confirmed,
    ...expandRecurringTransactions([recurrence], DateTime.fromSeconds(0), end)
  ].sort((a, b) => b.timestamp - a.timestamp)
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
