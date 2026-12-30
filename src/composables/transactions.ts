import { useCategory } from './categories'
import { useCollectionWriter } from './collections'
import { useRecurringTransactionOccurrence, useRecurringTransactionsInWindow } from './recurrences'
import { useDbList, useDbObject } from './rtdb'
import { useUser } from './users'
import { useArrayReduce } from '@vueuse/core'
import { DateTime } from 'luxon'
import {
  computed,
  effectScope,
  shallowRef,
  toValue,
  watch,
  type MaybeRefOrGetter,
  type Ref
} from 'vue'

import { balanceType, getTransactionAmount } from '@/lib/balance'
import { filterTransactions, type Filters } from '@/lib/filters'
import type { ITransaction } from '@/lib/models'
import {
  isRecurringOccurrence,
  legacyStandaloneRecurringTransactionPrefix,
  parseRecurringTransactionId,
  transactionPath,
  TRANSACTIONS
} from '@/lib/recurrences'

const useTransactionData = (id: string) => {
  const occurrence = parseRecurringTransactionId(id)
  if (occurrence) return useRecurringTransactionOccurrence(occurrence)

  const transaction = useDbObject<ITransaction>(transactionPath(id))
  return { data: transaction, promise: transaction.promise.value }
}

export const useTransactionDetails = (id: string) => {
  const { data: tx, promise } = useTransactionData(id)
  const user = useUser(() => tx.value?.paid_by)
  const category = useCategory(() => tx.value?.category)
  const dateTime = computed(() => (tx.value ? DateTime.fromSeconds(tx.value.timestamp) : undefined))
  const date = computed(() =>
    tx.value ? DateTime.fromSeconds(tx.value.timestamp).toFormat('cccc, MMM d, yyyy') : undefined
  )
  const type = computed(() => (tx.value ? balanceType(tx.value.amount) : 'neutral'))
  const generated = computed(() => !!tx.value && !!parseRecurringTransactionId(tx.value.id))
  const recurring = computed(() => !!tx.value && isRecurringOccurrence(tx.value))
  return { data: tx, user, category, date, dateTime, type, generated, recurring, promise }
}

/** The means to change transactions, without loading them. */
export const useTransactions = () => useCollectionWriter(TRANSACTIONS)

/** More missing years in a row than this are loaded as one, as most will be empty. */
const MAX_SEPARATE_YEARS = 5

/** Splits the years from `first` to `last` that are not in `loaded` into ranges to load. */
const getMissingYears = (
  first: number,
  last: number,
  loaded: { first: number; last: number }[]
) => {
  const runs: { first: number; last: number }[] = []
  for (let year = first; year <= last; year++) {
    if (loaded.some((range) => range.first <= year && year <= range.last)) continue
    const run = runs[runs.length - 1]
    if (run?.last === year - 1) run.last = year
    else runs.push({ first: year, last: year })
  }
  return runs.flatMap((run) => {
    const length = run.last - run.first + 1
    if (length > MAX_SEPARATE_YEARS) return [run]
    return Array.from({ length }, (_, index) => ({
      first: run.first + index,
      last: run.first + index
    }))
  })
}

/**
 * Transactions from `start` on, with recurring ones up to `end`. Standalone ones can be later, up to
 * the end of a year.
 *
 * Each year is loaded on its own, once, so that pages share what is loaded, paging by month rarely
 * waits, and an old month does not load every year since.
 */
export const useTransactionsInWindow = (
  start: MaybeRefOrGetter<DateTime>,
  end: MaybeRefOrGetter<DateTime>
) => {
  const scope = effectScope()
  const years = shallowRef<
    { first: number; last: number; list: ReturnType<typeof useDbList<ITransaction>> }[]
  >([])
  const load = (range: { first: number; last: number }) => ({
    ...range,
    list: useDbList<ITransaction>(TRANSACTIONS, {
      by: 'timestamp',
      from: DateTime.local(range.first).toSeconds(),
      to: DateTime.local(range.last).endOf('year').toSeconds()
    })
  })
  watch(
    [() => toValue(start).year, () => toValue(end).year],
    ([first, last]) => {
      const missing = getMissingYears(first, last, years.value)
      if (!missing.length) return
      const added = scope.run(() => missing.map(load))!
      years.value = [...years.value, ...added].sort((a, b) => a.first - b.first)
    },
    { immediate: true }
  )
  const recurrences = useRecurringTransactionsInWindow(start, end)
  const data = computed(() => {
    // Without this, the start of the year would be missing its recurring transactions.
    const first = toValue(start).toSeconds()
    return [
      ...years.value.flatMap(({ list }) =>
        list.value.filter(({ timestamp }) => timestamp >= first)
      ),
      ...recurrences.data.value
    ]
  })
  const pending = computed(
    () => years.value.some(({ list }) => list.pending.value) || recurrences.pending.value
  )
  return { data, pending }
}

/** The transactions saved from occurrences of a recurrence. */
export const useRecurrenceTransactions = (recurrenceId: string) => {
  const linked = useDbList<ITransaction>(TRANSACTIONS, {
    by: 'recurrenceId',
    from: recurrenceId,
    to: recurrenceId
  })
  // Older ones only name their recurrence in their ID. This can include those of a recurrence
  // whose ID starts the same.
  const prefix = legacyStandaloneRecurringTransactionPrefix(recurrenceId)
  const legacy = useDbList<ITransaction>(TRANSACTIONS, { from: prefix, to: `${prefix}\uf8ff` })
  const data = computed(() => [
    ...linked.value,
    ...legacy.value.filter((transaction) => !transaction.recurrenceId)
  ])
  const pending = computed(() => linked.pending.value || legacy.pending.value)
  return { data, pending }
}

export const useFilteredTransactions = (
  transactions: Ref<ITransaction[]>,
  filters: Ref<Filters>
) => {
  const filtered = filterTransactions(transactions, filters.value)
  const total = useArrayReduce(
    filtered,
    (acc, tx) => acc + (getTransactionAmount(tx.amount) ?? 0),
    0
  )
  return { transactions: filtered, total }
}
