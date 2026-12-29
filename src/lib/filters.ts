import { useArrayFilter } from '@vueuse/core'
import { DateTime } from 'luxon'
import { type Ref, type MaybeRef, isRef, unref } from 'vue'

import { getTransactionAmount } from '@/lib/balance'
import type { ICategory, ITransaction } from '@/lib/models'
import {
  isRecurringOccurrence,
  isUnconfirmedRecurringOccurrence,
  type RecurrenceStatus
} from '@/lib/recurrences'

interface ByDateRangeProps {
  start: MaybeRef<DateTime>
  end: MaybeRef<DateTime>
}

interface ByMonthProps {
  month: MaybeRef<number>
  year: MaybeRef<number>
}

interface ByYearProps {
  year: MaybeRef<number>
}

interface ByUserProps {
  user_id: MaybeRef<string | undefined>
}

interface ByCategoryProps {
  categories: MaybeRef<string[]>
}

interface ByTypeProps {
  type: MaybeRef<'need' | 'want' | 'save'>
  categories: MaybeRef<ICategory[]>
}

interface ByCreditProps {
  credit: MaybeRef<boolean>
}

interface ByRecurrenceStatusProps {
  status: MaybeRef<RecurrenceStatus | 'all'>
}

type ByRecurringProps =
  | { recurring: MaybeRef<boolean>; is_recurring?: never }
  | { recurring?: never; is_recurring: MaybeRef<boolean> }

type RecurringFilter = MaybeRef<boolean> | ByRecurringProps

const byRecurring = (tx: ITransaction, filter: RecurringFilter) => {
  const recurring =
    typeof filter === 'boolean' || isRef(filter)
      ? unref(filter)
      : unref(filter.recurring ?? filter.is_recurring)
  return isRecurringOccurrence(tx) === recurring
}

const filterFns: Record<string, Function> = {
  byDateRange: (tx: ITransaction, { start, end }: ByDateRangeProps) => {
    const date = DateTime.fromSeconds(tx.timestamp)
    return date >= unref(start) && date <= unref(end)
  },
  byMonth: (tx: ITransaction, { month, year }: ByMonthProps) => {
    const date = DateTime.fromSeconds(tx.timestamp)
    return date.month === unref(month) && date.year === unref(year)
  },
  byYear: (tx: ITransaction, { year }: ByYearProps) => {
    const date = DateTime.fromSeconds(tx.timestamp)
    return date.year === unref(year)
  },
  byUser: (tx: ITransaction, { user_id }: ByUserProps) => {
    if (unref(user_id) === 'all') return true
    if (unref(user_id) === undefined) return true
    return tx.paid_by === unref(user_id)
  },
  byCategory: (tx: ITransaction, { categories }: ByCategoryProps) => {
    return unref(categories).includes(tx.category)
  },
  byNotCategory: (tx: ITransaction, { categories }: ByCategoryProps) => {
    return !unref(categories).includes(tx.category)
  },
  byType: (tx: ITransaction, { type, categories }: ByTypeProps) => {
    const category = unref(categories).find((category) => category.id === tx.category)
    return category?.type === unref(type)
  },
  byCredit: (tx: ITransaction, { credit }: ByCreditProps) => {
    const amount = getTransactionAmount(tx.amount)
    return amount !== undefined && amount > 0 === unref(credit)
  },
  byRecurring,
  byUnconfirmed: (tx: ITransaction, unconfirmed: MaybeRef<boolean>) =>
    isUnconfirmedRecurringOccurrence(tx) === unref(unconfirmed)
}

export interface Filters {
  [key: string]: Object | undefined
  byDateRange?: ByDateRangeProps
  byMonth?: ByMonthProps
  byYear?: ByYearProps
  byUser?: ByUserProps
  byCategory?: ByCategoryProps
  byNotCategory?: ByCategoryProps
  byType?: ByTypeProps
  byCredit?: ByCreditProps
  byRecurring?: RecurringFilter
  byUnconfirmed?: MaybeRef<boolean>
  byRecurrenceStatus?: ByRecurrenceStatusProps
}

export function filterTransactions(transactions: Ref<ITransaction[]>, filters: Filters) {
  return useArrayFilter(transactions, (tx) => {
    for (const key in filters) {
      if (filters[key] !== undefined) {
        const fn = filterFns[key]
        if (!fn) {
          console.error(`Filter function for ${key} does not exist`)
          return false
        }
        if (!fn(tx, filters[key])) {
          return false
        }
      }
    }
    return true
  })
}
