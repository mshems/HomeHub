import { useCategory } from './categories'
import { useCollection } from './collections'
import { useRecurringTransactionOccurrence, useRecurringTransactionsInWindow } from './recurrences'
import { useDbList, useDbObject } from './rtdb'
import { useUser } from './users'
import { useArrayReduce } from '@vueuse/core'
import { DateTime } from 'luxon'
import { computed, type MaybeRefOrGetter, type Ref } from 'vue'

import { balanceType, getTransactionAmount } from '@/lib/balance'
import { filterTransactions, type Filters } from '@/lib/filters'
import type { ITransaction } from '@/lib/models'
import {
  isRecurringOccurrence,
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

export const useTransactionsList = () => useDbList<ITransaction>(TRANSACTIONS)

export const useTransactions = () => useCollection<ITransaction>(TRANSACTIONS)

export const useTransactionsInWindow = (
  start: MaybeRefOrGetter<DateTime>,
  end: MaybeRefOrGetter<DateTime>
) => {
  const transactions = useTransactionsList()
  const recurrences = useRecurringTransactionsInWindow(start, end)
  const data = computed(() => [...transactions.value, ...recurrences.data.value])
  const pending = computed(() => transactions.pending.value || recurrences.pending.value)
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
