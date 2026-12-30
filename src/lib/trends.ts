import { DateTime } from 'luxon'

import { getTransactionAmount } from '@/lib/balance'
import { getSpendingHistory, isSpendingCategory } from '@/lib/budgets'
import type { ICategory, ITransaction } from '@/lib/models'

/** One part of every bar. `totals` has an entry per month, oldest first. */
export interface ITrendLayer {
  id: string
  name: string
  totals: number[]
}

/** How many categories are listed on their own; the others are behind a button. */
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
/** Puts categories in the order they are stacked in. */
export const sortForStack = (categories: ITrendLayer[]) =>
  [...categories].sort((a, b) => stackPosition(a.id) - stackPosition(b.id))

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0)
const addUp = (lists: number[][], length: number) =>
  Array.from({ length }, (_, index) => sum(lists.map((list) => list[index])))

/** The average of the finished months: all but the last, which is still under way. */
export const getFinishedAverage = (totals: number[]) =>
  totals.length > 1 ? sum(totals.slice(0, -1)) / (totals.length - 1) : 0

/**
 * Splits categories, given largest first overall, into the few to list on their own and the rest.
 * With a `month`, an index into the totals, the largest are those of that month.
 */
export const splitLargest = (categories: ITrendLayer[], month?: number) => {
  // The sort is stable, so categories with equal amounts keep their overall order.
  const ranked =
    month === undefined
      ? categories
      : [...categories].sort((a, b) => b.totals[month] - a.totals[month])
  return {
    largest: sortForStack(ranked.slice(0, LARGEST)),
    smaller: ranked.slice(LARGEST)
  }
}

/**
 * Spending in the `count` finished months before `now` and, last, in the current month so far.
 * Transfers are neither spending nor income.
 */
export const getSpendingTrend = (
  transactions: ITransaction[],
  categories: ICategory[],
  count: number,
  now: DateTime = DateTime.now()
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
    .filter(({ id }) => isSpendingCategory(id))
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
    /** Largest first. */
    categories: spending as ITrendLayer[],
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
    if (!isSpendingCategory(own) || (category && own !== category)) continue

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
