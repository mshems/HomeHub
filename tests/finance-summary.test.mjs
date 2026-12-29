import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { createServer } from 'vite'
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'

const server = await createServer({
  server: { middlewareMode: true, watch: null, ws: false },
  // Leave the dev server's dependency cache alone
  optimizeDeps: { noDiscovery: true, include: [] },
  logLevel: 'error',
  appType: 'custom'
})
after(() => server.close())

const { DateTime } = await server.ssrLoadModule('luxon')
const {
  getCashFlow,
  getPeriodTotals,
  getMonthlyCommitment,
  getRecurrencePayments,
  getYearlyAmount,
  getSpendingPace,
  getAxisTicks,
  getRecentTransactions,
  getUpcomingTransactions
} = await server.ssrLoadModule('/src/lib/financeSummary.ts')
const { default: BudgetPace } = await server.ssrLoadModule('/src/components/finance/budgets/BudgetPace.vue')

const now = DateTime.local(2026, 12, 27, 12)
const tx = (id, amount, category = 'other', offset = {}) => ({
  id,
  amount,
  category,
  timestamp: now.plus(offset).toSeconds()
})

test('separates income from spending, ignoring unavailable amounts', () => {
  const transactions = [tx('a', 100), tx('b', '-30.5'), tx('c', undefined), tx('d', -9.5)]
  assert.deepEqual(getCashFlow(transactions), { income: 100, spent: 40, net: 60 })
})

test('totals a period by category, so refunds offset spending', () => {
  const transactions = [
    tx('pay', 100, 'income'),
    tx('rent', -40, 'home'),
    tx('refund', '10', 'home'),
    tx('lastYear', -5, 'home', { years: -1 }),
    tx('nextMonth', -5, 'home', { months: 1 })
  ]
  assert.deepEqual(getPeriodTotals(transactions, now.startOf('year'), now.endOf('month')), {
    income: 100,
    spent: -30,
    net: 70
  })
})

test('transfers are neither spending nor income', () => {
  const transactions = [
    tx('pay', 100, 'income'),
    tx('food', -50, 'groceries'),
    tx('out', -700, 'transfer'),
    tx('in', 20, 'transfer')
  ]
  assert.deepEqual(getPeriodTotals(transactions, now.startOf('month'), now.endOf('month')), {
    income: 100,
    spent: -50,
    net: 50
  })
  const { spent, byDay } = getSpendingPace(transactions, 500, now)
  assert.equal(spent.at(-1), 50)
  assert.deepEqual(byDay[27].map(({ id }) => id), ['food'])
})

test('expects recurring bills on their dates and spreads the rest of the budget', () => {
  const rent = { ...tx('recurrence:rent:1', -690, 'home', { days: -26 }) }
  const { spent, expected, byDay } = getSpendingPace(
    [rent, tx('food', -100, 'groceries'), tx('pay', 500, 'income')],
    1000,
    now
  )
  assert.equal(spent.length, 32)
  assert.equal(spent[1], 690)
  assert.equal(spent[31], 790)
  assert.equal(expected[1], 700)
  assert.equal(expected[31], 1000)
  assert.equal(byDay.length, 32)
  assert.deepEqual(byDay[1], [rent])
  assert.deepEqual(byDay[27].map(({ id }) => id), ['food'])
})

test('puts round amounts on the axis, at most five of them', () => {
  assert.deepEqual(getAxisTicks(4025), [0, 1000, 2000, 3000, 4000])
  assert.deepEqual(getAxisTicks(4000), [0, 1000, 2000, 3000, 4000])
  assert.deepEqual(getAxisTicks(9821), [0, 2000, 4000, 6000, 8000])
  assert.deepEqual(getAxisTicks(1.15), [0, 0.5, 1])
  assert.deepEqual(getAxisTicks(0), [0])
})

const pace = (props) =>
  renderToString(createSSRApp({ render: () => h(BudgetPace, { budget: 1000, today: now, ...props }) }))

test('compares the month with the one before, and names what is still scheduled', async () => {
  const transactions = [
    tx('food', -100, 'groceries'),
    { ...tx('gym', -25, 'activities', { days: 2 }), name: 'Gym' },
    tx('earlier', -70, 'groceries', { months: -1 }),
    tx('afterThe27th', -500, 'groceries', { months: -1, days: 2 })
  ]
  const html = await pace({ transactions })
  assert.match(html, /\$875/)
  assert.match(html, /Still scheduled/)
  assert.match(html, /Gym, Dec 29/)
  assert.match(html, /Spent by Nov 27/)
  assert.match(html, /\$30 more this month/)
})

test('compares whole months once a month is over, and nothing without a month before', async () => {
  const month = now.minus({ months: 1 })
  const transactions = [
    tx('november', -100, 'groceries', { months: -1 }),
    tx('october', -150, 'groceries', { months: -2 })
  ]
  const html = await pace({ transactions, month })
  assert.doesNotMatch(html, /Still scheduled/)
  assert.match(html, /Spent in October/)
  assert.match(html, /\$50 less in November/)
  assert.doesNotMatch(await pace({ transactions: transactions.slice(0, 1), month }), /Spent in October/)
})

test('averages recurring expenses over the coming year', () => {
  const recurrence = (amount, rrule) => ({
    id: rrule,
    amount,
    rrule,
    timestamp: now.minus({ months: 2 }).toSeconds()
  })
  const total = getMonthlyCommitment(
    [
      recurrence(-100, 'FREQ=MONTHLY'),
      recurrence(-120, 'FREQ=YEARLY'),
      recurrence(50, 'FREQ=MONTHLY')
    ],
    now
  )
  assert.deepEqual(total, { income: 50, spent: 110, net: -60 })
})

test('splits recent from upcoming transactions around now', () => {
  const transactions = [
    tx('later', -1, 'other', { days: 30, hours: 6 }),
    tx('soon', -1, 'other', { hours: 1 }),
    tx('tooFar', -1, 'other', { days: 31 }),
    tx('older', -1, 'other', { days: -2 }),
    tx('newer', -1, 'other', { days: -1 })
  ]
  const ids = (list) => list.map(({ id }) => id)

  assert.deepEqual(ids(getUpcomingTransactions(transactions, 30, now)), ['soon', 'later'])
  assert.deepEqual(ids(getRecentTransactions(transactions, 5, now)), ['newer', 'older'])
  assert.deepEqual(ids(getRecentTransactions(transactions, 1, now)), ['newer'])
})

const monthly = (extra = {}) => ({
  ...tx('internet', -65, 'utilities', { months: -3, days: -20 }),
  rrule: 'FREQ=MONTHLY;BYMONTHDAY=7',
  ...extra
})
const occurrenceKey = (date) => String(date.toMillis())

test('prices a year of a recurrence, whichever of its occurrences are confirmed or deleted', () => {
  const next = DateTime.local(2027, 1, 7, 12)
  assert.equal(getYearlyAmount(monthly(), now), -780)
  assert.equal(
    getYearlyAmount(monthly({ excludedOccurrences: { [occurrenceKey(next)]: true } }), now),
    -780
  )
})

test('gives no yearly price for recurrences that stop, repeat yearly, or lack an amount', () => {
  assert.equal(getYearlyAmount(monthly({ endDate: now.plus({ months: 2 }).toSeconds() }), now), undefined)
  assert.equal(getYearlyAmount(monthly({ rrule: 'FREQ=MONTHLY;COUNT=4' }), now), undefined)
  assert.equal(getYearlyAmount(monthly({ rrule: 'FREQ=YEARLY' }), now), undefined)
  assert.equal(getYearlyAmount(monthly({ amount: undefined }), now), undefined)
})

test('lists the payments of a recurrence through today, newest first', () => {
  const november = DateTime.local(2026, 11, 7, 12)
  const recurrence = monthly({ excludedOccurrences: { [occurrenceKey(november)]: true } })
  const confirmed = {
    ...tx('confirmed', -70, 'utilities'),
    timestamp: november.plus({ days: 1 }).toSeconds(),
    recurrenceId: 'internet',
    occurrenceTimestamp: november.toSeconds()
  }
  const payments = getRecurrencePayments(
    recurrence,
    [confirmed, tx('unrelated', -5), { ...confirmed, id: 'other', recurrenceId: 'rent' }],
    now
  )
  assert.deepEqual(
    payments.map(({ timestamp, amount, confirmed }) => [
      DateTime.fromSeconds(timestamp).toISODate(),
      amount,
      confirmed
    ]),
    [
      ['2026-12-07', -65, false],
      ['2026-11-08', -70, true],
      ['2026-10-07', -65, false],
      ['2026-09-07', -65, false]
    ]
  )
  assert.equal(payments[1].id, 'confirmed')
})
