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

const { getFinishedAverage, getSpendingTrend, getTopPlaces, splitLargest } =
  await server.ssrLoadModule('/src/lib/trends.ts')
const { DateTime } = await server.ssrLoadModule('luxon')

const now = DateTime.local(2026, 6, 15, 12)
let id = 0
const tx = (category, amount, month, day = 10, name = category, extra = {}) => ({
  id: `tx-${id++}`,
  category,
  amount,
  name,
  timestamp: DateTime.local(2026, month, day, 9).toSeconds(),
  ...extra
})
const category = (id, type = 'want') => ({ id, name: id, type })

test('trends cover the finished months and the current one so far', () => {
  const categories = [category('pets', 'need'), category('income', 'save'), category('transfer')]
  const trend = getSpendingTrend(
    [
      tx('pets', -99, 3),
      tx('pets', -30, 4),
      tx('pets', -20, 5),
      tx('pets', -5, 6),
      // Scheduled for later this month
      tx('pets', -1000, 6, 20),
      tx('income', 500, 5),
      tx('transfer', -700, 5)
    ],
    categories,
    2,
    now
  )
  assert.deepEqual(
    trend.months.map((month) => month.toISODate()),
    ['2026-04-01', '2026-05-01', '2026-06-01']
  )
  assert.deepEqual(trend.totals, [30, 20, 5])
  assert.deepEqual(trend.income, [0, 500, 0])
  // The current month is left out.
  assert.equal(getFinishedAverage(trend.totals), 25)
})

test('the five largest categories stand alone, in a fixed order', () => {
  const amounts = { utilities: 60, restaurants: 50, home: 90, pets: 1, groceries: 40, travel: 70 }
  const trend = getSpendingTrend(
    Object.entries(amounts).map(([id, amount]) => tx(id, -amount, 5)),
    [...Object.keys(amounts), 'unused'].map((id) => category(id)),
    1,
    now
  )
  const { largest, smaller } = splitLargest(trend.categories)
  assert.deepEqual(
    largest.map(({ id }) => id),
    ['home', 'groceries', 'restaurants', 'travel', 'utilities']
  )
  assert.deepEqual(
    smaller.map(({ id }) => id),
    ['pets']
  )
  assert.deepEqual(trend.totals, [311, 0])
})

test('the largest categories can be those of one month', () => {
  const amounts = { utilities: 60, restaurants: 50, home: 90, pets: 1, groceries: 40, travel: 70 }
  const { categories } = getSpendingTrend(
    [...Object.entries(amounts).map(([id, amount]) => tx(id, -amount, 4)), tx('pets', -30, 5)],
    Object.keys(amounts).map((id) => category(id)),
    2,
    now
  )
  const ids = (month) => {
    const { largest, smaller } = splitLargest(categories, month)
    return [largest.map(({ id }) => id), smaller.map(({ id }) => id)]
  }
  assert.deepEqual(ids(0)[1], ['pets'])
  // Nothing else was spent in May, so the rest keep their overall order.
  assert.deepEqual(ids(1), [['home', 'restaurants', 'travel', 'utilities', 'pets'], ['groceries']])
})

test('spending is split into needs and wants, and savings when there are any', () => {
  const categories = [category('home', 'need'), category('travel'), category('fund', 'save')]
  const spending = [tx('home', -100, 5), tx('travel', -40, 5)]
  const types = (transactions) =>
    getSpendingTrend(transactions, categories, 1, now).types.map(({ id, totals }) => [
      id,
      totals[0]
    ])
  assert.deepEqual(types(spending), [
    ['need', 100],
    ['want', 40]
  ])
  assert.deepEqual(types([...spending, tx('fund', -25, 5)]).at(-1), ['save', 25])
})

test('places are grouped by name, largest first', () => {
  const places = getTopPlaces(
    [
      tx('groceries', -40, 4, 1, 'corner  market '),
      tx('groceries', -50, 5, 2, 'Corner Market'),
      // A refund is not another purchase
      tx('groceries', 10, 5, 3, 'Corner Market'),
      tx('restaurants', -60, 5, 4, 'Thai Garden')
    ],
    2,
    undefined,
    now
  )
  assert.deepEqual(places, [
    { name: 'Corner Market', category: 'groceries', total: 80, count: 2 },
    { name: 'Thai Garden', category: 'restaurants', total: 60, count: 1 }
  ])
})

test('places leave out other months, income, and transfers', () => {
  const transactions = [
    tx('groceries', -1, 3, 31, 'Too early'),
    tx('groceries', -1, 6, 1, 'Not finished'),
    tx('income', -1, 5, 1, 'Correction'),
    tx('transfer', -1, 5, 1, 'Savings account'),
    tx('home', -1, 5, 1, 'Rent', { recurrenceId: 'rent', occurrenceTimestamp: 1 }),
    tx('groceries', -1, 4, 1, 'Market'),
    tx('pets', -2, 5, 31, 'Pet shop')
  ]
  const names = (...args) => getTopPlaces(transactions, 2, ...args).map(({ name }) => name)
  assert.deepEqual(names(undefined, now), ['Pet shop', 'Market', 'Rent'])
  assert.deepEqual(names('groceries', now), ['Market'])
  assert.deepEqual(names(undefined, now, 1), ['Pet shop'])
})
