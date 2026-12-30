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
  /** Whether it goes from the past to a date still to come, which only a payment is kept for. */
  returns: boolean
}

const units = {
  [Frequency.YEARLY]: 'year',
  [Frequency.MONTHLY]: 'month',
  [Frequency.WEEKLY]: 'week',
  [Frequency.DAILY]: 'day'
} as const

const readSchedule = (recurrence: IRecurringTransaction) => {
  try {
    const { rule, zone } = getRule(recurrence)
    const { freq, interval } =
      rule instanceof RRule ? rule.options : { freq: undefined, interval: 1 }
    const unit = units[freq as keyof typeof units] as (typeof units)[keyof typeof units] | undefined
    return { unit, interval, zone, exact: repeatsWithinDay(rule) }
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

const withoutRecords = (recurrence: IRecurringTransaction) => ({
  ...recurrence,
  excludedOccurrences: undefined,
  occurrenceTransactions: undefined
})

/** What a change of schedule does to the occurrences of a recurrence. */
export interface OccurrenceChanges {
  moves: OccurrenceMove[]
  /** Past times that only the new schedule has, in Unix seconds, which are not to be generated. */
  skipped: number[]
}

/**
 * Where the past, confirmed and deleted occurrences of a recurrence go when its schedule changes.
 * Each keeps its day if that is still scheduled. Otherwise it takes the new date in the same month
 * (or week, or year), or for longer intervals the nearest one. A schedule that repeats at another
 * rate has no such counterparts, so only the days they share are matched. Any other date of the new
 * schedule before today is skipped, so that a change never adds to the past.
 */
export const getOccurrenceChanges = (
  original: IRecurringTransaction,
  updated: IRecurringTransaction,
  now = DateTime.now()
): OccurrenceChanges => {
  const after = readSchedule(updated)
  const unchanged = (['rrule', 'timestamp', 'timeZone', 'endDate'] as const).every(
    (field) => original[field] === updated[field]
  )
  if (!after || unchanged) return { moves: [], skipped: [] }

  // One that could not be read had no occurrences.
  const before = readSchedule(original)
  const recorded = getRecordedTimes(original)
  const times = new Set(recorded)
  const today = now.startOf('day').toSeconds()

  const { unit, interval } = after
  const span: DurationLikeObject = unit ? { [`${unit}s`]: interval } : { days: 1 }
  const start = DateTime.fromSeconds(Math.min(0, ...recorded)).minus(span)
  const end = DateTime.fromSeconds(Math.max(today, ...recorded)).plus(span)
  const generate = (recurrence: IRecurringTransaction) =>
    expandRecurringTransactions([withoutRecords(recurrence)], start, end).map(
      ({ timestamp }) => timestamp
    )

  // Several occurrences in a day are only told apart by their times.
  const exact = after.exact || !!before?.exact
  const slotOf = (timestamp: number, zone: typeof after.zone) =>
    exact ? String(timestamp) : DateTime.fromSeconds(timestamp, { zone }).toISODate()!
  const free = new Map(
    generate({ ...updated, endDate: undefined }).map((time) => [slotOf(time, after.zone), time])
  )
  // Every old date takes part, so that one that was not confirmed keeps its own place.
  const old = new Map<string, number>()
  if (before) {
    for (const time of [...generate({ ...original, endDate: undefined }), ...recorded]) {
      old.set(slotOf(time, before.zone), time)
    }
  }

  const moves: Omit<OccurrenceMove, 'returns'>[] = []
  const pair = (from: string, to: string) => {
    moves.push({ from: old.get(from)!, to: free.get(to)! })
    old.delete(from)
    free.delete(to)
  }
  for (const slot of [...old.keys()]) if (free.has(slot)) pair(slot, slot)

  if (!exact && unit && before?.unit === unit && before.interval === interval) {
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

  // An occurrence that was still to come, or that the series had ended before, is new to the past.
  const wasInPast = (time: number) =>
    times.has(time) ||
    (time < today && (original.endDate === undefined || time <= original.endDate))
  const isGenerated = (time: number) =>
    time < today && (updated.endDate === undefined || time <= updated.endDate)
  return {
    moves: moves
      .filter(({ from, to }) => times.has(from) && from !== to)
      .map(({ from, to }) => ({ from, to, returns: from < today && to >= today })),
    skipped: [
      ...moves.filter(({ from }) => !wasInPast(from)).map(({ to }) => to),
      ...free.values()
    ].filter(isGenerated)
  }
}

/**
 * The database writes that make these changes. `standaloneIds` has the transaction saved from each
 * of the moves, or nothing where there is none.
 */
export const getOccurrenceChangeUpdates = (
  { id, excludedOccurrences, occurrenceTransactions }: IRecurringTransaction,
  { moves, skipped }: OccurrenceChanges,
  standaloneIds: (string | undefined)[]
) => {
  // A past date that was deleted or skipped does not hide one still to come.
  const kept = moves
    .map((move, index) => ({ ...move, standaloneId: standaloneIds[index] }))
    .filter(({ returns, standaloneId }) => !returns || standaloneId)
  const updates: Record<string, string | number | true | null> = {}
  // All removals come first, as one occurrence can take the time another had.
  for (const { from } of kept) {
    updates[getExclusionPath(id, from)] = null
    updates[getOccurrenceTransactionPath(id, from)] = null
  }
  for (const time of skipped) updates[getExclusionPath(id, time)] = true
  for (const { from, to, standaloneId } of kept) {
    const key = recurringOccurrenceKey(from)
    if (excludedOccurrences?.[key]) updates[getExclusionPath(id, to)] = true
    if (standaloneId) {
      updates[getOccurrenceTransactionPath(id, to)] = standaloneId
      // Older transactions only name their recurrence and time in their ID.
      updates[`${transactionPath(standaloneId)}/recurrenceId`] = id
      updates[`${transactionPath(standaloneId)}/occurrenceTimestamp`] = to
    } else if (occurrenceTransactions?.[key]) {
      updates[getOccurrenceTransactionPath(id, to)] = occurrenceTransactions[key]
    }
  }
  return updates
}
