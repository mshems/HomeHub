import { useCollection } from './collections'
import { get, push, ref as dbRef, update } from 'firebase/database'
import { DateTime } from 'luxon'
import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { useDatabase, useDatabaseList, useDatabaseObject } from 'vuefire'

import type { IRecurringTransaction, ITransaction } from '@/lib/models'
import {
  expandRecurringTransactions,
  getRecurringOccurrenceDeletionUpdates,
  getRecurringOccurrenceUnconfirmationUpdates,
  getRecurringOccurrenceUpdates,
  getRecurringTransactionCreationUpdates,
  getRecurringTransactionEndUpdates,
  getRecurringTransactionOccurrence,
  parseRecurringTransactionId,
  recurringOccurrenceKey,
  recurringTransactionId,
  resolveRecurringTransactionOccurrence,
  standaloneRecurringTransactionId,
  standaloneRecurringTransactionOccurrenceCandidates
} from '@/lib/recurrences'

export const getRecurringTransactionList = () => {
  const db = useDatabase()
  return useDatabaseList<IRecurringTransaction>(dbRef(db, 'data/finance/recurrences'))
}

export const getRecurringTransaction = (id: MaybeRefOrGetter<string>) => {
  const db = useDatabase()
  return useDatabaseObject<IRecurringTransaction>(
    () => dbRef(db, `data/finance/recurrences/${toValue(id)}`),
    { reset: true }
  )
}

export const getRecurringTransactionsList = getRecurringTransactionList

export const useRecurringTransactions = () =>
  useCollection<IRecurringTransaction>('data/finance/recurrences')

export const useCreateRecurringTransaction = () => {
  const db = useDatabase()
  return async (transaction: Omit<IRecurringTransaction, 'id'>, existingTransactionId?: string) => {
    const id = existingTransactionId ?? push(dbRef(db, 'data/finance/recurrences')).key
    if (!id) throw new Error('Unable to create a recurring transaction ID')
    await update(
      dbRef(db),
      getRecurringTransactionCreationUpdates(id, transaction, !!existingTransactionId)
    )
    return id
  }
}

export const useUpdateRecurringTransaction = () => {
  const db = useDatabase()
  return async (id: string, transaction: Omit<IRecurringTransaction, 'id'>) => {
    const reference = dbRef(db, `data/finance/recurrences/${id}`)
    if (!(await get(reference)).exists()) throw new Error('Recurring transaction not found')
    await update(reference, { ...transaction, endDate: transaction.endDate ?? null })
  }
}

export const useEndRecurringTransaction = () => {
  const db = useDatabase()
  return async (id: string) => {
    const endDate = DateTime.now().toSeconds()
    const reference = dbRef(db, `data/finance/recurrences/${id}`)
    const snapshot = await get(reference)
    if (!snapshot.exists()) throw new Error('Recurring transaction not found')
    const recurrence = snapshot.val() as IRecurringTransaction
    const updates = getRecurringTransactionEndUpdates(id, endDate, recurrence.endDate)
    if (updates) await update(dbRef(db), updates)
  }
}

export const getRecurringTransactionOccurrenceData = (
  occurrence: NonNullable<ReturnType<typeof parseRecurringTransactionId>>
) => {
  const db = useDatabase()
  const recurrence = getRecurringTransaction(occurrence.recurrenceId)
  const standalone = useDatabaseObject<ITransaction>(
    dbRef(
      db,
      `data/finance/transactions/${standaloneRecurringTransactionId(occurrence.recurrenceId, occurrence.timestamp)}`
    )
  )
  const data = computed(() =>
    resolveRecurringTransactionOccurrence(occurrence, recurrence.value, standalone.value)
  )
  const promise = Promise.all([recurrence.promise.value, standalone.promise.value]).then(
    ([recurrence, standalone]) =>
      resolveRecurringTransactionOccurrence(occurrence, recurrence, standalone)
  )
  return { data, promise }
}

export const getRecurringTransactionsInWindow = (
  start: MaybeRefOrGetter<DateTime>,
  end: MaybeRefOrGetter<DateTime>
) => {
  const recurrences = getRecurringTransactionsList()
  const data = computed(() =>
    expandRecurringTransactions(recurrences.value, toValue(start), toValue(end))
  )
  return { data, pending: recurrences.pending }
}

const getOccurrenceRecurrence = async (
  db: ReturnType<typeof useDatabase>,
  occurrence: NonNullable<ReturnType<typeof parseRecurringTransactionId>>
) => {
  const snapshot = await get(dbRef(db, `data/finance/recurrences/${occurrence.recurrenceId}`))
  if (!snapshot.exists()) return undefined
  const recurrence: IRecurringTransaction = { ...snapshot.val(), id: occurrence.recurrenceId }
  return recurrence
}

const isValidOccurrence = (recurrence: IRecurringTransaction, timestamp: number) =>
  !!getRecurringTransactionOccurrence({ ...recurrence, excludedOccurrences: undefined }, timestamp)

const getValidRecurringOccurrence = async (db: ReturnType<typeof useDatabase>, id: string) => {
  const occurrence = parseRecurringTransactionId(id)
  if (!occurrence) throw new Error('Invalid recurring transaction occurrence')
  const recurrence = await getOccurrenceRecurrence(db, occurrence)
  if (!recurrence) throw new Error('Recurring transaction not found')
  if (!isValidOccurrence(recurrence, occurrence.timestamp)) {
    throw new Error('Recurring transaction occurrence not found')
  }
  return { ...occurrence, recurrence }
}

export const useSaveRecurringOccurrence = () => {
  const db = useDatabase()
  return async (id: string, transaction: Omit<ITransaction, 'id'>) => {
    const occurrence = await getValidRecurringOccurrence(db, id)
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

export const useConfirmRecurringOccurrence = () => {
  const db = useDatabase()
  return async (id: string) => {
    const occurrence = await getValidRecurringOccurrence(db, id)
    const standaloneId = standaloneRecurringTransactionId(
      occurrence.recurrenceId,
      occurrence.timestamp
    )
    const standalone = await get(dbRef(db, `data/finance/transactions/${standaloneId}`))
    if (standalone.exists()) return standaloneId
    if (occurrence.recurrence.excludedOccurrences?.[recurringOccurrenceKey(occurrence.timestamp)]) {
      throw new Error('Recurring transaction occurrence not found')
    }
    const transaction = getRecurringTransactionOccurrence(occurrence.recurrence, occurrence.timestamp)
    if (!transaction) throw new Error('Recurring transaction occurrence not found')
    await update(
      dbRef(db),
      getRecurringOccurrenceUpdates(occurrence.recurrenceId, occurrence.timestamp, transaction)
    )
    return standaloneId
  }
}

export const useUnconfirmRecurringOccurrence = () => {
  const db = useDatabase()
  return async (id: string) => {
    const candidates = standaloneRecurringTransactionOccurrenceCandidates(id)
    if (!candidates.length) throw new Error('Invalid standalone recurring transaction occurrence')
    for (const occurrence of candidates) {
      const recurrence = await getOccurrenceRecurrence(db, occurrence)
      if (!recurrence || !isValidOccurrence(recurrence, occurrence.timestamp)) continue
      await update(
        dbRef(db),
        getRecurringOccurrenceUnconfirmationUpdates(occurrence.recurrenceId, occurrence.timestamp)
      )
      return recurringTransactionId(occurrence.recurrenceId, occurrence.timestamp)
    }
    throw new Error('Recurring transaction occurrence not found')
  }
}

export const useDeleteRecurringOccurrence = () => {
  const db = useDatabase()
  return async (id: string) => {
    const occurrence = await getValidRecurringOccurrence(db, id)
    await update(
      dbRef(db),
      getRecurringOccurrenceDeletionUpdates(occurrence.recurrenceId, occurrence.timestamp)
    )
  }
}
