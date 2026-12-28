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

const {
  getAllocatedBudget,
  getCategoryBudgets,
  getBudgetSummary,
  getBudgetUpdates,
  getCategoryStats,
  getSpendingHistory,
  getWeeklySpending
} = await server.ssrLoadModule('/src/lib/budgets.ts')
const { DateTime } = await server.ssrLoadModule('luxon')
const { default: BudgetProgress } = await server.ssrLoadModule(
  '/src/components/finance/BudgetProgress.vue'
)

test('a category is marked as above or below its average, and unmarked when level', async () => {
  const render = (spent) =>
    renderToString(
      createSSRApp({ render: () => h(BudgetProgress, { label: 'Pets', spent, average: 50 }) })
    )
  assert.match(await render(80), /aria-label="Above average"/)
  assert.match(await render(20), /aria-label="Below average"/)
  assert.doesNotMatch(await render(50), /(Above|Below) average/)
})

test('totals each category by month, oldest first, without negative months', () => {
  const on = (month) => DateTime.local(2026, month, 15).toSeconds()
  const history = getSpendingHistory(
    [
      { category: 'pets', amount: -30, timestamp: on(10) },
      { category: 'pets', amount: -20, timestamp: on(12) },
      { category: 'pets', amount: -5, timestamp: on(9) },
      { category: 'home', amount: 40, timestamp: on(12) }
    ],
    DateTime.local(2026, 12, 1),
    3
  )
  assert.deepEqual(history.get('pets'), [30, 0, 20])
  assert.deepEqual(history.get('home'), [0, 0, 0])
})

test('totals spending net of refunds, ignoring income', () => {
  const summary = getBudgetSummary(
    [
      { category: 'groceries', amount: -100 },
      { category: 'groceries', amount: 25 },
      { category: 'pets', amount: -40 },
      { category: 'income', amount: 3000 }
    ],
    [
      { id: 'spending', name: 'Spending', amount: 500 },
      { id: 'groceries', name: 'Groceries', amount: 200 },
      { id: 'travel', name: 'Travel', amount: 300 }
    ]
  )
  assert.deepEqual(summary, {
    spent: 115,
    unbudgeted: 40,
    categories: [
      { id: 'groceries', name: 'Groceries', budget: 200, spent: 75 },
      { id: 'travel', name: 'Travel', budget: 300, spent: 0 }
    ]
  })
})

test('writes only the budgets that changed, removing those set to nothing', () => {
  const before = [
    { id: 'pets', label: 'Pets', budget: 50 },
    { id: 'home', label: 'Home', budget: 200 },
    { id: 'travel', label: 'Travel' },
    { id: 'gifts', label: 'Gifts' }
  ]
  const after = [
    { id: 'pets', label: 'Pets', budget: 0 },
    { id: 'home', label: 'Home', budget: 200 },
    { id: 'travel', label: 'Travel', budget: 300 },
    { id: 'gifts', label: 'Gifts', budget: 0 }
  ]
  assert.deepEqual(getBudgetUpdates(before, after), {
    pets: null,
    'travel/name': 'Travel',
    'travel/amount': 300
  })
})

test('describes one category, leaving scheduled transactions out of the recent ones', () => {
  const on = (month, day) => DateTime.local(2026, month, day).toSeconds()
  const transactions = [
    { id: 'old', category: 'pets', amount: -30, timestamp: on(11, 5) },
    { id: 'new', category: 'pets', amount: -50, timestamp: on(12, 2) },
    { id: 'due', category: 'pets', amount: -10, timestamp: on(12, 28) },
    { id: 'other', category: 'home', amount: -99, timestamp: on(12, 3) }
  ]
  const stats = getCategoryStats(
    transactions,
    'pets',
    DateTime.local(2026, 12, 1),
    3,
    DateTime.local(2026, 12, 15)
  )
  assert.deepEqual(stats.trend, [0, 30, 60])
  assert.equal(stats.spent, 60)
  assert.equal(stats.average, 30)
  assert.equal(stats.perTransaction, 30)
  assert.equal(stats.count, 2)
  assert.deepEqual(
    stats.recent.map(({ id }) => id),
    ['new', 'old']
  )
})

test('totals a category by week, ending with the current week', () => {
  // December 2026 starts on a Tuesday; weeks start on Mondays.
  const on = (day) => DateTime.local(2026, 12, day).toSeconds()
  const weeks = getWeeklySpending(
    [
      { category: 'pets', amount: -10, timestamp: on(6) },
      { category: 'pets', amount: -20, timestamp: on(7) },
      { category: 'pets', amount: -5, timestamp: on(13) },
      { category: 'pets', amount: -99, timestamp: on(21) },
      { category: 'home', amount: -99, timestamp: on(8) }
    ],
    'pets',
    DateTime.local(2026, 12, 1),
    3,
    DateTime.local(2026, 12, 15)
  )
  assert.deepEqual(
    weeks.map(({ start, total }) => [start.day, total]),
    [
      [30, 10],
      [7, 25],
      [14, 0]
    ]
  )
})

test('counts income as money in', () => {
  const history = getSpendingHistory(
    [{ category: 'income', amount: 3000, timestamp: DateTime.local(2026, 12, 1).toSeconds() }],
    DateTime.local(2026, 12, 1),
    1
  )
  assert.deepEqual(history.get('income'), [3000])
})

test('gives "other" whatever the category budgets leave of the spending budget', () => {
  const records = [
    { id: 'spending', name: 'Spending', amount: 1000 },
    { id: 'home', name: 'Home', amount: 600 },
    { id: 'pets', name: 'Pets', amount: '150' },
    { id: 'other', name: 'Other', amount: 999 }
  ]
  const other = (total) => getCategoryBudgets(records, total).find(({ id }) => id === 'other')
  assert.equal(other(1000).amount, 250)
  assert.equal(other(500).amount, 0)
  assert.equal(getAllocatedBudget(records), 750)
  assert.equal(getAllocatedBudget(records, 'home'), 150)
})
