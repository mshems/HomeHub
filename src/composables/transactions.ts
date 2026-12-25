import { getCategory } from './categories'
import { useCollection } from './collections'
import { getUser } from './users'
import { useArrayReduce } from '@vueuse/core'
import { ref as dbRef } from 'firebase/database'
import { DateTime } from 'luxon'
import { computed, toValue, type MaybeRefOrGetter, type Ref } from 'vue'
import { useDatabase, useDatabaseList, useDatabaseObject } from 'vuefire'

import { balanceType } from '@/lib/balance'
import { filterTransactions, type Filters } from '@/lib/filters'
import type { IRecurringTransaction, ITransaction } from '@/lib/models'
import {
  expandRecurringTransactions,
  getRecurringTransactionOccurrence,
  parseRecurringTransactionId
} from '@/lib/recurrences'

export const getTransaction = (id: string) => {
  const db = useDatabase()
  const tx = useDatabaseObject<ITransaction>(dbRef(db, `data/finance/transactions/${id}`))
  return tx
}

export const getRecurringTransactionList = () => {
  const db = useDatabase()
  return useDatabaseList<IRecurringTransaction>(dbRef(db, 'data/finance/recurrences'))
}

export const getRecurringTransaction = (id: string) => {
  const db = useDatabase()
  return useDatabaseObject<IRecurringTransaction>(dbRef(db, `data/finance/recurrences/${id}`))
}

const getRecurringOccurrence = (id: string, timestamp: number) => {
  const recurrence = getRecurringTransaction(id)
  return computed(() =>
    recurrence.value ? getRecurringTransactionOccurrence(recurrence.value, timestamp) : undefined
  )
}

export const useTransactionDetails = (id: string) => {
  const occurrence = parseRecurringTransactionId(id)
  const tx = occurrence
    ? getRecurringOccurrence(occurrence.recurrenceId, occurrence.timestamp)
    : getTransaction(id)
  const user = computed(() => (tx.value ? getUser(tx.value.paid_by).value : undefined))
  const category = computed(() => (tx.value ? getCategory(tx.value.category).value : undefined))
  const dateTime = computed(() => (tx.value ? DateTime.fromSeconds(tx.value.timestamp) : undefined))
  const date = computed(() =>
    tx.value ? DateTime.fromSeconds(tx.value.timestamp).toFormat('MMM. d, yyyy') : undefined
  )
  const type = computed(() => (tx.value ? balanceType(tx.value.amount) : 'neutral'))
  return { data: tx, user, category, date, dateTime, type, recurring: !!occurrence }
}

export const getTransactionsList = () => {
  const db = useDatabase()
  const tx = useDatabaseList<ITransaction>(dbRef(db, 'data/finance/transactions'))
  return tx
}

export const useTransactions = () => useCollection<ITransaction>('data/finance/transactions')

export const getRecurringTransactionsList = () => {
  const db = useDatabase()
  return useDatabaseList<IRecurringTransaction>(dbRef(db, 'data/finance/recurrences'))
}

export const useRecurringTransactions = () =>
  useCollection<IRecurringTransaction>('data/finance/recurrences')

export const getTransactionsInWindow = (
  start: MaybeRefOrGetter<DateTime>,
  end: MaybeRefOrGetter<DateTime>
) => {
  const transactions = getTransactionsList()
  const recurrences = getRecurringTransactionsList()
  const data = computed(() => [
    ...transactions.value,
    ...expandRecurringTransactions(recurrences.value, toValue(start), toValue(end))
  ])
  const pending = computed(() => transactions.pending.value || recurrences.pending.value)
  return { data, pending }
}

export const useFilteredTransactions = (
  transactions: Ref<ITransaction[]>,
  filters: Ref<Filters>
) => {
  const filtered = filterTransactions(transactions, filters.value)
  const total = useArrayReduce(filtered, (acc, tx) => acc + tx.amount, 0)
  return { transactions: filtered, total }
}
