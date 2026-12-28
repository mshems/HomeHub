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

const { getBudgetSummary } = await server.ssrLoadModule('/src/lib/budgets.ts')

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
