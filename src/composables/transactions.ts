import { useCategory } from './categories'
import { useCollectionWriter } from './collections'
import { useRecurringTransactionOccurrence, useRecurringTransactionsInWindow } from './recurrences'
import { useDbList, useDbObject } from './rtdb'
import { useUser } from './users'
import { useArrayReduce } from '@vueuse/core'
import { DateTime } from 'luxon'
import { computed, toValue, type MaybeRefOrGetter, type Ref } from 'vue'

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

/**
 * Transactions from `start` on, with recurring ones up to `end`. Standalone ones can be later.
 *
 * Whole years are loaded, so that pages share what is loaded and paging by month rarely waits.
 */
export const useTransactionsInWindow = (
  start: MaybeRefOrGetter<DateTime>,
  end: MaybeRefOrGetter<DateTime>
) => {
  // Only ever goes further back, so that paging back and forth does not load a year again.
  const from = computed<number>((earliest) =>
    Math.min(toValue(start).startOf('year').toSeconds(), earliest ?? Infinity)
  )
  const transactions = useDbList<ITransaction>(TRANSACTIONS, { by: 'timestamp', from })
  const recurrences = useRecurringTransactionsInWindow(start, end)
  const data = computed(() => {
    // Without this, the start of the year would be missing its recurring transactions.
    const first = toValue(start).toSeconds()
    return [
      ...transactions.value.filter(({ timestamp }) => timestamp >= first),
      ...recurrences.data.value
    ]
  })
  const pending = computed(() => transactions.pending.value || recurrences.pending.value)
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
