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
const { getCashFlow, getSpendingByCategory, getRecentTransactions, getUpcomingTransactions } =
  await server.ssrLoadModule('/src/lib/financeSummary.ts')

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
