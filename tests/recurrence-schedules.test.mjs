import { DateTime, Settings } from 'luxon'
import assert from 'node:assert/strict'
import { after, afterEach, beforeEach, mock, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

const fake = (name) => fileURLToPath(new URL(`./fakes/${name}.js`, import.meta.url))
const server = await createServer({
  server: { middlewareMode: true, watch: null, ws: false },
  // Leave the dev server's dependency cache alone
  optimizeDeps: { noDiscovery: true, include: [] },
  resolve: { alias: { 'firebase/database': fake('database'), vuefire: fake('vuefire') } },
  ssr: { noExternal: ['rrule'] },
  logLevel: 'error',
  appType: 'custom'
})
after(() => server.close())

const { store } = await server.ssrLoadModule(fake('database'))
const lib = await server.ssrLoadModule('/src/lib/recurrences.ts')
const composables = await server.ssrLoadModule('/src/composables/recurrences.ts')
const confirm = composables.useConfirmRecurringOccurrence()
const unconfirm = composables.useUnconfirmRecurringOccurrence()
const remove = composables.useDeleteRecurringOccurrence()
const update = composables.useUpdateRecurringTransaction()

const NEW_YORK = 'America/New_York'
const path = 'data/finance/recurrences/rent'
const at = (iso) => DateTime.fromISO(iso).toSeconds()
const rent = (overrides = {}) => ({
  amount: -1250,
  category: 'home',
  name: 'Rent',
  notes: '',
  paid_by: 'joint-account',
  timestamp: at('2026-01-15T12:00'),
  rrule: 'FREQ=MONTHLY',
  ...overrides
})
const stored = () => ({ ...store.read(path), id: 'rent' })
const generated = (recurrences = [stored()], start = '2026-01-01', end = '2026-06-30') =>
  lib.expandRecurringTransactions(recurrences, DateTime.fromISO(start), DateTime.fromISO(end))
const days = (...args) =>
  generated(...args).map(({ timestamp }) => DateTime.fromSeconds(timestamp).toISODate())
const confirmAll = async (count = Infinity) => {
  const ids = []
  for (const { id } of generated().slice(0, count)) ids.push(await confirm(id))
  return ids
}
// Saves what the editor would, with a new start, rule, or fields.
const edit = async (fields, settings = {}) => {
  const original = stored()
  const editor = lib.getRecurrenceEditorState(original)
  const transaction = lib.getRecurringTransactionEdit(
    original,
    { ...original, ...fields },
    { ...editor.settings, ...settings }
  )
  await update('rent', transaction)
}
const occurrenceDays = () =>
  Object.values(store.read('data/finance/transactions') ?? {})
    .map((transaction) => DateTime.fromSeconds(transaction.occurrenceTimestamp).toISODate())
    .sort()

beforeEach(() => {
  Settings.defaultZone = NEW_YORK
  mock.timers.enable({ apis: ['Date'], now: DateTime.fromISO('2026-06-20T12:00').toMillis() })
  store.reset()
  store.write(path, rent())
})
afterEach(() => {
  mock.timers.reset()
  Settings.defaultZone = 'system'
})

test('an unreadable recurrence is left out without affecting the others', () => {
  const now = DateTime.fromISO('2026-02-01T12:00')
  for (const overrides of [
    { rrule: 'FREQ=NOPE' },
    { rrule: '' },
    { rrule: undefined },
    { rrule: 'garbage' },
    { timeZone: 'Nowhere/Else' },
    { timestamp: undefined }
  ]) {
    const bad = { ...rent(overrides), id: 'bad' }
    assert.equal(generated([bad, stored()]).length, 6)
    assert.equal(lib.isRecurrenceReadable(bad), false)
    assert.equal(lib.getRecurringTransactionRuleText(bad), undefined)
    assert.equal(lib.getNextOccurrenceTimestamp(bad, now), undefined)
    // It stays in the default list, where it can be found and corrected.
    assert.deepEqual(lib.filterRecurringTransactions([bad], 'active', now), [bad])
    assert.equal(lib.sortRecurringTransactionsByNextOccurrence([bad, stored()], now)[1], bad)
    assert.equal(lib.getRecurrenceEditorState(bad).custom, true)
  }
})

test('an unreadable rule can be corrected in the editor', async () => {
  store.write(`${path}/rrule`, 'FREQ=NOPE')
  const original = stored()
  const { settings } = lib.getRecurrenceEditorState(original)
  assert.throws(() => lib.getRecurringTransactionEdit(original, original, settings, 'FREQ=NOPE'))
  await update('rent', lib.getRecurringTransactionEdit(original, original, settings, 'FREQ=MONTHLY'))
  assert.deepEqual(days(undefined, '2026-01-01', '2026-08-30'), ['2026-07-15', '2026-08-15'])
})

test('confirmed payments are not generated again when the start date moves', async () => {
  const ids = await confirmAll()
  await edit({ timestamp: at('2026-01-16T17:30') })
  assert.deepEqual(days(), [])
  assert.deepEqual(days(undefined, '2026-07-01', '2026-08-30'), ['2026-07-16', '2026-08-16'])
  assert.equal(occurrenceDays()[1], '2026-02-16')
  // The payments themselves keep their dates.
  assert.equal(store.read(`data/finance/transactions/${ids[1]}`).timestamp, at('2026-02-15T12:00'))

  const restored = await unconfirm(ids[1])
  assert.deepEqual(days(), ['2026-02-16'])
  assert.equal(restored, generated()[0].id)
})

test('only what was confirmed or deleted is matched, across a whole month', async () => {
  store.write(`${path}/timestamp`, at('2026-01-01T12:00'))
  await confirmAll(2)
  await remove(generated()[0].id)
  await edit({ timestamp: at('2026-01-28T12:00') })
  assert.deepEqual(days(), ['2026-04-28', '2026-05-28', '2026-06-28'])
})

test('starting a series later leaves its new dates unconfirmed', async () => {
  await confirmAll()
  await edit({ timestamp: at('2026-07-15T12:00') })
  assert.deepEqual(days(undefined, '2026-01-01', '2026-08-30'), ['2026-07-15', '2026-08-15'])
  assert.equal(occurrenceDays()[0], '2026-01-15')
})

test('weekly and longer intervals keep their confirmed payments in both directions', async () => {
  const cases = [
    ['FREQ=WEEKLY', '2026-01-08T12:00', '2026-01-06T12:00'],
    ['FREQ=WEEKLY;INTERVAL=2', '2026-01-15T12:00', '2026-01-22T12:00'],
    ['FREQ=WEEKLY;INTERVAL=2', '2026-01-15T12:00', '2026-01-08T12:00'],
    ['FREQ=MONTHLY;INTERVAL=3', '2026-01-15T12:00', '2026-02-10T12:00'],
    ['FREQ=DAILY', '2026-01-15T00:30', '2026-01-15T23:30']
  ]
  for (const [rrule, from, to] of cases) {
    store.reset()
    store.write(path, rent({ rrule, timestamp: at(from) }))
    await confirmAll(3)
    await edit({ timestamp: at(to) })
    const all = generated([{ ...stored(), excludedOccurrences: undefined }], '2026-01-01')
    assert.deepEqual(generated().map(({ id }) => id), all.slice(3).map(({ id }) => id), `${rrule} ${to}`)
  }
})

test('changing weekdays moves only the payments whose day is gone', async () => {
  store.write(path, rent({ rrule: 'FREQ=WEEKLY;BYDAY=MO,TH', timestamp: at('2026-01-05T12:00') }))
  await confirmAll(3) // Mon 5, Thu 8, Mon 12
  await edit({}, { weekdays: ['MO', 'FR'] })
  assert.deepEqual(days(undefined, '2026-01-01', '2026-01-20'), ['2026-01-16', '2026-01-19'])
})

test('legacy payments are linked to their recurrence when it moves', async () => {
  const timestamp = at('2026-01-15T12:00')
  const id = lib.legacyStandaloneRecurringTransactionId('rent', timestamp)
  store.write(`data/finance/transactions/${id}`, { name: 'Rent', timestamp, confirmed: true })
  store.write(`${path}/excludedOccurrences/${timestamp * 1000}`, true)
  await edit({ timestamp: at('2026-01-20T12:00') })
  assert.equal(days()[0], '2026-02-20')
  await unconfirm(id)
  assert.equal(days()[0], '2026-01-20')
})

test('moving a series never recreates a payment that was deleted', async () => {
  const [id] = await confirmAll(1)
  store.write(`data/finance/transactions/${id}`, null)
  await edit({ timestamp: at('2026-01-20T12:00') })
  assert.equal(store.read('data/finance/transactions'), undefined)
  assert.equal(days()[0], '2026-02-20')
})

test('edits that keep the schedule write no occurrence records', async () => {
  await confirmAll(2)
  const { excludedOccurrences, occurrenceTransactions } = stored()
  await edit({ amount: -1300 })
  assert.equal(stored().amount, -1300)
  assert.equal(stored().timeZone, undefined)
  assert.deepEqual(stored().excludedOccurrences, excludedOccurrences)
  assert.deepEqual(stored().occurrenceTransactions, occurrenceTransactions)
})

test('payments confirmed at home stay confirmed in another timezone', async () => {
  const ids = await confirmAll()
  for (const zone of ['Europe/London', 'America/Phoenix', 'Asia/Tokyo', 'Australia/Sydney']) {
    Settings.defaultZone = zone
    assert.deepEqual(days(), [], zone)
  }
  // March is an hour off in London, and can still be reached from there.
  Settings.defaultZone = 'Europe/London'
  const restored = await unconfirm(ids[2])
  assert.deepEqual(generated().map(({ id }) => id), [restored])
  await confirm(restored)
  Settings.defaultZone = NEW_YORK
  assert.deepEqual(days(), [])
})

test('confirming the same payment from two timezones saves it once', async () => {
  await confirmAll(3)
  Settings.defaultZone = 'Europe/London'
  const march = lib.recurringTransactionId('rent', at('2026-03-15T17:00'))
  await confirm(march)
  assert.equal(Object.keys(store.read('data/finance/transactions')).length, 3)
})

test('new recurrences keep the dates of the timezone they were made in', () => {
  const settings = lib.getRecurrenceEditorState(stored()).settings
  const recurrence = {
    ...lib.buildRecurringTransaction(rent({ timestamp: at('2026-01-30T20:00') }), settings),
    id: 'rent'
  }
  assert.equal(recurrence.timeZone, NEW_YORK)
  const home = generated([recurrence]).map(({ timestamp }) => timestamp)
  Settings.defaultZone = 'Asia/Tokyo'
  assert.deepEqual(generated([recurrence]).map(({ timestamp }) => timestamp), home)
})

test('occurrences within a day are only matched by their exact time', async () => {
  store.write(path, rent({ rrule: 'FREQ=DAILY;BYHOUR=9,15', timestamp: at('2026-01-15T09:00') }))
  await confirmAll(1)
  assert.equal(generated()[0].timestamp, at('2026-01-15T15:00'))
})

test('an occurrence can be confirmed when its recurrence has no notes or payer', async () => {
  const bare = rent()
  delete bare.notes
  delete bare.paid_by
  store.reset()
  store.write(path, bare)
  const [id] = await confirmAll(1)
  const saved = store.read(`data/finance/transactions/${id}`)
  assert.equal(saved.name, 'Rent')
  assert.ok(!('notes' in saved) && !('paid_by' in saved))
})

// Past dates still to confirm, as of the day set above.
const pastDays = () => days(undefined, '2025-01-01', '2026-06-20')

test('changing how often a series repeats adds no past dates', async () => {
  for (const settings of [{ frequency: 'WEEKLY' }, { frequency: 'DAILY' }]) {
    store.write(path, rent())
    await remove(lib.recurringTransactionId('rent', at('2026-02-15T12:00')))
    const before = pastDays()
    await edit({}, settings)
    // Those that were waiting to be confirmed still are, on the days both schedules have.
    assert.ok(pastDays().length)
    assert.ok(pastDays().every((day) => before.includes(day)))
    assert.ok(days(undefined, '2026-06-20', '2026-07-20').length >= 4)
  }
})

test('starting a series earlier adds no past dates', async () => {
  await confirmAll()
  await edit({ timestamp: at('2025-03-15T12:00') })
  assert.deepEqual(pastDays(), [])
  assert.deepEqual(days(undefined, '2026-06-20', '2026-08-30'), ['2026-07-15', '2026-08-15'])
})

test('past dates waiting to be confirmed move with the series', async () => {
  await confirmAll(4)
  await edit({ timestamp: at('2026-01-10T12:00') })
  assert.deepEqual(pastDays(), ['2026-05-10', '2026-06-10'])
})

test('a date still to come does not move into the past', async () => {
  store.write(path, rent({ timestamp: at('2026-01-28T12:00') }))
  await edit({ timestamp: at('2026-01-10T12:00') })
  assert.equal(pastDays().at(-1), '2026-05-10')
  assert.equal(days(undefined, '2026-06-20', '2026-07-20')[0], '2026-07-10')
  // Nor does undoing that hide it.
  await edit({ timestamp: at('2026-01-28T12:00') })
  assert.equal(days(undefined, '2026-06-20', '2026-07-20')[0], '2026-06-28')
})

test('a payment made this month is not due again when the series moves later', async () => {
  await confirmAll()
  await edit({ timestamp: at('2026-01-28T12:00') })
  assert.equal(days(undefined, '2026-06-20', '2026-07-30')[0], '2026-07-28')
})

test('resuming an ended series does not fill the gap', async () => {
  store.write(path, rent({ endDate: at('2026-03-01T12:00') }))
  const before = pastDays()
  await edit({}, { end: 'never' })
  assert.equal(stored().endDate, undefined)
  assert.deepEqual(pastDays(), before)
  assert.equal(days(undefined, '2026-06-20', '2026-07-20')[0], '2026-07-15')
})

test('custom and corrected rules add no past dates', async () => {
  for (const [from, to] of [
    ['FREQ=MONTHLY', 'FREQ=DAILY;BYHOUR=9,15'],
    ['FREQ=NOPE', 'FREQ=MONTHLY']
  ]) {
    store.write(path, rent({ rrule: from }))
    const original = stored()
    const { settings } = lib.getRecurrenceEditorState(original)
    await update('rent', lib.getRecurringTransactionEdit(original, original, settings, to))
    assert.deepEqual(pastDays(), [], to)
    assert.ok(days(undefined, '2026-06-20', '2026-07-20').length)
  }
})
