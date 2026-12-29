import { useCollection } from './collections'
import { get, push, ref as dbRef, runTransaction, update } from 'firebase/database'
import { DateTime } from 'luxon'
import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { useDatabase, useDatabaseList, useDatabaseObject } from 'vuefire'

import type { IRecurringTransaction, ITransaction } from '@/lib/models'
import {
  expandRecurringTransactions,
  getOccurrenceReferences,
  getOccurrenceTransactionPath,
  getRecurringOccurrenceDeletionUpdates,
  getRecurringOccurrenceUnconfirmationUpdates,
  getRecurringOccurrenceUpdates,
  getRecurringTransactionCreationUpdates,
  getRecurringTransactionEndUpdates,
  getRecurringTransactionOccurrence,
  getStandaloneOccurrenceId,
  parseRecurringTransactionId,
  recurringOccurrenceKey,
  recurringTransactionId,
  resolveRecurringTransactionOccurrence
} from '@/lib/recurrences'

export const getRecurringTransactionList = () => {
  const db = useDatabase()
  return useDatabaseList<IRecurringTransaction>(dbRef(db, 'data/finance/recurrences'))
}

export const getRecurringTransaction = (id: MaybeRefOrGetter<string | undefined>) => {
  const db = useDatabase()
  return useDatabaseObject<IRecurringTransaction>(
    () => {
      const recurrenceId = toValue(id)
      return recurrenceId ? dbRef(db, `data/finance/recurrences/${recurrenceId}`) : null
    },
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
  const standaloneId = computed(() => getStandaloneOccurrenceId(recurrence.value, occurrence))
  const standalone = useDatabaseObject<ITransaction>(
    () => dbRef(db, `data/finance/transactions/${standaloneId.value}`),
    { reset: true }
  )
  const data = computed(() =>
    resolveRecurringTransactionOccurrence(occurrence, recurrence.value, standalone.value)
  )
  const promise = recurrence.promise.value.then(async (recurrence) => {
    const id = getStandaloneOccurrenceId(recurrence, occurrence)
    const snapshot = await get(dbRef(db, `data/finance/transactions/${id}`))
    return resolveRecurringTransactionOccurrence(
      occurrence,
      recurrence,
      snapshot.exists() ? { ...snapshot.val(), id } : null
    )
  })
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

const findStandaloneOccurrenceId = async (
  db: ReturnType<typeof useDatabase>,
  occurrence: Awaited<ReturnType<typeof getValidRecurringOccurrence>>
) => {
  const id = getStandaloneOccurrenceId(occurrence.recurrence, occurrence)
  return (await get(dbRef(db, `data/finance/transactions/${id}`))).exists() ? id : undefined
}

// Reserving the ID on the parent first makes concurrent saves share one standalone record.
const reserveStandaloneOccurrenceId = async (
  db: ReturnType<typeof useDatabase>,
  { recurrenceId, timestamp }: NonNullable<ReturnType<typeof parseRecurringTransactionId>>
) => {
  const newId = push(dbRef(db, 'data/finance/transactions')).key
  if (!newId) throw new Error('Unable to create a transaction ID')
  const { snapshot } = await runTransaction(
    dbRef(db, getOccurrenceTransactionPath(recurrenceId, timestamp)),
    (reservedId) => reservedId ?? newId
  )
  return snapshot.val() as string
}

export const useSaveRecurringOccurrence = () => {
  const db = useDatabase()
  return async (id: string, transaction: Omit<ITransaction, 'id'>) => {
    const occurrence = await getValidRecurringOccurrence(db, id)
    const standaloneId =
      (await findStandaloneOccurrenceId(db, occurrence)) ??
      (await reserveStandaloneOccurrenceId(db, occurrence))
    await update(
      dbRef(db),
      getRecurringOccurrenceUpdates(
        occurrence.recurrenceId,
        occurrence.timestamp,
        standaloneId,
        transaction
      )
    )
    return standaloneId
  }
}

export const useConfirmRecurringOccurrence = () => {
  const db = useDatabase()
  return async (id: string) => {
    const occurrence = await getValidRecurringOccurrence(db, id)
    const existingId = await findStandaloneOccurrenceId(db, occurrence)
    if (existingId) return existingId
    if (occurrence.recurrence.excludedOccurrences?.[recurringOccurrenceKey(occurrence.timestamp)]) {
      throw new Error('Recurring transaction occurrence not found')
    }
    const transaction = getRecurringTransactionOccurrence(occurrence.recurrence, occurrence.timestamp)
    if (!transaction) throw new Error('Recurring transaction occurrence not found')
    const standaloneId = await reserveStandaloneOccurrenceId(db, occurrence)
    await update(
      dbRef(db),
      getRecurringOccurrenceUpdates(
        occurrence.recurrenceId,
        occurrence.timestamp,
        standaloneId,
        transaction
      )
    )
    return standaloneId
  }
}

export const useUnconfirmRecurringOccurrence = () => {
  const db = useDatabase()
  return async (id: string) => {
    const snapshot = await get(dbRef(db, `data/finance/transactions/${id}`))
    if (!snapshot.exists()) throw new Error('Transaction not found')
    const references = getOccurrenceReferences({ ...snapshot.val(), id })
    if (!references.length) throw new Error('Invalid standalone recurring transaction occurrence')
    for (const occurrence of references) {
      const recurrence = await getOccurrenceRecurrence(db, occurrence)
      if (!recurrence || !isValidOccurrence(recurrence, occurrence.timestamp)) continue
      await update(
        dbRef(db),
        getRecurringOccurrenceUnconfirmationUpdates(
          occurrence.recurrenceId,
          occurrence.timestamp,
          id
        )
      )
      return recurringTransactionId(occurrence.recurrenceId, occurrence.timestamp)
    }
    throw new Error('Recurring transaction occurrence not found')
  }
}

// The parent's exclusion is kept so the generated occurrence does not reappear.
export const useDeleteStandaloneOccurrence = () => {
  const db = useDatabase()
  return async (transaction: ITransaction) => {
    const updates: Record<string, null> = { [`data/finance/transactions/${transaction.id}`]: null }
    for (const { recurrenceId, timestamp } of getOccurrenceReferences(transaction)) {
      const path = getOccurrenceTransactionPath(recurrenceId, timestamp)
      if ((await get(dbRef(db, path))).val() === transaction.id) updates[path] = null
    }
    await update(dbRef(db), updates)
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
