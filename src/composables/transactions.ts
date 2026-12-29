import { getCategory } from './categories'
import { useCollection } from './collections'
import {
  getRecurringTransactionOccurrenceData,
  getRecurringTransactionsInWindow
} from './recurrences'
import { getUser } from './users'
import { useArrayReduce } from '@vueuse/core'
import { ref as dbRef } from 'firebase/database'
import { DateTime } from 'luxon'
import { computed, type MaybeRefOrGetter, type Ref } from 'vue'
import { useDatabase, useDatabaseList, useDatabaseObject } from 'vuefire'

import { balanceType, getTransactionAmount } from '@/lib/balance'
import { filterTransactions, type Filters } from '@/lib/filters'
import type { ITransaction } from '@/lib/models'
import { isRecurringOccurrence, parseRecurringTransactionId } from '@/lib/recurrences'

export const getTransaction = (id: string) => {
  const db = useDatabase()
  const tx = useDatabaseObject<ITransaction>(dbRef(db, `data/finance/transactions/${id}`))
  return tx
}

const getTransactionData = (id: string) => {
  const occurrence = parseRecurringTransactionId(id)
  if (occurrence) return getRecurringTransactionOccurrenceData(occurrence)

  const transaction = getTransaction(id)
  return { data: transaction, promise: transaction.promise.value }
}

export const useTransactionDetails = (id: string) => {
  const { data: tx, promise } = getTransactionData(id)
  const user = getUser(() => tx.value?.paid_by)
  const category = getCategory(() => tx.value?.category)
  const dateTime = computed(() => (tx.value ? DateTime.fromSeconds(tx.value.timestamp) : undefined))
  const date = computed(() =>
    tx.value ? DateTime.fromSeconds(tx.value.timestamp).toFormat('cccc, MMM d, yyyy') : undefined
  )
  const type = computed(() => (tx.value ? balanceType(tx.value.amount) : 'neutral'))
  const generated = computed(() => !!tx.value && !!parseRecurringTransactionId(tx.value.id))
  const recurring = computed(() => !!tx.value && isRecurringOccurrence(tx.value))
  return { data: tx, user, category, date, dateTime, type, generated, recurring, promise }
}

export const getTransactionsList = () => {
  const db = useDatabase()
  const tx = useDatabaseList<ITransaction>(dbRef(db, 'data/finance/transactions'))
  return tx
}

export const useTransactions = () => useCollection<ITransaction>('data/finance/transactions')

export const getTransactionsInWindow = (
  start: MaybeRefOrGetter<DateTime>,
  end: MaybeRefOrGetter<DateTime>
) => {
  const transactions = getTransactionsList()
  const recurrences = getRecurringTransactionsInWindow(start, end)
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
