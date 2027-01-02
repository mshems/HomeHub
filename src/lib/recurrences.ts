import { DateTime } from 'luxon'
import { Frequency, RRule, RRuleSet, rrulestr, type Weekday } from 'rrule'

import { getTransactionAmount } from '@/lib/balance'
import type { IRecurringOccurrence, IRecurringTransaction, ITransaction } from '@/lib/models'

export const RECURRENCES = 'data/finance/recurrences'
export const TRANSACTIONS = 'data/finance/transactions'

export const recurrencePath = (id: string) => `${RECURRENCES}/${id}`
export const transactionPath = (id: string) => `${TRANSACTIONS}/${id}`

/** Identifies one occurrence: its recurrence, and when it was originally scheduled. */
export interface OccurrenceReference {
  recurrenceId: string
  timestamp: number
}

export type RecurrenceFrequency = 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY'
export type RecurrenceWeekday = 'MO' | 'TU' | 'WE' | 'TH' | 'FR' | 'SA' | 'SU'
export type RecurrenceStatus = 'active' | 'inactive'

export interface RecurrenceSettings {
  frequency: RecurrenceFrequency
  interval: string
  weekdays: RecurrenceWeekday[]
  monthlyDay: 'date' | 'last'
  end: 'never' | 'date' | 'count'
  until: string
  count: string
}

export const recurrenceWeekdays: { value: RecurrenceWeekday; label: string }[] = [
  { value: 'MO', label: 'Mon' },
  { value: 'TU', label: 'Tue' },
  { value: 'WE', label: 'Wed' },
  { value: 'TH', label: 'Thu' },
  { value: 'FR', label: 'Fri' },
  { value: 'SA', label: 'Sat' },
  { value: 'SU', label: 'Sun' }
]

const units: Record<RecurrenceFrequency, string> = {
  DAILY: 'day',
  WEEKLY: 'week',
  MONTHLY: 'month',
  YEARLY: 'year'
}

/** The settings of the editor in words, such as "every 2 weeks on Mon, Thu". */
export const describeRecurrence = (settings: RecurrenceSettings) => {
  const unit = units[settings.frequency]
  const interval = positiveInteger(settings.interval) ?? 1
  const parts = [interval > 1 ? `every ${interval} ${unit}s` : `every ${unit}`]
  if (settings.frequency === 'WEEKLY' && settings.weekdays.length) {
    const days = recurrenceWeekdays
      .filter(({ value }) => settings.weekdays.includes(value))
      .map(({ label }) => label)
    parts.push(`on ${days.join(', ')}`)
  }
  if (settings.frequency === 'MONTHLY') {
    parts.push(settings.monthlyDay === 'last' ? 'on the last day' : 'on the same date')
  }
  const until = settings.end === 'date' ? DateTime.fromISO(settings.until) : undefined
  if (until?.isValid) parts.push(`until ${until.toFormat('MMM d, yyyy')}`)
  const count = settings.end === 'count' ? positiveInteger(settings.count) : undefined
  if (count) parts.push(count === 1 ? 'once' : `${count} times`)
  return parts.join(' ')
}

const positiveInteger = (value: string) => {
  if (!/^\d+$/.test(value)) return undefined
  const number = Number(value)
  return Number.isSafeInteger(number) && number > 0 ? number : undefined
}

export const buildRecurrenceRule = (settings: RecurrenceSettings, timestamp: number) => {
  const frequencies: RecurrenceFrequency[] = ['DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY']
  if (!frequencies.includes(settings.frequency)) throw new Error('Choose a repeat frequency')
  const interval = positiveInteger(settings.interval)
  if (!interval) throw new Error('Repeat interval must be a positive whole number')

  const parts = [`FREQ=${settings.frequency}`]
  if (interval > 1) parts.push(`INTERVAL=${interval}`)

  if (settings.frequency === 'WEEKLY' && settings.weekdays.length) {
    const weekdays = recurrenceWeekdays.filter((day) => settings.weekdays.includes(day.value))
    if (weekdays.length !== new Set(settings.weekdays).size) {
      throw new Error('Choose valid weekdays')
    }
    parts.push(`BYDAY=${weekdays.map((day) => day.value).join(',')}`)
  }
  if (settings.frequency === 'MONTHLY' && settings.monthlyDay === 'last') {
    parts.push('BYMONTHDAY=-1')
  }

  if (settings.end === 'count') {
    const count = positiveInteger(settings.count)
    if (!count) throw new Error('Number of occurrences must be a positive whole number')
    parts.push(`COUNT=${count}`)
  } else if (settings.end === 'date') {
    const until = DateTime.fromISO(settings.until)
    if (!until.isValid) throw new Error('Choose an end date')
    if (until.startOf('day') < DateTime.fromSeconds(timestamp).startOf('day')) {
      throw new Error('End date cannot be before the start date')
    }
    parts.push(`UNTIL=${until.toFormat('yyyyMMdd')}`)
  }

  return parts.join(';')
}

const toRecurringTransaction = (
  { amount, category, name, notes, paid_by, timestamp }: Omit<ITransaction, 'id'>,
  rrule: string,
  endDate?: number,
  timeZone?: string
): Omit<IRecurringTransaction, 'id'> => ({
  amount,
  category,
  name,
  notes,
  paid_by,
  timestamp,
  rrule,
  ...(endDate !== undefined ? { endDate } : {}),
  ...(timeZone !== undefined ? { timeZone } : {})
})

export const buildRecurringTransaction = (
  transaction: Omit<ITransaction, 'id'>,
  settings: RecurrenceSettings,
  customRule?: string
): Omit<IRecurringTransaction, 'id'> => {
  const timeZone = DateTime.local().zoneName
  if (customRule !== undefined) {
    const written = customRule.trim()
    if (!written) throw new Error('Enter a recurrence rule')
    // A start written in the rule follows the chosen date, as it does when a series is moved.
    const rrule = updateRecurrenceStart(written, transaction.timestamp, timeZone)
    const recurring = toRecurringTransaction(transaction, rrule, undefined, timeZone)
    getRule({ ...recurring, id: '' })
    return recurring
  }
  const rrule = buildRecurrenceRule(settings, transaction.timestamp)
  const endDate =
    settings.end === 'date' ? DateTime.fromISO(settings.until).endOf('day').toSeconds() : undefined
  return toRecurringTransaction(transaction, rrule, endDate, timeZone)
}

const recurrenceSettingsEqual = (first: RecurrenceSettings, second: RecurrenceSettings) =>
  first.frequency === second.frequency &&
  first.interval === second.interval &&
  first.monthlyDay === second.monthlyDay &&
  first.end === second.end &&
  (first.frequency !== 'WEEKLY' ||
    [...first.weekdays].sort().join(',') === [...second.weekdays].sort().join(',')) &&
  (first.end !== 'count' || first.count === second.count) &&
  (first.end !== 'date' || first.until === second.until)

const defaultRecurrenceSettings = (): RecurrenceSettings => ({
  frequency: 'MONTHLY',
  interval: '1',
  weekdays: [],
  monthlyDay: 'date',
  end: 'never',
  until: '',
  count: ''
})

export const getRecurrenceEditorState = (transaction: IRecurringTransaction) => {
  const settings = defaultRecurrenceSettings()
  const parsed = readRule(transaction)
  // An unreadable rule is shown as it is, so that it can be corrected.
  if (!parsed || !(parsed.rule instanceof RRule)) return { settings, custom: true }
  const { rule, zone } = parsed

  const options = rule.origOptions
  const frequencies: Partial<Record<Frequency, RecurrenceFrequency>> = {
    [Frequency.DAILY]: 'DAILY',
    [Frequency.WEEKLY]: 'WEEKLY',
    [Frequency.MONTHLY]: 'MONTHLY',
    [Frequency.YEARLY]: 'YEARLY'
  }
  const frequency = options.freq === undefined ? undefined : frequencies[options.freq]
  if (!frequency) return { settings, custom: true }
  settings.frequency = frequency
  settings.interval = String(options.interval ?? 1)

  const unsupported = [
    options.bysetpos,
    options.bymonth,
    options.byeaster,
    options.byyearday,
    options.byweekno,
    options.byhour,
    options.byminute,
    options.bysecond,
    options.bynmonthday,
    options.bynweekday
  ].some((value) => value !== undefined && value !== null)
  if (unsupported) return { settings, custom: true }

  if (options.byweekday !== undefined && options.byweekday !== null) {
    const values = Array.isArray(options.byweekday) ? options.byweekday : [options.byweekday]
    const days = values.map((day: Weekday | number | string) => {
      if (typeof day === 'number') return recurrenceWeekdays[day]?.value
      if (typeof day === 'string')
        return recurrenceWeekdays.find((item) => item.value === day)?.value
      return day.n === undefined || day.n === null
        ? recurrenceWeekdays[day.weekday]?.value
        : undefined
    })
    if (frequency !== 'WEEKLY' || days.some((day) => !day)) return { settings, custom: true }
    settings.weekdays = days.filter((day): day is RecurrenceWeekday => !!day)
  }

  if (options.bymonthday !== undefined && options.bymonthday !== null) {
    const days = Array.isArray(options.bymonthday) ? options.bymonthday : [options.bymonthday]
    if (frequency !== 'MONTHLY' || days.length !== 1) return { settings, custom: true }
    if (days[0] === -1) settings.monthlyDay = 'last'
    else if (days[0] !== DateTime.fromSeconds(transaction.timestamp, { zone }).day) {
      return { settings, custom: true }
    }
  }

  if (options.count !== undefined && options.count !== null) {
    settings.end = 'count'
    settings.count = String(options.count)
  }
  if (transaction.endDate !== undefined) {
    if (settings.end === 'count') return { settings, custom: true }
    settings.end = 'date'
    settings.until = DateTime.fromSeconds(transaction.endDate).toISODate() ?? ''
  } else if (options.until) {
    if (settings.end === 'count') return { settings, custom: true }
    settings.end = 'date'
    settings.until = fromRuleDate(options.until, zone).toISODate() ?? ''
  }
  return { settings, custom: false }
}

const updateRecurrenceStart = (rrule: string, timestamp: number, timeZone?: string) =>
  rrule.replace(
    /(^|[\s;])(DTSTART(?:;TZID=([^:;=\s]+))?[:=])(\d{8})(T\d{6})?(Z)?/gi,
    (
      _match,
      prefix: string,
      property: string,
      timezone: string | undefined,
      date: string,
      time: string | undefined,
      utc: string | undefined
    ) => {
      const zone = timezone || (utc ? 'utc' : timeZone || DateTime.local().zone)
      const start = DateTime.fromSeconds(timestamp, { zone })
      return `${prefix}${property}${start.toFormat(time ? "yyyyMMdd'T'HHmmss" : 'yyyyMMdd')}${utc ?? ''}`
    }
  )

export const getRecurringTransactionEdit = (
  original: IRecurringTransaction,
  transaction: Omit<ITransaction, 'id'>,
  settings: RecurrenceSettings,
  customRule?: string
): Omit<IRecurringTransaction, 'id'> => {
  const previous = getRecurrenceEditorState(original)
  let rrule = original.rrule
  let endDate = original.endDate
  if (customRule !== undefined) {
    rrule = customRule.trim()
    if (!rrule) throw new Error('Enter a recurrence rule')
    if (rrule === original.rrule?.trim()) rrule = original.rrule
    getRule({ ...original, rrule })
  } else if (previous.custom || !recurrenceSettingsEqual(previous.settings, settings)) {
    const updated = buildRecurringTransaction(transaction, settings)
    rrule = updated.rrule
    endDate =
      original.endDate !== undefined &&
      previous.settings.end === 'date' &&
      settings.end === 'date' &&
      previous.settings.until === settings.until
        ? original.endDate
        : updated.endDate
    const start = /(?:^|\s)DTSTART(?:;TZID=[^:;=\s]+)?[:=]\d{8}(?:T\d{6})?Z?/i.exec(
      original.rrule
    )?.[0]
    if (start) rrule = `${start.trim()}\nRRULE:${rrule}`
  }
  const moved = transaction.timestamp !== original.timestamp
  // A date is chosen in the viewer's timezone. Other changes keep the one the dates are already in.
  const local = DateTime.local().zoneName
  const timeZone = moved
    ? local
    : (original.timeZone ?? (rrule !== original.rrule ? local : undefined))
  if (moved) rrule = updateRecurrenceStart(rrule, transaction.timestamp, timeZone)
  return toRecurringTransaction(transaction, rrule, endDate, timeZone)
}

export const getRecurringTransactionCreationUpdates = (
  id: string,
  transaction: Omit<IRecurringTransaction, 'id'>,
  replaceTransaction = false
) => ({
  [recurrencePath(id)]: transaction,
  ...(replaceTransaction ? { [transactionPath(id)]: null } : {})
})

const toRuleDate = (date: DateTime) => {
  const result = new Date(0)
  result.setUTCFullYear(date.year, date.month - 1, date.day)
  result.setUTCHours(date.hour, date.minute, date.second, date.millisecond)
  return result
}

const fromRuleDate = (date: Date, zone: string | DateTime['zone']) =>
  DateTime.fromObject(
    {
      year: date.getUTCFullYear(),
      month: date.getUTCMonth() + 1,
      day: date.getUTCDate(),
      hour: date.getUTCHours(),
      minute: date.getUTCMinutes(),
      second: date.getUTCSeconds(),
      millisecond: date.getUTCMilliseconds()
    },
    { zone }
  )

/** Throws if the rule, its timezone, or its start cannot be read. */
export const getRule = (transaction: IRecurringTransaction) => {
  if (!transaction.rrule) throw new Error('Missing recurrence rule')
  const explicitStart = /(?:^|\s)DTSTART(?:;TZID=([^:;=\s]+))?[:=](\d{8}(?:T\d{6})?)(Z)?/i.exec(
    transaction.rrule
  )
  const zone =
    explicitStart?.[1] ||
    (explicitStart?.[3] ? 'utc' : transaction.timeZone || DateTime.local().zone)
  if (typeof zone === 'string' && !DateTime.local().setZone(zone).isValid) {
    throw new Error(`Invalid recurrence timezone: ${zone}`)
  }
  const start = DateTime.fromSeconds(transaction.timestamp, { zone })
  if (!start.isValid) throw new Error('Invalid recurrence start')
  const dateOnlyUntil = /(?:^|[;\s])UNTIL=(\d{8})(?=;|$|\s)/i.exec(transaction.rrule)?.[1]
  const rule = transaction.rrule
    .replace(/(^|\s)(DTSTART(?:;TZID=[^:;=\s]+)?)=/gi, '$1$2:')
    .replace(/(DTSTART);TZID=[^:;=\s]+/gi, '$1')
    .replace(/(UNTIL=)(\d{8})(?=;|$|\s)/gi, '$1$2T235959')
    .replace(/(UNTIL=)(\d{8}T\d{6})Z(?=;|$|\s)/gi, (_match, prefix: string, value: string) => {
      const until = DateTime.fromFormat(value, "yyyyMMdd'T'HHmmss", { zone: 'utc' }).setZone(zone)
      return prefix + until.toFormat("yyyyMMdd'T'HHmmss")
    })
  const parsed = rrulestr(rule, explicitStart ? undefined : { dtstart: toRuleDate(start) })
  if (dateOnlyUntil && parsed instanceof RRule) {
    parsed.options.until = toRuleDate(DateTime.fromFormat(dateOnlyUntil, 'yyyyMMdd').endOf('day'))
  }
  // Treat dates as wall time in the rule's timezone so a monthly expense stays on the same day across DST.
  return {
    rule: parsed,
    zone
  }
}

const readRule = (transaction: IRecurringTransaction) => {
  try {
    return getRule(transaction)
  } catch {
    return undefined
  }
}

/** Whether the schedule can be read. One that cannot has no occurrences until it is corrected. */
export const isRecurrenceReadable = (transaction: IRecurringTransaction) => !!readRule(transaction)

/** The schedule in words, if it can be read. */
export const getRecurringTransactionRuleText = (transaction: IRecurringTransaction) =>
  readRule(transaction)?.rule.toText()

/** Less than half a day, even one shortened by daylight saving, so that only one day can match. */
const OCCURRENCE_TOLERANCE = 11 * 60 * 60 * 1000

/** Whether a rule can have several occurrences in a day, which only their exact times tell apart. */
export const repeatsWithinDay = (rule: RRule | RRuleSet) =>
  rule instanceof RRuleSet ||
  rule.options.freq > Frequency.DAILY ||
  [rule.options.byhour, rule.options.byminute, rule.options.bysecond].some(
    (values) => Array.isArray(values) && values.length > 1
  )

type OccurrenceRecords = Pick<
  IRecurringTransaction,
  'excludedOccurrences' | 'occurrenceTransactions'
>

/**
 * Finds the time under which an occurrence was confirmed or deleted. It can be some hours off, as
 * rules saved without a timezone follow the viewer's, whose daylight saving may differ.
 */
const createRecordFinder = (
  { excludedOccurrences, occurrenceTransactions }: OccurrenceRecords,
  rule: RRule | RRuleSet | undefined
) => {
  const keys = new Set([
    ...Object.keys(excludedOccurrences ?? {}),
    ...Object.keys(occurrenceTransactions ?? {})
  ])
  const times = rule && !repeatsWithinDay(rule) ? [...keys].map(Number) : []
  return (timestamp: number): number | undefined => {
    const key = recurringOccurrenceKey(timestamp)
    if (keys.has(key)) return timestamp
    let nearest: number | undefined
    let distance = OCCURRENCE_TOLERANCE
    for (const time of times) {
      const difference = Math.abs(time - Number(key))
      if (difference > distance) continue
      nearest = time
      distance = difference
    }
    return nearest === undefined ? undefined : nearest / 1000
  }
}

/** The time under which an occurrence was confirmed or deleted, if it was. */
export const getRecordedOccurrenceTimestamp = (
  recurrence: IRecurringTransaction,
  timestamp: number
) => createRecordFinder(recurrence, readRule(recurrence)?.rule)(timestamp)

/** The time a rule now gives the occurrence recorded at `timestamp`, confirmed or not. */
export const getScheduledOccurrenceTimestamp = (
  recurrence: IRecurringTransaction,
  timestamp: number
) => {
  const parsed = readRule(recurrence)
  if (!parsed) return undefined
  const tolerance = repeatsWithinDay(parsed.rule) ? 0 : OCCURRENCE_TOLERANCE / 1000
  const times = expandRecurringTransactions(
    [{ ...recurrence, excludedOccurrences: undefined, occurrenceTransactions: undefined }],
    DateTime.fromSeconds(timestamp - tolerance),
    DateTime.fromSeconds(timestamp + tolerance)
  ).map((occurrence) => occurrence.timestamp)
  const distance = (time: number) => Math.abs(time - timestamp)
  return times.sort((a, b) => distance(a) - distance(b))[0]
}

export const isRecurringTransactionActive = (
  transaction: IRecurringTransaction,
  now = DateTime.now()
) => {
  if (transaction.endDate != null && transaction.endDate <= now.toSeconds()) return false

  const parsed = readRule(transaction)
  // Listed with the active ones, where it will be noticed and corrected.
  if (!parsed) return true
  const { rule, zone } = parsed
  if (rule instanceof RRuleSet) {
    if (
      !rule.exrules().length &&
      rule.rrules().some((item) => !item.options.count && !item.options.until)
    ) {
      return true
    }
  } else if (!rule.options.count && !rule.options.until) {
    return true
  }

  const next = rule.after(toRuleDate(now.setZone(zone)), false)
  return next !== null
}

export const filterRecurringTransactions = (
  transactions: IRecurringTransaction[],
  status: RecurrenceStatus | 'all' = 'active',
  now = DateTime.now(),
  categories?: string[]
) => {
  if (status === 'all' && !categories?.length) return transactions
  return transactions.filter(
    (transaction) =>
      (!categories?.length || categories.includes(transaction.category)) &&
      (status === 'all' || isRecurringTransactionActive(transaction, now) === (status === 'active'))
  )
}

const isExcluded = ({ excludedOccurrences }: IRecurringTransaction, recorded: number | undefined) =>
  recorded !== undefined && !!excludedOccurrences?.[recurringOccurrenceKey(recorded)]

// Today's occurrence stays upcoming all day, since only dates are shown.
export const getNextOccurrenceTimestamp = (
  transaction: IRecurringTransaction,
  now = DateTime.now()
) => {
  const parsed = readRule(transaction)
  if (!parsed || !isRecurringTransactionActive(transaction, now)) return undefined
  const { rule, zone } = parsed
  const findRecord = createRecordFinder(transaction, rule)
  let date = rule.after(toRuleDate(now.startOf('day').setZone(zone)), true)
  while (date) {
    const timestamp = fromRuleDate(date, zone).toSeconds()
    if (transaction.endDate != null && timestamp > transaction.endDate) return undefined
    if (!isExcluded(transaction, findRecord(timestamp))) return timestamp
    date = rule.after(date)
  }
  return undefined
}

/** Soonest first; recurrences with nothing upcoming keep their order at the end. */
export const sortRecurringTransactionsByNextOccurrence = (
  transactions: IRecurringTransaction[],
  now = DateTime.now()
) =>
  transactions
    .map((transaction) => ({
      transaction,
      next: getNextOccurrenceTimestamp(transaction, now) ?? Number.MAX_VALUE
    }))
    .sort((first, second) => first.next - second.next)
    .map(({ transaction }) => transaction)

export const getRecurringTransactionEndUpdates = (
  recurrenceId: string,
  endDate: number,
  existingEndDate?: number
) => {
  if (existingEndDate !== undefined && existingEndDate <= endDate) return undefined
  return { [`${recurrencePath(recurrenceId)}/endDate`]: endDate }
}

export const recurringTransactionId = (recurrenceId: string, timestamp: number) =>
  `recurrence:${encodeURIComponent(recurrenceId)}:${timestamp}`

export const parseRecurringTransactionId = (
  id: string | null | undefined
): OccurrenceReference | undefined => {
  if (!id?.startsWith('recurrence:')) return undefined
  const separator = id.lastIndexOf(':')
  const recurrenceId = id.slice('recurrence:'.length, separator)
  const timestamp = Number(id.slice(separator + 1))
  if (!recurrenceId || !Number.isFinite(timestamp)) return undefined
  return { recurrenceId: decodeURIComponent(recurrenceId), timestamp }
}

export const isUnconfirmedRecurringOccurrence = (
  transaction: Pick<ITransaction, 'id' | 'confirmed'>
) => !!parseRecurringTransactionId(transaction.id) && transaction.confirmed !== true

export const recurringOccurrenceKey = (timestamp: number) => String(Math.round(timestamp * 1000))

// Standalone occurrences saved without `recurrenceId` encode their parent in the transaction ID.
export const legacyStandaloneRecurringTransactionPrefix = (recurrenceId: string) =>
  `recurring-${encodeURIComponent(recurrenceId)}-`
export const legacyStandaloneRecurringTransactionId = (recurrenceId: string, timestamp: number) =>
  `${legacyStandaloneRecurringTransactionPrefix(recurrenceId)}${recurringOccurrenceKey(timestamp)}`

export const parseLegacyStandaloneRecurringTransactionId = (id: string | null | undefined) => {
  const matches = [id?.match(/^recurring-(.+?)-(-?\d+)$/), id?.match(/^recurring-(.+)-(\d+)$/)]
  for (const match of matches) {
    if (!match) continue
    const key = Number(match[2])
    if (!Number.isSafeInteger(key)) continue
    try {
      const recurrenceId = decodeURIComponent(match[1])
      const timestamp = key / 1000
      if (legacyStandaloneRecurringTransactionId(recurrenceId, timestamp) === id) {
        return { recurrenceId, timestamp }
      }
    } catch (error) {
      if (!(error instanceof URIError)) throw error
    }
  }
  return undefined
}

export const legacyStandaloneRecurringTransactionCandidates = (id: string) => {
  const occurrence = parseLegacyStandaloneRecurringTransactionId(id)
  if (!occurrence) return []
  if (occurrence.timestamp >= 0) return [occurrence]
  // A trailing hyphen in the recurrence ID and a negative timestamp produce the same suffix.
  return [
    { recurrenceId: `${occurrence.recurrenceId}-`, timestamp: -occurrence.timestamp },
    occurrence
  ]
}

/** Parent references of a standalone occurrence. Only ambiguous legacy IDs yield more than one. */
export const getOccurrenceReferences = (
  transaction: Pick<ITransaction, 'id' | 'recurrenceId' | 'occurrenceTimestamp'>
) => {
  const { id, recurrenceId, occurrenceTimestamp } = transaction
  if (recurrenceId && occurrenceTimestamp !== undefined) {
    return [{ recurrenceId, timestamp: occurrenceTimestamp }]
  }
  return legacyStandaloneRecurringTransactionCandidates(id)
}

export const isRecurringOccurrence = (
  transaction: Pick<ITransaction, 'id' | 'recurrenceId' | 'occurrenceTimestamp'>
) =>
  !!parseRecurringTransactionId(transaction.id) || getOccurrenceReferences(transaction).length > 0

export const getExclusionPath = (recurrenceId: string, timestamp: number) =>
  `${recurrencePath(recurrenceId)}/excludedOccurrences/${recurringOccurrenceKey(timestamp)}`

export const getOccurrenceTransactionPath = (recurrenceId: string, timestamp: number) =>
  `${recurrencePath(recurrenceId)}/occurrenceTransactions/${recurringOccurrenceKey(timestamp)}`

export const getStandaloneOccurrenceId = (
  recurrence: IRecurringTransaction | null | undefined,
  { recurrenceId, timestamp }: OccurrenceReference
) => {
  const recorded =
    (recurrence && getRecordedOccurrenceTimestamp(recurrence, timestamp)) ?? timestamp
  return (
    recurrence?.occurrenceTransactions?.[recurringOccurrenceKey(recorded)] ??
    legacyStandaloneRecurringTransactionId(recurrenceId, recorded)
  )
}

const occurrence = (
  transaction: IRecurringTransaction,
  timestamp: number
): IRecurringOccurrence => {
  return {
    id: recurringTransactionId(transaction.id, timestamp),
    amount: getTransactionAmount(transaction.amount),
    category: transaction.category,
    name: transaction.name,
    notes: transaction.notes,
    paid_by: transaction.paid_by,
    timestamp,
    confirmed: false
  }
}

/** Occurrences from `start` to `end`. Recurrences that cannot be read are left out. */
export const expandRecurringTransactions = (
  transactions: IRecurringTransaction[],
  start: DateTime,
  end: DateTime
) => {
  if (start > end) return []
  return transactions.flatMap((transaction) => {
    const parsed = readRule(transaction)
    if (!parsed) return []
    const { rule, zone } = parsed
    const findRecord = createRecordFinder(transaction, rule)
    const endDate =
      transaction.endDate !== undefined ? DateTime.fromSeconds(transaction.endDate) : undefined
    const windowEnd = endDate && endDate < end ? endDate : end
    if (start > windowEnd) return []
    return rule
      .between(toRuleDate(start.setZone(zone)), toRuleDate(windowEnd.setZone(zone)), true)
      .map((date) => fromRuleDate(date, zone).toSeconds())
      .filter((timestamp) => !isExcluded(transaction, findRecord(timestamp)))
      .filter((timestamp) => !endDate || timestamp <= endDate.toSeconds())
      .map((timestamp) => occurrence(transaction, timestamp))
  })
}

export const getRecurringTransactionOccurrence = (
  transaction: IRecurringTransaction,
  timestamp: number
) => {
  const date = DateTime.fromSeconds(timestamp)
  return expandRecurringTransactions([transaction], date, date)[0]
}

export const resolveRecurringTransactionOccurrence = (
  occurrence: OccurrenceReference,
  recurrence: IRecurringTransaction | null | undefined,
  standalone: ITransaction | null | undefined
): ITransaction | undefined => {
  if (standalone) {
    // VueFire's `id` is non-enumerable, so spreading alone would drop it.
    return { ...standalone, id: standalone.id, confirmed: true }
  }
  return recurrence
    ? getRecurringTransactionOccurrence(recurrence, occurrence.timestamp)
    : undefined
}

export const getRecurringOccurrenceUpdates = (
  recurrenceId: string,
  timestamp: number,
  transactionId: string,
  transaction: Omit<ITransaction, 'id'>
) => {
  const { amount, category, name, notes, paid_by, timestamp: transactionTimestamp } = transaction
  // The database rejects undefined values.
  const fields = Object.fromEntries(
    Object.entries({ amount, category, name, notes, paid_by }).filter(
      ([, value]) => value !== undefined
    )
  )
  return {
    [transactionPath(transactionId)]: {
      ...fields,
      timestamp: transactionTimestamp,
      confirmed: true,
      recurrenceId,
      occurrenceTimestamp: timestamp
    },
    [getExclusionPath(recurrenceId, timestamp)]: true,
    [getOccurrenceTransactionPath(recurrenceId, timestamp)]: transactionId
  }
}

export const getRecurringOccurrenceDeletionUpdates = (recurrenceId: string, timestamp: number) => ({
  [getExclusionPath(recurrenceId, timestamp)]: true
})

export const getRecurringOccurrenceUnconfirmationUpdates = (
  recurrenceId: string,
  timestamp: number,
  transactionId: string
) => ({
  [transactionPath(transactionId)]: null,
  [getExclusionPath(recurrenceId, timestamp)]: null,
  [getOccurrenceTransactionPath(recurrenceId, timestamp)]: null
})
