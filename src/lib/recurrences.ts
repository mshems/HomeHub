import { DateTime } from 'luxon'
import { rrulestr } from 'rrule'

import type { IRecurringTransaction, ITransaction } from '@/lib/models'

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

const getRule = (transaction: IRecurringTransaction) => {
  const explicitStart = /(?:^|\s)DTSTART(?:;TZID=([^:;=\s]+))?[:=](\d{8}(?:T\d{6})?)(Z)?/i.exec(
    transaction.rrule
  )
  const zone = explicitStart?.[1] || (explicitStart?.[3] ? 'utc' : DateTime.local().zone)
  if (typeof zone === 'string' && !DateTime.local().setZone(zone).isValid) {
    throw new Error(`Invalid recurrence timezone: ${zone}`)
  }
  const start = DateTime.fromSeconds(transaction.timestamp, { zone })
  const rule = transaction.rrule
    .replace(/(^|\s)(DTSTART(?:;TZID=[^:;=\s]+)?)=/gi, '$1$2:')
    .replace(/(DTSTART);TZID=[^:;=\s]+/gi, '$1')
    .replace(/(UNTIL=)(\d{8})(?=;|$|\s)/gi, '$1$2T235959')
    .replace(/(UNTIL=)(\d{8}T\d{6})Z(?=;|$|\s)/gi, (_match, prefix: string, value: string) => {
      const until = DateTime.fromFormat(value, "yyyyMMdd'T'HHmmss", { zone: 'utc' }).setZone(zone)
      return prefix + until.toFormat("yyyyMMdd'T'HHmmss")
    })
  // Treat dates as wall time in the rule's timezone so a monthly expense stays on the same day across DST.
  return {
    rule: rrulestr(rule, explicitStart ? undefined : { dtstart: toRuleDate(start) }),
    zone
  }
}

export const recurringTransactionId = (recurrenceId: string, timestamp: number) =>
  `recurrence:${encodeURIComponent(recurrenceId)}:${timestamp}`

export const parseRecurringTransactionId = (id: string) => {
  if (!id.startsWith('recurrence:')) return undefined
  const separator = id.lastIndexOf(':')
  const recurrenceId = id.slice('recurrence:'.length, separator)
  const timestamp = Number(id.slice(separator + 1))
  if (!recurrenceId || !Number.isFinite(timestamp)) return undefined
  return { recurrenceId: decodeURIComponent(recurrenceId), timestamp }
}

export const recurringOccurrenceKey = (timestamp: number) => String(Math.round(timestamp * 1000))

export const standaloneRecurringTransactionId = (recurrenceId: string, timestamp: number) =>
  `recurring-${encodeURIComponent(recurrenceId)}-${recurringOccurrenceKey(timestamp)}`

const occurrence = (transaction: IRecurringTransaction, timestamp: number): ITransaction => {
  return {
    id: recurringTransactionId(transaction.id, timestamp),
    amount: transaction.amount,
    category: transaction.category,
    name: transaction.name,
    notes: transaction.notes,
    paid_by: transaction.paid_by,
    timestamp
  }
}

export const expandRecurringTransactions = (
  transactions: IRecurringTransaction[],
  start: DateTime,
  end: DateTime
) => {
  if (start > end) return []
  return transactions.flatMap((transaction) => {
    const { rule, zone } = getRule(transaction)
    return rule
      .between(toRuleDate(start.setZone(zone)), toRuleDate(end.setZone(zone)), true)
      .map((date) => fromRuleDate(date, zone).toSeconds())
      .filter((timestamp) => !transaction.excludedOccurrences?.[recurringOccurrenceKey(timestamp)])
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

export const getRecurringOccurrenceUpdates = (
  recurrenceId: string,
  timestamp: number,
  transaction: Omit<ITransaction, 'id'>
) => ({
  [`data/finance/transactions/${standaloneRecurringTransactionId(recurrenceId, timestamp)}`]:
    transaction,
  [`data/finance/recurrences/${recurrenceId}/excludedOccurrences/${recurringOccurrenceKey(timestamp)}`]:
    true
})
