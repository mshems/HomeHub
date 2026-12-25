import { DateTime } from 'luxon'
import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { createServer } from 'vite'

const server = await createServer({
  server: { middlewareMode: true, watch: null, hmr: false },
  ssr: { noExternal: ['rrule'] },
  logLevel: 'error',
  appType: 'custom'
})
after(() => server.close())

const {
  expandRecurringTransactions,
  getRecurringOccurrenceUpdates,
  getRecurringTransactionOccurrence,
  parseRecurringTransactionId,
  recurringOccurrenceKey,
  recurringTransactionId,
  standaloneRecurringTransactionId
} = await server.ssrLoadModule('/src/lib/recurrences.ts')

const date = (year, month, day, hour = 12, minute = 0, second = 0, millisecond = 0) =>
  DateTime.fromObject({ year, month, day, hour, minute, second, millisecond })

const transaction = (overrides = {}) => ({
  id: 'rent',
  amount: -1250,
  category: 'housing',
  name: 'Rent',
  notes: 'Monthly rent',
  paid_by: 'joint-account',
  timestamp: date(2024, 1, 15).toSeconds(),
  rrule: 'FREQ=MONTHLY',
  ...overrides
})

const expand = (recurrences, start, end) => expandRecurringTransactions(recurrences, start, end)

test('expands recurring transactions only for the requested window', () => {
  const recurring = transaction()
  const start = date(2024, 2, 1, 0)
  const end = date(2024, 4, 30, 23, 59, 59, 999)
  assert.deepEqual(
    expand([recurring], start, end),
    [2, 3, 4].map((month) => ({
      id: `recurrence:rent:${date(2024, month, 15).toSeconds()}`,
      amount: -1250,
      category: 'housing',
      name: 'Rent',
      notes: 'Monthly rent',
      paid_by: 'joint-account',
      timestamp: date(2024, month, 15).toSeconds()
    }))
  )
  assert.deepEqual(expand([], start, end), [])
  assert.deepEqual(expand([recurring], end, start), [])
})

test('includes the start and end of the window and excludes dates outside it', () => {
  const recurring = transaction({ rrule: 'RRULE:FREQ=DAILY;COUNT=4' })
  const start = date(2024, 1, 15)
  const end = date(2024, 1, 17)
  assert.deepEqual(
    expand([recurring], start, end).map((item) => item.timestamp),
    [start.toSeconds(), date(2024, 1, 16).toSeconds(), end.toSeconds()]
  )
  assert.deepEqual(
    expand([recurring], date(2024, 1, 17, 12, 0, 1), end.plus({ days: 3 })).map(
      (item) => item.timestamp
    ),
    [date(2024, 1, 18).toSeconds()]
  )
  assert.deepEqual(expand([recurring], date(2023, 12, 1), date(2023, 12, 31)), [])
})

test('respects count, intervals, weekdays, month ends and date-only until', () => {
  assert.equal(
    expand(
      [transaction({ rrule: 'FREQ=WEEKLY;INTERVAL=2;BYDAY=MO;COUNT=3' })],
      date(2024, 1, 1),
      date(2024, 3, 1)
    ).length,
    3
  )
  const monthly = transaction({
    timestamp: date(2024, 1, 31).toSeconds(),
    rrule: 'FREQ=MONTHLY;BYMONTHDAY=-1;UNTIL=20240331'
  })
  assert.deepEqual(
    expand([monthly], date(2024, 1, 1), date(2024, 5, 1)).map((item) =>
      DateTime.fromSeconds(item.timestamp).toISODate()
    ),
    ['2024-01-31', '2024-02-29', '2024-03-31']
  )
})

test('supports explicit DTSTART and keeps a stable occurrence ID for details', () => {
  const recurring = transaction({
    id: 'rent:home',
    timestamp: date(2024, 1, 1).toSeconds(),
    rrule: 'DTSTART:20240115T120000\nRRULE:FREQ=MONTHLY;COUNT=2'
  })
  const [first] = expand([recurring], date(2024, 1, 1), date(2024, 1, 31))
  assert.equal(first.timestamp, date(2024, 1, 15).toSeconds())
  assert.deepEqual(parseRecurringTransactionId(first.id), {
    recurrenceId: 'rent:home',
    timestamp: first.timestamp
  })
  assert.deepEqual(getRecurringTransactionOccurrence(recurring, first.timestamp), first)
  assert.equal(
    getRecurringTransactionOccurrence(recurring, date(2024, 1, 16).toSeconds()),
    undefined
  )
  assert.equal(parseRecurringTransactionId('ordinary-id'), undefined)
})

test('preserves local time and fractional seconds across daylight saving changes', () => {
  const recurring = transaction({
    timestamp: date(2024, 3, 1, 0, 30, 0, 125).toSeconds(),
    rrule: 'FREQ=MONTHLY'
  })
  const [first, second] = expand([recurring], date(2024, 3, 1, 0), date(2024, 4, 30, 23))
  assert.equal(first.timestamp, recurring.timestamp)
  assert.equal(DateTime.fromSeconds(second.timestamp).hour, 0)
  assert.equal(DateTime.fromSeconds(second.timestamp).minute, 30)
  assert.equal(DateTime.fromSeconds(second.timestamp).millisecond, 125)
})

test('honors explicit UTC and named timezones for DTSTART and UTC UNTIL', () => {
  const utc = transaction({
    timestamp: date(2024, 1, 1).toSeconds(),
    rrule: 'DTSTART:20240115T120000Z\nRRULE:FREQ=MONTHLY;COUNT=2'
  })
  assert.deepEqual(
    expand([utc], date(2024, 1, 1), date(2024, 3, 1)).map((item) => item.timestamp),
    [DateTime.utc(2024, 1, 15, 12).toSeconds(), DateTime.utc(2024, 2, 15, 12).toSeconds()]
  )
  const named = transaction({
    timestamp: date(2024, 1, 1).toSeconds(),
    rrule:
      'DTSTART;TZID=America/New_York:20240301T120000\nRRULE:FREQ=MONTHLY;UNTIL=20240401T160000Z'
  })
  assert.deepEqual(
    expand([named], date(2024, 3, 1, 0), date(2024, 5, 1)).map((item) => item.timestamp),
    [
      DateTime.fromObject(
        { year: 2024, month: 3, day: 1, hour: 12 },
        { zone: 'America/New_York' }
      ).toSeconds(),
      DateTime.fromObject(
        { year: 2024, month: 4, day: 1, hour: 12 },
        { zone: 'America/New_York' }
      ).toSeconds()
    ]
  )
})

test('saving an occurrence atomically writes a standalone transaction and excludes only its original date', () => {
  const recurring = transaction({ timestamp: date(2024, 1, 15, 12, 0, 0, 125).toSeconds() })
  const original = date(2024, 2, 15, 12, 0, 0, 125).toSeconds()
  const edited = {
    amount: -1500,
    category: 'other',
    name: 'Changed rent',
    notes: 'Moved',
    paid_by: 'other-user',
    timestamp: date(2024, 3, 20).toSeconds()
  }
  const standaloneId = standaloneRecurringTransactionId(recurring.id, original)
  const exclusionKey = recurringOccurrenceKey(original)
  const updates = getRecurringOccurrenceUpdates(recurring.id, original, edited)
  assert.deepEqual(updates, {
    [`data/finance/transactions/${standaloneId}`]: edited,
    [`data/finance/recurrences/${recurring.id}/excludedOccurrences/${exclusionKey}`]: true
  })
  assert.equal(standaloneId, standaloneRecurringTransactionId(recurring.id, original))
  assert.notEqual(
    standaloneId,
    standaloneRecurringTransactionId(recurring.id, date(2024, 3, 15).toSeconds())
  )
  assert.equal(parseRecurringTransactionId(standaloneId), undefined)

  const excluded = {
    ...recurring,
    excludedOccurrences: { [exclusionKey]: true }
  }
  const other = transaction({ id: 'other', timestamp: recurring.timestamp })
  const results = expand([excluded, other], date(2024, 1, 1), date(2024, 4, 1))
  assert.deepEqual(
    results.filter((item) => item.id.startsWith('recurrence:rent:')).map((item) => item.timestamp),
    [recurring.timestamp, date(2024, 3, 15, 12, 0, 0, 125).toSeconds()]
  )
  assert.ok(results.some((item) => item.id === recurringTransactionId('other', original)))
  assert.equal(getRecurringTransactionOccurrence(excluded, original), undefined)
  assert.equal(getRecurringTransactionOccurrence(recurring, original).timestamp, original)
})

test('exclusions for different occurrences are stored independently', () => {
  const recurring = transaction()
  const first = date(2024, 2, 15).toSeconds()
  const second = date(2024, 3, 15).toSeconds()
  const edits = { ...recurring }
  delete edits.id
  delete edits.rrule
  const firstUpdate = getRecurringOccurrenceUpdates(recurring.id, first, edits)
  const secondUpdate = getRecurringOccurrenceUpdates(recurring.id, second, edits)
  assert.equal(Object.keys(firstUpdate).length, 2)
  assert.equal(Object.keys(secondUpdate).length, 2)
  assert.ok(Object.keys(firstUpdate).every((key) => !(key in secondUpdate)))
  assert.equal(
    expand(
      [
        {
          ...recurring,
          excludedOccurrences: {
            [recurringOccurrenceKey(first)]: true,
            [recurringOccurrenceKey(second)]: true
          }
        }
      ],
      date(2024, 2, 1),
      date(2024, 3, 31)
    ).length,
    0
  )
})
