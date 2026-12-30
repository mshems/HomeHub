import { DateTime, type DurationLikeObject } from 'luxon'
import { Frequency, RRule } from 'rrule'

import type { IRecurringTransaction } from '@/lib/models'
import {
  expandRecurringTransactions,
  getExclusionPath,
  getOccurrenceTransactionPath,
  getRule,
  repeatsWithinDay,
  recurringOccurrenceKey,
  transactionPath
} from '@/lib/recurrences'

/** A confirmed or deleted occurrence, from its recorded time to its new one, in Unix seconds. */
export interface OccurrenceMove {
  from: number
  to: number
}

const units = {
  [Frequency.YEARLY]: 'year',
  [Frequency.MONTHLY]: 'month',
  [Frequency.WEEKLY]: 'week',
  [Frequency.DAILY]: 'day'
} as const

const getSchedule = (recurrence: IRecurringTransaction) => {
  const { rule, zone } = getRule(recurrence)
  if (!(rule instanceof RRule) || repeatsWithinDay(rule)) return undefined
  const { freq, interval } = rule.options
  const unit = units[freq as keyof typeof units]
  return unit && { unit, interval, zone }
}

const readSchedule = (recurrence: IRecurringTransaction) => {
  try {
    return getSchedule(recurrence)
  } catch {
    return undefined
  }
}

const getRecordedTimes = (recurrence: IRecurringTransaction) => [
  ...new Set(
    [recurrence.excludedOccurrences, recurrence.occurrenceTransactions]
      .flatMap((records) => Object.keys(records ?? {}))
      .map((key) => Number(key) / 1000)
  )
]

/**
 * Where the confirmed and deleted occurrences of a recurrence go when its schedule changes. Each
 * keeps its day if that is still scheduled. Otherwise it takes the new date in the same month (or
 * week, or year), or for longer intervals the nearest one. A schedule that repeats at another rate
 * has no such counterparts, so only the days they share are matched.
 */
export const getOccurrenceMoves = (
  original: IRecurringTransaction,
  updated: IRecurringTransaction
): OccurrenceMove[] => {
  const recorded = getRecordedTimes(original)
  const before = readSchedule(original)
  const after = readSchedule(updated)
  if (!recorded.length || !before || !after) return []
  if (
    original.rrule === updated.rrule &&
    original.timestamp === updated.timestamp &&
    original.timeZone === updated.timeZone
  ) {
    return []
  }

  const { unit, interval } = after
  const span: DurationLikeObject = { [`${unit}s`]: interval }
  const start = DateTime.fromSeconds(Math.min(...recorded)).minus(span)
  const end = DateTime.fromSeconds(Math.max(...recorded)).plus(span)
  const generate = (recurrence: IRecurringTransaction) =>
    expandRecurringTransactions(
      [
        {
          ...recurrence,
          endDate: undefined,
          excludedOccurrences: undefined,
          occurrenceTransactions: undefined
        }
      ],
      start,
      end
    ).map(({ timestamp }) => timestamp)

  const dayOf = (timestamp: number, { zone }: typeof before) =>
    DateTime.fromSeconds(timestamp, { zone }).toISODate()!
  const free = new Map(generate(updated).map((time) => [dayOf(time, after), time]))
  // Every old date takes part, so that one that was not confirmed keeps its own place.
  const old = new Map(generate(original).map((time) => [dayOf(time, before), time]))
  for (const time of recorded) old.set(dayOf(time, before), time)

  const moves: OccurrenceMove[] = []
  const pair = (from: string, to: string) => {
    moves.push({ from: old.get(from)!, to: free.get(to)! })
    old.delete(from)
    free.delete(to)
  }
  for (const day of [...old.keys()]) if (free.has(day)) pair(day, day)

  if (before.unit === unit && before.interval === interval) {
    const direction = Math.sign(updated.timestamp - original.timestamp)
    // In UTC, so that every day is equally long.
    const toDate = (day: string) => ({ day, date: DateTime.fromISO(day, { zone: 'utc' }) })
    const targets = [...free.keys()].map(toDate)
    const candidates = [...old.keys()].map(toDate).flatMap((first) => {
      const length = first.date.plus(span).toMillis() - first.date.toMillis()
      return targets.flatMap((second) => {
        const difference = second.date.toMillis() - first.date.toMillis()
        const distance = Math.abs(difference)
        const close =
          interval === 1
            ? distance <= length && first.date.hasSame(second.date, unit)
            : distance <= length / 2
        if (!close) return []
        return [{ from: first.day, to: second.day, distance, against: difference * direction < 0 }]
      })
    })
    candidates.sort((a, b) => a.distance - b.distance || Number(a.against) - Number(b.against))
    for (const { from, to } of candidates) if (old.has(from) && free.has(to)) pair(from, to)
  }

  const times = new Set(recorded)
  return moves.filter(({ from, to }) => times.has(from) && from !== to)
}

/**
 * The database writes that make `moves`. `standaloneIds` has the transaction saved from each, or
 * nothing where there is none.
 */
export const getOccurrenceMoveUpdates = (
  { id, excludedOccurrences, occurrenceTransactions }: IRecurringTransaction,
  moves: OccurrenceMove[],
  standaloneIds: (string | undefined)[]
) => {
  const updates: Record<string, string | number | true | null> = {}
  // All removals come first, as one occurrence can take the time another had.
  for (const { from } of moves) {
    updates[getExclusionPath(id, from)] = null
    updates[getOccurrenceTransactionPath(id, from)] = null
  }
  moves.forEach(({ from, to }, index) => {
    const key = recurringOccurrenceKey(from)
    const standaloneId = standaloneIds[index]
    if (excludedOccurrences?.[key]) updates[getExclusionPath(id, to)] = true
    if (standaloneId) {
      updates[getOccurrenceTransactionPath(id, to)] = standaloneId
      // Older transactions only name their recurrence and time in their ID.
      updates[`${transactionPath(standaloneId)}/recurrenceId`] = id
      updates[`${transactionPath(standaloneId)}/occurrenceTimestamp`] = to
    } else if (occurrenceTransactions?.[key]) {
      updates[getOccurrenceTransactionPath(id, to)] = occurrenceTransactions[key]
    }
  })
  return updates
}
