import { getCategory } from './categories'
import { useCollection } from './collections'
import { getUser } from './users'
import { useArrayReduce } from '@vueuse/core'
import { get, ref as dbRef, update } from 'firebase/database'
import { DateTime } from 'luxon'
import { computed, toValue, type MaybeRefOrGetter, type Ref } from 'vue'
import { useDatabase, useDatabaseList, useDatabaseObject } from 'vuefire'

import { balanceType } from '@/lib/balance'
import { filterTransactions, type Filters } from '@/lib/filters'
import type { IRecurringTransaction, ITransaction } from '@/lib/models'
import {
  expandRecurringTransactions,
  getRecurringOccurrenceUpdates,
  getRecurringTransactionOccurrence,
  parseRecurringTransactionId,
  standaloneRecurringTransactionId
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

const getTransactionData = (id: string) => {
  const occurrence = parseRecurringTransactionId(id)
  if (!occurrence) {
    const transaction = getTransaction(id)
    return { data: transaction, promise: transaction.promise.value }
  }

  const recurrence = getRecurringTransaction(occurrence.recurrenceId)
  const standalone = getTransaction(
    standaloneRecurringTransactionId(occurrence.recurrenceId, occurrence.timestamp)
  )
  const data = computed(
    () =>
      (recurrence.value
        ? getRecurringTransactionOccurrence(recurrence.value, occurrence.timestamp)
        : undefined) ?? standalone.value
  )
  const promise = Promise.all([recurrence.promise.value, standalone.promise.value]).then(
    ([recurrence, standalone]) =>
      (recurrence
        ? getRecurringTransactionOccurrence(recurrence, occurrence.timestamp)
        : undefined) ?? standalone
  )
  return { data, promise }
}

export const useTransactionDetails = (id: string) => {
  const { data: tx, promise } = getTransactionData(id)
  const user = getUser(() => tx.value?.paid_by)
  const category = getCategory(() => tx.value?.category)
  const dateTime = computed(() => (tx.value ? DateTime.fromSeconds(tx.value.timestamp) : undefined))
  const date = computed(() =>
    tx.value ? DateTime.fromSeconds(tx.value.timestamp).toFormat('MMM. d, yyyy') : undefined
  )
  const type = computed(() => (tx.value ? balanceType(tx.value.amount) : 'neutral'))
  const recurring = computed(() => !!tx.value && !!parseRecurringTransactionId(tx.value.id))
  return { data: tx, user, category, date, dateTime, type, recurring, promise }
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

export const useSaveRecurringOccurrence = () => {
  const db = useDatabase()
  return async (id: string, transaction: Omit<ITransaction, 'id'>) => {
    const occurrence = parseRecurringTransactionId(id)
    if (!occurrence) throw new Error('Invalid recurring transaction occurrence')

    const snapshot = await get(dbRef(db, `data/finance/recurrences/${occurrence.recurrenceId}`))
    if (!snapshot.exists()) throw new Error('Recurring transaction not found')
    const recurrence: IRecurringTransaction = { ...snapshot.val(), id: occurrence.recurrenceId }
    if (
      !getRecurringTransactionOccurrence(
        { ...recurrence, excludedOccurrences: undefined },
        occurrence.timestamp
      )
    ) {
      throw new Error('Recurring transaction occurrence not found')
    }

    const standaloneId = standaloneRecurringTransactionId(
      occurrence.recurrenceId,
      occurrence.timestamp
    )
    await update(
      dbRef(db),
      getRecurringOccurrenceUpdates(occurrence.recurrenceId, occurrence.timestamp, transaction)
    )
    return standaloneId
  }
}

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
