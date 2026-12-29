import { DateTime } from 'luxon'

import { getTransactionAmount } from '@/lib/balance'
import { getSpendingHistory } from '@/lib/budgets'
import type { ICategory, ITransaction } from '@/lib/models'
import { isRecurringOccurrence } from '@/lib/recurrences'

/** One part of every bar. `totals` has an entry per month, oldest first. */
export interface ITrendLayer {
  id: string
  name: string
  totals: number[]
}

/** How many categories are drawn on their own; the others share a layer. */
const LARGEST = 5

// A fixed order from the bottom of the bars up, which keeps look-alike colors apart.
const stackOrder = [
  'home',
  'groceries',
  'restaurants',
  'travel',
  'utilities',
  'transportation',
  'health',
  'activities',
  'gifts',
  'pets',
  'subscriptions',
  'other'
]
const stackPosition = (id: string) => {
  const index = stackOrder.indexOf(id)
  return index < 0 ? stackOrder.length : index
}

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0)
const addUp = (lists: number[][], length: number) =>
  Array.from({ length }, (_, index) => sum(lists.map((list) => list[index])))

/** The average of the finished months: all but the last, which is still under way. */
export const getFinishedAverage = (totals: number[]) =>
  totals.length > 1 ? sum(totals.slice(0, -1)) / (totals.length - 1) : 0

/**
 * Spending in the `count` finished months before `now` and, last, in the current month so far.
 * Transfers are neither spending nor income.
 */
export const getSpendingTrend = (
  transactions: ITransaction[],
  categories: ICategory[],
  count: number,
  now = DateTime.now()
) => {
  const length = count + 1
  const months = Array.from({ length }, (_, index) =>
    now.startOf('month').minus({ months: count - index })
  )
  const history = getSpendingHistory(
    // Scheduled transactions are not spent until their day comes.
    transactions.filter(({ timestamp }) => timestamp <= now.toSeconds()),
    now,
    length
  )
  const totalsOf = (id: string) => history.get(id) ?? new Array<number>(length).fill(0)

  const spending = categories
    .filter(({ id }) => id !== 'income' && id !== 'transfer')
    .map(({ id, name, type }) => ({ id, name, type, totals: totalsOf(id) }))
    .filter(({ totals }) => sum(totals) > 0)
    .sort((a, b) => sum(b.totals) - sum(a.totals))
  const ofType = (type: ICategory['type']) =>
    addUp(
      spending.filter((category) => category.type === type).map(({ totals }) => totals),
      length
    )

  const types: ITrendLayer[] = [
    { id: 'need', name: 'Needs', totals: ofType('need') },
    { id: 'want', name: 'Wants', totals: ofType('want') },
    { id: 'save', name: 'Savings', totals: ofType('save') }
  ]
  return {
    months,
    totals: addUp(
      spending.map(({ totals }) => totals),
      length
    ),
    income: totalsOf('income'),
    largest: spending
      .slice(0, LARGEST)
      .sort((a, b) => stackPosition(a.id) - stackPosition(b.id)) as ITrendLayer[],
    smaller: spending.slice(LARGEST) as ITrendLayer[],
    types: types.filter(({ id, totals }) => id !== 'save' || sum(totals) > 0)
  }
}

export interface ISpendingPlace {
  name: string
  category: string
  total: number
  count: number
}

/**
 * The names with the most spending in the `count` finished months before `now`, largest first.
 * Recurring transactions are left out, as they would outweigh everything else.
 */
export const getTopPlaces = (
  transactions: ITransaction[],
  count: number,
  category?: string,
  now = DateTime.now(),
  limit = 8
): ISpendingPlace[] => {
  const end = now.startOf('month')
  const start = end.minus({ months: count })
  const places = new Map<string, ISpendingPlace & { latest: number }>()
  for (const transaction of transactions) {
    const { timestamp, category: own } = transaction
    if (timestamp < start.toSeconds() || timestamp >= end.toSeconds()) continue
    if (own === 'income' || own === 'transfer' || (category && own !== category)) continue
    if (isRecurringOccurrence(transaction)) continue

    const spent = -(getTransactionAmount(transaction.amount) ?? 0)
    const name = (transaction.name ?? '').trim().replace(/\s+/g, ' ') || 'No name'
    const key = name.toLowerCase()
    const place = places.get(key) ?? { name, category: own, total: 0, count: 0, latest: 0 }
    // Refunds offset what was spent, without being another purchase.
    place.total += spent
    if (spent > 0) place.count++
    if (timestamp >= place.latest) Object.assign(place, { name, category: own, latest: timestamp })
    places.set(key, place)
  }
  return [...places.values()]
    .filter(({ total }) => total > 0)
    .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name))
    .slice(0, limit)
    .map(({ name, category, total, count }) => ({ name, category, total, count }))
}
