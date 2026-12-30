import { useDbList, useDbRecord } from './rtdb'
import { get, push, ref as dbRef, runTransaction, update } from 'firebase/database'
import { DateTime } from 'luxon'
import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { useDatabase } from 'vuefire'

import type { IRecurringTransaction, ITransaction } from '@/lib/models'
import { getOccurrenceChanges, getOccurrenceChangeUpdates } from '@/lib/recurrenceChanges'
import {
  expandRecurringTransactions,
  getOccurrenceReferences,
  getOccurrenceTransactionPath,
  getRecordedOccurrenceTimestamp,
  getRecurringOccurrenceDeletionUpdates,
  getRecurringOccurrenceUnconfirmationUpdates,
  getRecurringOccurrenceUpdates,
  getRecurringTransactionCreationUpdates,
  getRecurringTransactionEndUpdates,
  getRecurringTransactionOccurrence,
  getScheduledOccurrenceTimestamp,
  getStandaloneOccurrenceId,
  parseRecurringTransactionId,
  recurrencePath,
  RECURRENCES,
  recurringOccurrenceKey,
  recurringTransactionId,
  resolveRecurringTransactionOccurrence,
  transactionPath,
  TRANSACTIONS,
  type OccurrenceReference
} from '@/lib/recurrences'

type Db = ReturnType<typeof useDatabase>

export const useRecurringTransactionsList = () => useDbList<IRecurringTransaction>(RECURRENCES)

export const useRecurringTransaction = (id: MaybeRefOrGetter<string | undefined>) =>
  useDbRecord<IRecurringTransaction>(RECURRENCES, id)

export const useCreateRecurringTransaction = () => {
  const db = useDatabase()
  return async (transaction: Omit<IRecurringTransaction, 'id'>, existingTransactionId?: string) => {
    const id = existingTransactionId ?? push(dbRef(db, RECURRENCES)).key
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
    const original = await getOccurrenceRecurrence(db, id)
    if (!original) throw new Error('Recurring transaction not found')
    // What was confirmed or deleted follows the schedule, and no past dates are added.
    const changes = getOccurrenceChanges(original, { ...transaction, id })
    const standaloneIds = await Promise.all(
      changes.moves.map(async ({ from }) => {
        const standaloneId = getStandaloneOccurrenceId(original, {
          recurrenceId: id,
          timestamp: from
        })
        return (await get(dbRef(db, transactionPath(standaloneId)))).exists()
          ? standaloneId
          : undefined
      })
    )
    const values = {
      ...transaction,
      endDate: transaction.endDate ?? null,
      timeZone: transaction.timeZone ?? null
    }
    await update(dbRef(db), {
      ...Object.fromEntries(
        Object.entries(values).map(([field, value]) => [`${recurrencePath(id)}/${field}`, value])
      ),
      ...getOccurrenceChangeUpdates(original, changes, standaloneIds)
    })
  }
}

export const useEndRecurringTransaction = () => {
  const db = useDatabase()
  return async (id: string) => {
    const endDate = DateTime.now().toSeconds()
    const reference = dbRef(db, recurrencePath(id))
    const snapshot = await get(reference)
    if (!snapshot.exists()) throw new Error('Recurring transaction not found')
    const recurrence = snapshot.val() as IRecurringTransaction
    const updates = getRecurringTransactionEndUpdates(id, endDate, recurrence.endDate)
    if (updates) await update(dbRef(db), updates)
  }
}

export const useRecurringTransactionOccurrence = (occurrence: OccurrenceReference) => {
  const db = useDatabase()
  const recurrence = useRecurringTransaction(occurrence.recurrenceId)
  const standaloneId = computed(() => getStandaloneOccurrenceId(recurrence.value, occurrence))
  const standalone = useDbRecord<ITransaction>(TRANSACTIONS, standaloneId)
  const data = computed(() =>
    resolveRecurringTransactionOccurrence(occurrence, recurrence.value, standalone.value)
  )
  const promise = recurrence.promise.value.then(async (recurrence) => {
    const id = getStandaloneOccurrenceId(recurrence, occurrence)
    const snapshot = await get(dbRef(db, transactionPath(id)))
    return resolveRecurringTransactionOccurrence(
      occurrence,
      recurrence,
      snapshot.exists() ? { ...snapshot.val(), id } : null
    )
  })
  return { data, promise }
}

export const useRecurringTransactionsInWindow = (
  start: MaybeRefOrGetter<DateTime>,
  end: MaybeRefOrGetter<DateTime>
) => {
  const recurrences = useRecurringTransactionsList()
  const data = computed(() =>
    expandRecurringTransactions(recurrences.value, toValue(start), toValue(end))
  )
  return { data, pending: recurrences.pending }
}

const getOccurrenceRecurrence = async (db: Db, id: string) => {
  const snapshot = await get(dbRef(db, recurrencePath(id)))
  if (!snapshot.exists()) return undefined
  const recurrence: IRecurringTransaction = { ...snapshot.val(), id }
  return recurrence
}

const getValidRecurringOccurrence = async (db: Db, id: string) => {
  const occurrence = parseRecurringTransactionId(id)
  if (!occurrence) throw new Error('Invalid recurring transaction occurrence')
  const recurrence = await getOccurrenceRecurrence(db, occurrence.recurrenceId)
  if (!recurrence) throw new Error('Recurring transaction not found')
  if (getScheduledOccurrenceTimestamp(recurrence, occurrence.timestamp) === undefined) {
    throw new Error('Recurring transaction occurrence not found')
  }
  const timestamp =
    getRecordedOccurrenceTimestamp(recurrence, occurrence.timestamp) ?? occurrence.timestamp
  return { recurrenceId: occurrence.recurrenceId, timestamp, recurrence }
}

const findStandaloneOccurrenceId = async (
  db: Db,
  occurrence: Awaited<ReturnType<typeof getValidRecurringOccurrence>>
) => {
  const id = getStandaloneOccurrenceId(occurrence.recurrence, occurrence)
  return (await get(dbRef(db, transactionPath(id)))).exists() ? id : undefined
}

// Reserving the ID on the parent first makes concurrent saves share one standalone record.
const reserveStandaloneOccurrenceId = async (
  db: Db,
  { recurrenceId, timestamp }: OccurrenceReference
) => {
  const newId = push(dbRef(db, TRANSACTIONS)).key
  if (!newId) throw new Error('Unable to create a transaction ID')
  const { snapshot } = await runTransaction(
    dbRef(db, getOccurrenceTransactionPath(recurrenceId, timestamp)),
    (reservedId) => reservedId ?? newId
  )
  return snapshot.val() as string
}

/** Saves an occurrence as a standalone transaction, reusing `existingId` if it already is one. */
const writeStandaloneOccurrence = async (
  db: Db,
  occurrence: OccurrenceReference,
  transaction: Omit<ITransaction, 'id'>,
  existingId?: string
) => {
  const { recurrenceId, timestamp } = occurrence
  const id = existingId ?? (await reserveStandaloneOccurrenceId(db, occurrence))
  await update(dbRef(db), getRecurringOccurrenceUpdates(recurrenceId, timestamp, id, transaction))
  return id
}

export const useSaveRecurringOccurrence = () => {
  const db = useDatabase()
  return async (id: string, transaction: Omit<ITransaction, 'id'>) => {
    const occurrence = await getValidRecurringOccurrence(db, id)
    const existingId = await findStandaloneOccurrenceId(db, occurrence)
    return writeStandaloneOccurrence(db, occurrence, transaction, existingId)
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
    const transaction = getRecurringTransactionOccurrence(
      occurrence.recurrence,
      occurrence.timestamp
    )
    if (!transaction) throw new Error('Recurring transaction occurrence not found')
    return writeStandaloneOccurrence(db, occurrence, transaction)
  }
}

export const useUnconfirmRecurringOccurrence = () => {
  const db = useDatabase()
  return async (id: string) => {
    const snapshot = await get(dbRef(db, transactionPath(id)))
    if (!snapshot.exists()) throw new Error('Transaction not found')
    const references = getOccurrenceReferences({ ...snapshot.val(), id })
    if (!references.length) throw new Error('Invalid standalone recurring transaction occurrence')
    for (const occurrence of references) {
      const recurrence = await getOccurrenceRecurrence(db, occurrence.recurrenceId)
      const scheduled =
        recurrence && getScheduledOccurrenceTimestamp(recurrence, occurrence.timestamp)
      if (scheduled === undefined) continue
      await update(
        dbRef(db),
        getRecurringOccurrenceUnconfirmationUpdates(
          occurrence.recurrenceId,
          occurrence.timestamp,
          id
        )
      )
      return recurringTransactionId(occurrence.recurrenceId, scheduled)
    }
    throw new Error('Recurring transaction occurrence not found')
  }
}

// The parent's exclusion is kept so the generated occurrence does not reappear.
export const useDeleteStandaloneOccurrence = () => {
  const db = useDatabase()
  return async (transaction: ITransaction) => {
    const updates: Record<string, null> = { [transactionPath(transaction.id)]: null }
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
