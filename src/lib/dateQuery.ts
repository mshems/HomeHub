import { DateTime } from 'luxon'
import type { LocationQuery } from 'vue-router'

const readNumber = (value: LocationQuery[string], missing: number) => {
  if (!value) return missing
  return typeof value === 'string' && /^\d{1,4}$/.test(value) ? Number(value) : NaN
}

/** The month in the `m` and `y` query, or the current one if they do not name a month. */
export const getMonthQuery = ({ m, y }: LocationQuery, now = DateTime.now()) => {
  const month = readNumber(m, now.month)
  const year = readNumber(y, now.year)
  const valid = month >= 1 && month <= 12 && year >= 1970
  return valid ? { m: month, y: year } : { m: now.month, y: now.year }
}

/** The ISO date in the `d` query, or the start of the current week if it is not a date. */
export const getDayQuery = ({ d }: LocationQuery, now = DateTime.now()) => {
  const date = typeof d === 'string' ? DateTime.fromISO(d) : undefined
  return (date?.isValid ? date : now.startOf('week')).toISODate()!
}
