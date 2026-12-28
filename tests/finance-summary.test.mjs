import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { createServer } from 'vite'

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
  getSpendingPace,
  getSpendingByCategory,
  getRecentTransactions,
  getUpcomingTransactions
} = await server.ssrLoadModule('/src/lib/financeSummary.ts')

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

test('expects recurring bills on their dates and spreads the rest of the budget', () => {
  const rent = { ...tx('recurrence:rent:1', -690, 'home', { days: -26 }) }
  const { spent, expected } = getSpendingPace(
    [rent, tx('food', -100, 'groceries'), tx('pay', 500, 'income')],
    1000,
    now
  )
  assert.equal(spent.length, 32)
  assert.equal(spent[1], 690)
  assert.equal(spent[31], 790)
  assert.equal(expected[1], 700)
  assert.equal(expected[31], 1000)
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

test('ranks expense categories by size and leaves out income', () => {
  const transactions = [
    tx('a', -10, 'pets'),
    tx('b', -25, 'home'),
    tx('c', -20, 'pets'),
    tx('d', 500, 'income')
  ]
  assert.deepEqual(getSpendingByCategory(transactions), [
    { category: 'pets', amount: 30 },
    { category: 'home', amount: 25 }
  ])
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
