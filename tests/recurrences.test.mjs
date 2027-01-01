import { DateTime } from 'luxon'
import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { createServer } from 'vite'
import { ref } from 'vue'

const server = await createServer({
  server: { middlewareMode: true, watch: null, ws: false },
  // Leave the dev server's dependency cache alone
  optimizeDeps: { noDiscovery: true, include: [] },
  ssr: { noExternal: ['rrule'] },
  logLevel: 'error',
  appType: 'custom'
})
after(() => server.close())

const {
  buildRecurrenceRule,
  describeRecurrence,
  buildRecurringTransaction,
  expandRecurringTransactions,
  filterRecurringTransactions,
  getNextOccurrenceTimestamp,
  getRecurrenceEditorState,
  getRecurringOccurrenceDeletionUpdates,
  getRecurringOccurrenceUnconfirmationUpdates,
  getRecurringOccurrenceUpdates,
  getRecurringTransactionCreationUpdates,
  getRecurringTransactionEdit,
  getRecurringTransactionEndUpdates,
  getRecurringTransactionOccurrence,
  getOccurrenceReferences,
  getStandaloneOccurrenceId,
  isRecurringOccurrence,
  isRecurringTransactionActive,
  isUnconfirmedRecurringOccurrence,
  legacyStandaloneRecurringTransactionCandidates,
  legacyStandaloneRecurringTransactionId,
  parseLegacyStandaloneRecurringTransactionId,
  parseRecurringTransactionId,
  recurringOccurrenceKey,
  recurringTransactionId,
  resolveRecurringTransactionOccurrence,
  sortRecurringTransactionsByNextOccurrence
} = await server.ssrLoadModule('/src/lib/recurrences.ts')
const { balanceType, formatBalance, getTransactionAmount, parseMoneyInput } =
  await server.ssrLoadModule('/src/lib/balance.ts')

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

const recurrenceSettings = (overrides = {}) => ({
  frequency: 'MONTHLY',
  interval: '1',
  weekdays: [],
  monthlyDay: 'date',
  end: 'never',
  until: '',
  count: '',
  ...overrides
})

test('only generated unconfirmed occurrences are marked unconfirmed', () => {
  const timestamp = date(2024, 2, 15).toSeconds()
  const generated = recurringTransactionId('rent', timestamp)
  const standalone = legacyStandaloneRecurringTransactionId('rent', timestamp)

  assert.equal(isUnconfirmedRecurringOccurrence({ id: generated, confirmed: false }), true)
  assert.equal(isUnconfirmedRecurringOccurrence({ id: generated }), true)
  assert.equal(isUnconfirmedRecurringOccurrence({ id: generated, confirmed: true }), false)
  assert.equal(isUnconfirmedRecurringOccurrence({ id: 'ordinary' }), false)
  assert.equal(isUnconfirmedRecurringOccurrence({ id: 'ordinary', confirmed: false }), false)
  assert.equal(isUnconfirmedRecurringOccurrence({ id: standalone, confirmed: true }), false)
  assert.equal(isUnconfirmedRecurringOccurrence({ id: standalone }), false)
})

test('builds recurrence rules from optional editor settings', () => {
  const timestamp = date(2024, 1, 15).toSeconds()
  assert.equal(buildRecurrenceRule(recurrenceSettings(), timestamp), 'FREQ=MONTHLY')
  assert.equal(
    buildRecurrenceRule(recurrenceSettings({ frequency: 'DAILY', interval: '3' }), timestamp),
    'FREQ=DAILY;INTERVAL=3'
  )
  assert.equal(
    buildRecurrenceRule(
      recurrenceSettings({ frequency: 'WEEKLY', weekdays: ['FR', 'MO'], interval: '2' }),
      timestamp
    ),
    'FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,FR'
  )
  assert.equal(
    buildRecurrenceRule(recurrenceSettings({ frequency: 'WEEKLY' }), timestamp),
    'FREQ=WEEKLY'
  )
  assert.equal(
    buildRecurrenceRule(recurrenceSettings({ monthlyDay: 'last' }), timestamp),
    'FREQ=MONTHLY;BYMONTHDAY=-1'
  )
  assert.equal(
    buildRecurrenceRule(recurrenceSettings({ frequency: 'YEARLY' }), timestamp),
    'FREQ=YEARLY'
  )
})

test('the next occurrence can be opened by its ID, even after an earlier one is confirmed', () => {
  const now = date(2024, 2, 1)
  const confirmed = date(2024, 2, 15).toSeconds()
  const recurrence = transaction({
    excludedOccurrences: { [recurringOccurrenceKey(confirmed)]: true },
    occurrenceTransactions: { [recurringOccurrenceKey(confirmed)]: 'saved' }
  })
  for (const [item, day] of [
    [transaction(), '2024-02-15'],
    [recurrence, '2024-03-15']
  ]) {
    const id = recurringTransactionId(item.id, getNextOccurrenceTimestamp(item, now))
    const { timestamp } = parseRecurringTransactionId(id)
    const found = getRecurringTransactionOccurrence(item, timestamp)
    assert.equal(found.id, id)
    assert.equal(DateTime.fromSeconds(found.timestamp).toISODate(), day)
  }
})

test('creates a recurrence from a rule written by hand', () => {
  const { id, rrule, ...recurring } = transaction()
  const build = (rule) => buildRecurringTransaction(recurring, recurrenceSettings(), rule)
  const created = build(' FREQ=MONTHLY;BYDAY=2FR;COUNT=2 ')
  assert.equal(created.rrule, 'FREQ=MONTHLY;BYDAY=2FR;COUNT=2')
  assert.equal(created.endDate, undefined)
  assert.deepEqual(
    expand([{ id: 'rent', ...created }], date(2024, 1, 1), date(2024, 12, 31)).map((item) =>
      DateTime.fromSeconds(item.timestamp).toISODate()
    ),
    ['2024-02-09', '2024-03-08']
  )
  // Its start follows the chosen date.
  assert.equal(
    build('DTSTART:20200101T120000\nRRULE:FREQ=MONTHLY').rrule,
    'DTSTART:20240115T120000\nRRULE:FREQ=MONTHLY'
  )
  assert.throws(() => build('  '), /Enter a recurrence rule/)
  assert.throws(() => build('every other friday'))
})

test('supports optional end dates and occurrence counts and rejects invalid settings', () => {
  const timestamp = date(2024, 1, 15).toSeconds()
  const recurring = transaction()
  delete recurring.id
  delete recurring.rrule
  const endDate = buildRecurringTransaction(
    recurring,
    recurrenceSettings({ end: 'date', until: '2024-03-15' })
  )
  assert.equal(endDate.rrule, 'FREQ=MONTHLY;UNTIL=20240315')
  assert.equal(endDate.endDate, date(2024, 3, 15, 0).endOf('day').toSeconds())
  assert.deepEqual(
    expand([{ id: 'rent', ...endDate }], date(2024, 1, 1), date(2024, 4, 30)).map((item) =>
      DateTime.fromSeconds(item.timestamp).toISODate()
    ),
    ['2024-01-15', '2024-02-15', '2024-03-15']
  )
  assert.equal(
    buildRecurrenceRule(recurrenceSettings({ end: 'count', count: '4' }), timestamp),
    'FREQ=MONTHLY;COUNT=4'
  )
  assert.equal(buildRecurringTransaction(recurring, recurrenceSettings()).endDate, undefined)
  const lastSecond = transaction({ timestamp: date(2024, 1, 15, 23, 59, 59, 125).toSeconds() })
  const lastSecondEnd = buildRecurringTransaction(
    lastSecond,
    recurrenceSettings({ end: 'date', until: '2024-02-15' })
  )
  assert.equal(
    expand(
      [{ ...lastSecondEnd, id: 'rent' }],
      date(2024, 2, 15, 0),
      date(2024, 2, 15, 23, 59, 59, 999)
    ).length,
    1
  )
  for (const interval of ['', '0', '-1', '1.5', 'invalid']) {
    assert.throws(
      () => buildRecurrenceRule(recurrenceSettings({ interval }), timestamp),
      /positive whole number/
    )
  }
  assert.throws(
    () => buildRecurrenceRule(recurrenceSettings({ end: 'count', count: '0' }), timestamp),
    /positive whole number/
  )
  assert.throws(
    () => buildRecurrenceRule(recurrenceSettings({ end: 'date', until: '2024-01-14' }), timestamp),
    /before the start date/
  )
  assert.throws(
    () => buildRecurrenceRule(recurrenceSettings({ end: 'date', until: '' }), timestamp),
    /Choose an end date/
  )
})

test('creates only a recurrence, or atomically replaces an existing standalone transaction', () => {
  const recurring = { ...transaction(), rrule: 'FREQ=MONTHLY' }
  delete recurring.id
  assert.deepEqual(getRecurringTransactionCreationUpdates('new-id', recurring), {
    'data/finance/recurrences/new-id': recurring
  })
  assert.deepEqual(getRecurringTransactionCreationUpdates('existing-id', recurring, true), {
    'data/finance/recurrences/existing-id': recurring,
    'data/finance/transactions/existing-id': null
  })
})

test('loads existing recurrence settings and preserves rules and exclusions when editing transaction fields', () => {
  const original = transaction({
    rrule: 'FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,FR;COUNT=4',
    excludedOccurrences: { [recurringOccurrenceKey(date(2024, 1, 19).toSeconds())]: true }
  })
  const editor = getRecurrenceEditorState(original)
  assert.equal(editor.custom, false)
  assert.deepEqual(
    editor.settings,
    recurrenceSettings({
      frequency: 'WEEKLY',
      interval: '2',
      weekdays: ['MO', 'FR'],
      end: 'count',
      count: '4'
    })
  )
  const updated = getRecurringTransactionEdit(
    original,
    { ...original, name: 'Updated rent', amount: -1500 },
    editor.settings
  )
  assert.equal(updated.rrule, original.rrule)
  assert.equal(updated.name, 'Updated rent')
  assert.equal(updated.amount, -1500)
  assert.equal(updated.excludedOccurrences, undefined)
  assert.equal(
    original.excludedOccurrences[recurringOccurrenceKey(date(2024, 1, 19).toSeconds())],
    true
  )
  assert.deepEqual(
    expand([{ ...original, ...updated }], date(2024, 1, 1), date(2024, 2, 3))
      .filter((item) => item.name === 'Updated rent')
      .map((item) => item.amount),
    [-1500, -1500, -1500]
  )
})

test('updates schedules for all generated occurrences and preserves custom rules unless edited', () => {
  const original = transaction({ rrule: 'FREQ=MONTHLY;BYMONTHDAY=15' })
  const editor = getRecurrenceEditorState(original)
  assert.equal(editor.custom, false)
  const updated = getRecurringTransactionEdit(
    original,
    { ...original, timestamp: date(2024, 1, 20).toSeconds() },
    { ...editor.settings, frequency: 'WEEKLY', weekdays: ['MO'] }
  )
  assert.equal(updated.rrule, 'FREQ=WEEKLY;BYDAY=MO')
  assert.deepEqual(
    expand([{ ...original, ...updated }], date(2024, 1, 20), date(2024, 2, 1)).map((item) =>
      DateTime.fromSeconds(item.timestamp).toISODate()
    ),
    ['2024-01-22', '2024-01-29']
  )
  const custom = transaction({ rrule: 'FREQ=MONTHLY;BYDAY=2TU' })
  assert.equal(getRecurrenceEditorState(custom).custom, true)
  assert.equal(
    getRecurringTransactionEdit(
      custom,
      { ...custom, name: 'New' },
      recurrenceSettings(),
      custom.rrule
    ).rrule,
    custom.rrule
  )
  assert.equal(
    getRecurringTransactionEdit(
      custom,
      { ...custom, name: 'New' },
      recurrenceSettings(),
      'FREQ=MONTHLY;BYDAY=3TU'
    ).rrule,
    'FREQ=MONTHLY;BYDAY=3TU'
  )
  assert.throws(
    () => getRecurringTransactionEdit(custom, custom, recurrenceSettings(), ''),
    /Enter a recurrence rule/
  )
})

test('preserves exact end cutoffs when unchanged and clears them when recurrence ends are removed', () => {
  const original = transaction({
    rrule: 'FREQ=MONTHLY;UNTIL=20240315',
    endDate: date(2024, 3, 15, 8).toSeconds()
  })
  const editor = getRecurrenceEditorState(original)
  assert.equal(editor.settings.end, 'date')
  assert.equal(editor.settings.until, '2024-03-15')
  assert.equal(
    getRecurringTransactionEdit(original, original, editor.settings).endDate,
    original.endDate
  )
  assert.equal(
    getRecurringTransactionEdit(original, original, { ...editor.settings, interval: '2' }).endDate,
    original.endDate
  )
  const cleared = getRecurringTransactionEdit(original, original, {
    ...editor.settings,
    end: 'never'
  })
  assert.equal(cleared.endDate, undefined)
  assert.equal(cleared.rrule, 'FREQ=MONTHLY')
})

test('loads month-end schedules and updates explicit rule start dates when the transaction date changes', () => {
  const monthly = transaction({ rrule: 'FREQ=MONTHLY;BYMONTHDAY=-1' })
  const monthlyEditor = getRecurrenceEditorState(monthly)
  assert.equal(monthlyEditor.settings.monthlyDay, 'last')
  assert.equal(monthlyEditor.custom, false)
  const explicit = transaction({ rrule: 'DTSTART:20240115T120000\nRRULE:FREQ=MONTHLY' })
  const editor = getRecurrenceEditorState(explicit)
  assert.equal(editor.custom, false)
  const updated = getRecurringTransactionEdit(
    explicit,
    { ...explicit, timestamp: date(2024, 1, 20).toSeconds() },
    editor.settings
  )
  assert.equal(updated.rrule, 'DTSTART:20240120T120000\nRRULE:FREQ=MONTHLY')
})

test('distinguishes valid zero and numeric strings from unavailable recurrence amounts', () => {
  assert.equal(getTransactionAmount('-1250.50'), -1250.5)
  assert.equal(getTransactionAmount(' 12.50 '), 12.5)
  assert.equal(getTransactionAmount('0'), 0)
  assert.equal(getTransactionAmount(0), 0)
  for (const amount of [undefined, null, '', ' ', 'NaN', 'invalid', NaN, Infinity]) {
    assert.equal(getTransactionAmount(amount), undefined)
    assert.equal(formatBalance(amount, true), 'Amount unavailable')
    assert.equal(balanceType(amount), 'neutral')
  }
  assert.equal(formatBalance(0, true), '$0.00')
  assert.equal(formatBalance('-1250.50', true), '$1,250.50')
  assert.equal(balanceType('-1250.50'), 'debit')
  assert.equal(balanceType('12.50'), 'credit')
  assert.equal(balanceType(0), 'neutral')
})

test('normalizes recurrence amounts for generated transactions and metrics', () => {
  const start = date(2024, 1, 1)
  const end = date(2024, 1, 31)
  const recurrences = [
    transaction({ id: 'numeric', amount: '-1250.50' }),
    transaction({ id: 'zero', amount: 0 }),
    transaction({ id: 'missing', amount: undefined })
  ]
  const occurrences = expand(recurrences, start, end)
  assert.deepEqual(
    occurrences.map((item) => item.amount),
    [-1250.5, 0, undefined]
  )
  assert.equal(
    getRecurringTransactionOccurrence(recurrences[0], recurrences[0].timestamp).amount,
    -1250.5
  )
  assert.equal(formatBalance(occurrences[2].amount, true), 'Amount unavailable')
})

test('money input preserves zero and never emits NaN from an empty or invalid edit', () => {
  assert.equal(parseMoneyInput(''), 0)
  assert.equal(parseMoneyInput('.'), 0)
  assert.equal(parseMoneyInput('1'), 0.01)
  assert.equal(parseMoneyInput('12'), 0.12)
  assert.equal(parseMoneyInput('1.23'), 1.23)
  assert.equal(parseMoneyInput('0.00'), 0)
  assert.equal(parseMoneyInput('invalid'), undefined)
})

test('ending a recurrence preserves past occurrences and stops future occurrences', () => {
  const recurring = transaction()
  const endDate = date(2024, 3, 15, 12, 0, 0, 125).toSeconds()
  const ended = { ...recurring, endDate }
  assert.deepEqual(
    expand([ended], date(2024, 1, 1), date(2024, 5, 1)).map((item) => item.timestamp),
    [1, 2, 3].map((month) => date(2024, month, 15).toSeconds())
  )
  assert.equal(
    getRecurringTransactionOccurrence(ended, date(2024, 2, 15).toSeconds()).id,
    recurringTransactionId(recurring.id, date(2024, 2, 15).toSeconds())
  )
  assert.deepEqual(expand([ended], date(2024, 4, 1), date(2024, 5, 1)), [])
  assert.deepEqual(
    expand(
      [{ ...recurring, endDate: date(2024, 1, 14).toSeconds() }],
      date(2024, 1, 1),
      date(2024, 5, 1)
    ),
    []
  )
  assert.equal(getRecurringTransactionOccurrence(ended, date(2024, 4, 15).toSeconds()), undefined)
  assert.equal(ended.rrule, recurring.rrule)
  assert.equal(ended.excludedOccurrences, undefined)
})

test('ending a recurrence includes occurrences at the cutoff but excludes later ones on the same day', () => {
  const recurring = transaction({ rrule: 'FREQ=DAILY' })
  const cutoff = date(2024, 1, 16).toSeconds()
  assert.deepEqual(
    expand([{ ...recurring, endDate: cutoff }], date(2024, 1, 15), date(2024, 1, 17)).map(
      (item) => item.timestamp
    ),
    [date(2024, 1, 15).toSeconds(), cutoff]
  )
  assert.deepEqual(
    expand([{ ...recurring, endDate: cutoff - 0.001 }], date(2024, 1, 15), date(2024, 1, 17)).map(
      (item) => item.timestamp
    ),
    [date(2024, 1, 15).toSeconds()]
  )
})

test('ending preserves rule limits, exclusions and timezone-aware occurrence dates', () => {
  const named = transaction({
    timestamp: date(2024, 1, 1).toSeconds(),
    rrule: 'DTSTART;TZID=America/New_York:20240301T120000\nRRULE:FREQ=MONTHLY;COUNT=4'
  })
  const cutoff = DateTime.fromObject(
    { year: 2024, month: 4, day: 1, hour: 12 },
    { zone: 'America/New_York' }
  ).toSeconds()
  const ended = { ...named, endDate: cutoff }
  assert.deepEqual(
    expand([ended], date(2024, 3, 1), date(2024, 8, 1)).map((item) => item.timestamp),
    [
      DateTime.fromObject(
        { year: 2024, month: 3, day: 1, hour: 12 },
        { zone: 'America/New_York' }
      ).toSeconds(),
      cutoff
    ]
  )
  assert.equal(
    expand(
      [{ ...ended, excludedOccurrences: { [recurringOccurrenceKey(cutoff)]: true } }],
      date(2024, 4, 1),
      date(2024, 4, 30)
    ).length,
    0
  )
  const limited = transaction({
    rrule: 'FREQ=MONTHLY;UNTIL=20240215',
    endDate: date(2024, 4, 1).toSeconds()
  })
  assert.deepEqual(
    expand([limited], date(2024, 1, 1), date(2024, 5, 1)).map((item) => item.timestamp),
    [1, 2].map((month) => date(2024, month, 15).toSeconds())
  )
})

test('ending only writes the end date and does not move an existing end date forward', () => {
  const endDate = date(2024, 3, 15).toSeconds()
  assert.deepEqual(getRecurringTransactionEndUpdates('rent/home', endDate), {
    'data/finance/recurrences/rent/home/endDate': endDate
  })
  assert.equal(getRecurringTransactionEndUpdates('rent', endDate, endDate), undefined)
  assert.equal(getRecurringTransactionEndUpdates('rent', endDate, endDate - 1), undefined)
  assert.deepEqual(getRecurringTransactionEndUpdates('rent', endDate, endDate + 1), {
    'data/finance/recurrences/rent/endDate': endDate
  })
})

test('filters active and inactive recurrences, including finite schedules and future starts', () => {
  const now = date(2024, 3, 15)
  const recurrences = [
    transaction({ id: 'ongoing' }),
    transaction({ id: 'future', timestamp: date(2024, 4, 15).toSeconds() }),
    transaction({ id: 'ended', endDate: now.toSeconds() }),
    transaction({ id: 'past', endDate: date(2024, 3, 14).toSeconds() }),
    transaction({ id: 'ending-later', endDate: date(2024, 3, 16).toSeconds() }),
    transaction({ id: 'counted', rrule: 'FREQ=MONTHLY;COUNT=2' }),
    transaction({ id: 'last-count', rrule: 'FREQ=MONTHLY;COUNT=3' }),
    transaction({ id: 'until', rrule: 'FREQ=MONTHLY;UNTIL=20240315' }),
    transaction({ id: 'until-later', rrule: 'FREQ=MONTHLY;UNTIL=20240415' }),
    transaction({ id: 'end-before-next', endDate: date(2024, 3, 16).toSeconds(), rrule: 'FREQ=MONTHLY;BYMONTHDAY=20' }),
    transaction({ id: 'explicit', rrule: 'DTSTART:20240115T120000\nRRULE:FREQ=MONTHLY;COUNT=2' }),
    transaction({ id: 'set', rrule: 'RDATE:20240314T120000\nRDATE:20240415T120000' })
  ]
  const ids = (status) => filterRecurringTransactions(recurrences, status, now).map((item) => item.id)

  assert.equal(filterRecurringTransactions(recurrences, 'all', now), recurrences)
  assert.deepEqual(ids('all'), recurrences.map((item) => item.id))
  assert.deepEqual(
    filterRecurringTransactions(recurrences, undefined, now).map((item) => item.id),
    ids('active')
  )
  assert.deepEqual(ids('active'), ['ongoing', 'future', 'ending-later', 'until-later', 'end-before-next', 'set'])
  assert.deepEqual(ids('inactive'), ['ended', 'past', 'counted', 'last-count', 'until', 'explicit'])
  assert.equal(isRecurringTransactionActive(recurrences[0], now), true)
  assert.equal(isRecurringTransactionActive(recurrences[2], now), false)
  assert.deepEqual(filterRecurringTransactions([], 'inactive', now), [])
  assert.equal(isRecurringTransactionActive(recurrences[7], date(2024, 3, 15, 11)), true)
})

test('sorts recurrences by next upcoming occurrence with finished ones last', () => {
  const now = date(2024, 3, 15, 18)
  const monthlyOn = (id, day, overrides = {}) =>
    transaction({ id, timestamp: date(2024, 1, day).toSeconds(), ...overrides })
  const recurrences = [
    monthlyOn('ended', 16, { endDate: date(2024, 3, 1).toSeconds() }),
    monthlyOn('next-month', 14),
    monthlyOn('skipped', 16, {
      excludedOccurrences: { [recurringOccurrenceKey(date(2024, 3, 16).toSeconds())]: true }
    }),
    monthlyOn('tomorrow', 16),
    monthlyOn('future-start', 1, { timestamp: date(2024, 3, 20).toSeconds() }),
    monthlyOn('finished', 10, { rrule: 'FREQ=MONTHLY;COUNT=2' }),
    monthlyOn('today', 15)
  ]
  const original = [...recurrences]

  assert.deepEqual(
    sortRecurringTransactionsByNextOccurrence(recurrences, now).map((item) => item.id),
    ['today', 'tomorrow', 'future-start', 'next-month', 'skipped', 'ended', 'finished']
  )
  assert.deepEqual(recurrences, original)
})

test('recurrence status reacts to the filter context and source list updates', async () => {
  const { useFilters } = await server.ssrLoadModule('/src/composables/filters.ts')
  const { computed } = await import('vue')
  const context = useFilters({ byRecurrenceStatus: { status: 'active' } })
  const recurrences = ref([transaction({ id: 'ongoing' })])
  const now = date(2024, 3, 15)
  const filtered = computed(() =>
    filterRecurringTransactions(recurrences.value, context.filters.value.byRecurrenceStatus?.status ?? 'active', now)
  )

  assert.equal(filtered.value.length, 1)
  assert.deepEqual(filtered.value.map((item) => item.id), ['ongoing'])
  recurrences.value.push(transaction({ id: 'ended', endDate: date(2024, 3, 14).toSeconds() }))
  assert.deepEqual(filtered.value.map((item) => item.id), ['ongoing'])
  context.setFilter('byRecurrenceStatus', { status: 'inactive' })
  assert.deepEqual(filtered.value.map((item) => item.id), ['ended'])
  context.setFilter('byRecurrenceStatus', { status: 'all' })
  assert.deepEqual(filtered.value.map((item) => item.id), ['ongoing', 'ended'])
  context.setFilter('byRecurrenceStatus', { status: 'active' })
  assert.deepEqual(filtered.value.map((item) => item.id), ['ongoing'])
  context.clearFilters()
  assert.deepEqual(filtered.value.map((item) => item.id), ['ongoing'])
})

test('category filters combine with recurrence status and react to selections and list updates', async () => {
  const { useFilters } = await server.ssrLoadModule('/src/composables/filters.ts')
  const { computed, unref } = await import('vue')
  const context = useFilters({ byRecurrenceStatus: { status: 'active' } })
  const now = date(2024, 3, 15)
  const recurrences = ref([
    transaction({ id: 'rent', category: 'home' }),
    transaction({ id: 'groceries', category: 'groceries' }),
    transaction({ id: 'old-rent', category: 'home', endDate: date(2024, 3, 14).toSeconds() }),
    transaction({ id: 'old-groceries', category: 'groceries', endDate: date(2024, 3, 14).toSeconds() }),
    transaction({ id: 'other', category: 'other' })
  ])
  const filtered = computed(() =>
    filterRecurringTransactions(
      recurrences.value,
      unref(context.filters.value.byRecurrenceStatus?.status),
      now,
      unref(context.filters.value.byCategory?.categories)
    )
  )
  const ids = () => filtered.value.map((item) => item.id)

  assert.deepEqual(ids(), ['rent', 'groceries', 'other'])
  assert.deepEqual(filterRecurringTransactions(recurrences.value, 'all', now, []).map((item) => item.id),
    recurrences.value.map((item) => item.id))
  context.toggleCategory('home')
  assert.deepEqual(ids(), ['rent'])
  context.toggleCategory('groceries')
  assert.deepEqual(ids(), ['rent', 'groceries'])
  context.setFilter('byRecurrenceStatus', { status: 'inactive' })
  assert.deepEqual(ids(), ['old-rent', 'old-groceries'])
  context.toggleCategory('home')
  assert.deepEqual(ids(), ['old-groceries'])
  context.setFilter('byRecurrenceStatus', { status: 'all' })
  assert.deepEqual(ids(), ['groceries', 'old-groceries'])
  recurrences.value.push(transaction({ id: 'new-groceries', category: 'groceries' }))
  assert.deepEqual(ids(), ['groceries', 'old-groceries', 'new-groceries'])
  recurrences.value[1].category = 'other'
  assert.deepEqual(ids(), ['old-groceries', 'new-groceries'])
  context.toggleCategory('groceries')
  assert.equal(context.hasFilter('byCategory'), false)
  assert.deepEqual(ids(), recurrences.value.map((item) => item.id))

  const categories = ref(['other'])
  context.setFilter('byCategory', { categories })
  assert.deepEqual(ids(), ['groceries', 'other'])
  categories.value.push('home')
  assert.deepEqual(ids(), ['rent', 'groceries', 'old-rent', 'other'])
  context.clearFilters()
  assert.deepEqual(ids(), ['rent', 'groceries', 'other', 'new-groceries'])
})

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
      timestamp: date(2024, month, 15).toSeconds(),
      confirmed: false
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
  assert.equal(first.confirmed, false)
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
  const standaloneId = '-push-id'
  const exclusionKey = recurringOccurrenceKey(original)
  const updates = getRecurringOccurrenceUpdates(recurring.id, original, standaloneId, edited)
  assert.deepEqual(updates, {
    [`data/finance/transactions/${standaloneId}`]: {
      ...edited,
      confirmed: true,
      recurrenceId: recurring.id,
      occurrenceTimestamp: original
    },
    [`data/finance/recurrences/${recurring.id}/excludedOccurrences/${exclusionKey}`]: true,
    [`data/finance/recurrences/${recurring.id}/occurrenceTransactions/${exclusionKey}`]: standaloneId
  })
  assert.deepEqual(
    getRecurringOccurrenceUpdates(recurring.id, original, standaloneId, {
      ...edited,
      confirmed: false,
      id: recurringTransactionId(recurring.id, original)
    }),
    updates
  )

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

test('confirming an unedited occurrence preserves its data and marks only the standalone copy confirmed', () => {
  const recurring = transaction()
  const timestamp = date(2024, 2, 15).toSeconds()
  const occurrence = getRecurringTransactionOccurrence(recurring, timestamp)
  const updates = getRecurringOccurrenceUpdates(recurring.id, timestamp, '-push-id', occurrence)

  assert.equal(occurrence.confirmed, false)
  assert.deepEqual(updates['data/finance/transactions/-push-id'], {
    amount: occurrence.amount,
    category: occurrence.category,
    name: occurrence.name,
    notes: occurrence.notes,
    paid_by: occurrence.paid_by,
    timestamp,
    confirmed: true,
    recurrenceId: recurring.id,
    occurrenceTimestamp: timestamp
  })
  assert.equal(
    updates[`data/finance/recurrences/${recurring.id}/excludedOccurrences/${recurringOccurrenceKey(timestamp)}`],
    true
  )
  assert.equal(
    getRecurringTransactionOccurrence(
      { ...recurring, excludedOccurrences: { [recurringOccurrenceKey(timestamp)]: true } },
      timestamp
    ),
    undefined
  )
  assert.equal(
    getRecurringTransactionOccurrence(recurring, date(2024, 3, 15).toSeconds()).confirmed,
    false
  )
  assert.equal(recurring.confirmed, undefined)
})

test('confirmed occurrence snapshots preserve the standalone ID when VueFire adds it as a non-enumerable property', () => {
  const recurring = transaction()
  const timestamp = date(2024, 2, 15).toSeconds()
  const occurrence = { recurrenceId: recurring.id, timestamp }
  const standaloneId = '-push-id'
  const generated = getRecurringTransactionOccurrence(recurring, timestamp)
  assert.equal(resolveRecurringTransactionOccurrence(occurrence, recurring, null).id, generated.id)
  assert.equal(resolveRecurringTransactionOccurrence(occurrence, recurring, null).confirmed, false)

  const snapshot = Object.defineProperty(
    { amount: -1250, category: 'housing', name: 'Rent', notes: '', paid_by: 'joint-account', timestamp },
    'id',
    { value: standaloneId }
  )
  assert.equal(Object.keys(snapshot).includes('id'), false)
  const resolved = resolveRecurringTransactionOccurrence(occurrence, recurring, snapshot)
  assert.equal(resolved.id, standaloneId)
  assert.equal(resolved.confirmed, true)
  assert.equal(parseRecurringTransactionId(resolved.id), undefined)
  assert.deepEqual(resolveRecurringTransactionOccurrence(occurrence, null, snapshot), resolved)
  assert.equal(resolveRecurringTransactionOccurrence(occurrence, null, null), undefined)
  assert.equal(parseRecurringTransactionId(undefined), undefined)
  assert.equal(parseRecurringTransactionId(null), undefined)
})

test('unconfirming deletes only the standalone and restores its original occurrence', () => {
  const recurring = transaction({
    id: 'rent:home-with-dashes',
    timestamp: date(2024, 1, 15, 12, 0, 0, 125).toSeconds()
  })
  const original = date(2024, 2, 15, 12, 0, 0, 125).toSeconds()
  const other = date(2024, 3, 15, 12, 0, 0, 125).toSeconds()
  const standaloneId = '-push-id'
  const originalId = recurringTransactionId(recurring.id, original)
  const edits = { ...getRecurringTransactionOccurrence(recurring, original), timestamp: date(2024, 4, 20).toSeconds() }
  const confirmed = getRecurringOccurrenceUpdates(recurring.id, original, standaloneId, edits)
  const exclusion = `data/finance/recurrences/${recurring.id}/excludedOccurrences/${recurringOccurrenceKey(original)}`
  const index = `data/finance/recurrences/${recurring.id}/occurrenceTransactions/${recurringOccurrenceKey(original)}`
  const otherExclusion = `data/finance/recurrences/${recurring.id}/excludedOccurrences/${recurringOccurrenceKey(other)}`

  const unconfirmed = getRecurringOccurrenceUnconfirmationUpdates(recurring.id, original, standaloneId)
  assert.deepEqual(unconfirmed, {
    [`data/finance/transactions/${standaloneId}`]: null,
    [exclusion]: null,
    [index]: null
  })
  assert.equal(unconfirmed[otherExclusion], undefined)

  const stored = {
    ...confirmed,
    [otherExclusion]: true
  }
  for (const [path, value] of Object.entries(unconfirmed)) {
    if (value === null) delete stored[path]
  }
  assert.equal(stored[`data/finance/transactions/${standaloneId}`], undefined)
  assert.equal(stored[exclusion], undefined)
  assert.equal(stored[otherExclusion], true)
  const restored = getRecurringTransactionOccurrence(recurring, original)
  assert.equal(restored.id, originalId)
  assert.equal(restored.timestamp, original)
  assert.equal(restored.confirmed, false)
  assert.equal(restored.name, recurring.name)
})

test('standalone occurrences reference their parent, falling back to legacy IDs', () => {
  const original = date(2024, 2, 15, 12, 0, 0, 125).toSeconds()
  const linked = { id: '-push-id', recurrenceId: 'rent', occurrenceTimestamp: original }
  const legacyId = legacyStandaloneRecurringTransactionId('rent:home', original)

  assert.deepEqual(getOccurrenceReferences(linked), [{ recurrenceId: 'rent', timestamp: original }])
  assert.deepEqual(getOccurrenceReferences({ ...linked, id: legacyId }), [
    { recurrenceId: 'rent', timestamp: original }
  ])
  assert.deepEqual(getOccurrenceReferences({ id: legacyId }), [
    { recurrenceId: 'rent:home', timestamp: original }
  ])
  assert.deepEqual(getOccurrenceReferences({ id: '-push-id' }), [])
  assert.equal(isRecurringOccurrence(linked), true)
  assert.equal(isRecurringOccurrence({ id: legacyId }), true)
  assert.equal(isRecurringOccurrence({ id: recurringTransactionId('rent', original) }), true)
  assert.equal(isRecurringOccurrence({ id: '-push-id' }), false)

  const reference = { recurrenceId: 'rent', timestamp: original }
  const key = recurringOccurrenceKey(original)
  assert.equal(
    getStandaloneOccurrenceId({ occurrenceTransactions: { [key]: '-push-id' } }, reference),
    '-push-id'
  )
  assert.equal(
    getStandaloneOccurrenceId({}, reference),
    legacyStandaloneRecurringTransactionId('rent', original)
  )

  assert.deepEqual(parseLegacyStandaloneRecurringTransactionId(legacyId), {
    recurrenceId: 'rent:home',
    timestamp: original
  })
  for (const id of [
    recurringTransactionId('rent', original),
    'ordinary',
    'recurring-rent-invalid',
    'recurring-%FF-1700000000000'
  ]) {
    assert.equal(parseLegacyStandaloneRecurringTransactionId(id), undefined)
  }
  assert.deepEqual(
    parseLegacyStandaloneRecurringTransactionId(
      legacyStandaloneRecurringTransactionId('rent home/one', -125)
    ),
    { recurrenceId: 'rent home/one', timestamp: -125 }
  )
  assert.deepEqual(
    legacyStandaloneRecurringTransactionCandidates(
      legacyStandaloneRecurringTransactionId('rent-', original)
    ),
    [
      { recurrenceId: 'rent-', timestamp: original },
      { recurrenceId: 'rent', timestamp: -original }
    ]
  )
  assert.deepEqual(
    parseLegacyStandaloneRecurringTransactionId(legacyStandaloneRecurringTransactionId('rent-', 0)),
    { recurrenceId: 'rent-', timestamp: 0 }
  )
})

test('confirmation preserves an unavailable amount without turning it into zero', () => {
  const recurring = transaction({ amount: undefined })
  const occurrence = getRecurringTransactionOccurrence(recurring, recurring.timestamp)
  const updates = getRecurringOccurrenceUpdates(
    recurring.id,
    recurring.timestamp,
    '-push-id',
    occurrence
  )
  const standalone = updates['data/finance/transactions/-push-id']

  assert.equal(occurrence.confirmed, false)
  assert.equal(standalone.confirmed, true)
  assert.equal(Object.hasOwn(standalone, 'amount'), false)
})

test('exclusions for different occurrences are stored independently', () => {
  const recurring = transaction()
  const first = date(2024, 2, 15).toSeconds()
  const second = date(2024, 3, 15).toSeconds()
  const edits = { ...recurring }
  delete edits.id
  delete edits.rrule
  const firstUpdate = getRecurringOccurrenceUpdates(recurring.id, first, '-first', edits)
  const secondUpdate = getRecurringOccurrenceUpdates(recurring.id, second, '-second', edits)
  assert.equal(Object.keys(firstUpdate).length, 3)
  assert.equal(Object.keys(secondUpdate).length, 3)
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

test('deleting an occurrence excludes only its date and never writes a standalone transaction', () => {
  const recurring = transaction({ timestamp: date(2024, 1, 15, 12, 0, 0, 125).toSeconds() })
  const first = date(2024, 2, 15, 12, 0, 0, 125).toSeconds()
  const second = date(2024, 3, 15, 12, 0, 0, 125).toSeconds()
  const updates = getRecurringOccurrenceDeletionUpdates(recurring.id, first)
  const key = `data/finance/recurrences/${recurring.id}/excludedOccurrences/${recurringOccurrenceKey(first)}`
  assert.deepEqual(updates, { [key]: true })
  assert.deepEqual(getRecurringOccurrenceDeletionUpdates(recurring.id, first), updates)
  assert.equal(getRecurringTransactionOccurrence(recurring, first).timestamp, first)

  const excluded = {
    ...recurring,
    excludedOccurrences: {
      [recurringOccurrenceKey(second)]: true,
      [recurringOccurrenceKey(first)]: true
    }
  }
  assert.equal(getRecurringTransactionOccurrence(excluded, first), undefined)
  assert.equal(getRecurringTransactionOccurrence(excluded, second), undefined)
  assert.deepEqual(
    expand(
      [excluded, transaction({ id: 'other', timestamp: recurring.timestamp })],
      date(2024, 1, 1),
      date(2024, 5, 1)
    )
      .filter((item) => item.id.startsWith('recurrence:rent:'))
      .map((item) => item.timestamp),
    [recurring.timestamp, date(2024, 4, 15, 12, 0, 0, 125).toSeconds()]
  )
  assert.ok(
    expand(
      [excluded, transaction({ id: 'other', timestamp: recurring.timestamp })],
      date(2024, 2, 1),
      date(2024, 2, 29)
    ).some((item) => item.id === recurringTransactionId('other', first))
  )
})

test('recurrence settings are described in words', () => {
  const describe = (overrides) => describeRecurrence(recurrenceSettings(overrides))
  assert.equal(describe({}), 'every month on the same date')
  assert.equal(
    describe({ interval: '2', monthlyDay: 'last' }),
    'every 2 months on the last day'
  )
  // Weekdays are listed in order, however they were chosen.
  assert.equal(
    describe({ frequency: 'WEEKLY', weekdays: ['TH', 'MO'] }),
    'every week on Mon, Thu'
  )
  assert.equal(describe({ frequency: 'DAILY', end: 'count', count: '3' }), 'every day 3 times')
  assert.equal(
    describe({ frequency: 'YEARLY', end: 'date', until: '2027-03-01' }),
    'every year until Mar 1, 2027'
  )
  // What is not filled in yet is left out.
  assert.equal(describe({ frequency: 'DAILY', interval: '', end: 'count', count: '' }), 'every day')
})
