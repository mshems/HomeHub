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

const { getBudgetSummary, getSpendingHistory } = await server.ssrLoadModule('/src/lib/budgets.ts')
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
