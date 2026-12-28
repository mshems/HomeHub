import { initializeApp } from 'firebase/app'
import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { createServer } from 'vite'
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { VueFire } from 'vuefire'

const server = await createServer({
  server: { middlewareMode: true, watch: null, ws: false },
  // Leave the dev server's dependency cache alone
  optimizeDeps: { noDiscovery: true, include: [] },
  ssr: { noExternal: ['rrule'] },
  logLevel: 'error',
  appType: 'custom'
})
after(() => server.close())

const { default: TransactionListItem } = await server.ssrLoadModule(
  '/src/components/finance/tx/TransactionListItem.vue'
)
const { recurringTransactionId, legacyStandaloneRecurringTransactionId } =
  await server.ssrLoadModule('/src/lib/recurrences.ts')
const firebaseApp = initializeApp(
  { projectId: 'transaction-list-test', databaseURL: 'https://transaction-list-test.firebaseio.com' },
  'transaction-list-test'
)
const transaction = {
  id: 'ordinary',
  name: 'Transaction',
  amount: -10,
  category: '',
  paid_by: '',
  notes: 'Notes',
  timestamp: 1705320000
}

async function render(transaction) {
  const app = createSSRApp({ render: () => h(TransactionListItem, { transaction }) })
  app.use(VueFire, { firebaseApp })
  return renderToString(app)
}

test('only unconfirmed recurring occurrences are shown as pending', async () => {
  const generated = recurringTransactionId('rent', transaction.timestamp)
  const standalone = legacyStandaloneRecurringTransactionId('rent', transaction.timestamp)
  for (const [id, confirmed, pending] of [
    [generated, undefined, true],
    [generated, false, true],
    [generated, true, false],
    [standalone, true, false],
    [transaction.id, false, false],
    [transaction.id, undefined, false]
  ]) {
    const html = await render({ ...transaction, id, confirmed })
    assert.equal(/\boutline-warning-typography\/50/.test(html), pending)
    assert.equal(/\bUnconfirmed\b/.test(html), pending)
    if (confirmed === true) assert.match(html, /text-positive-typography[^"]*"[^>]*aria-label="Confirmed occurrence"/)
  }
})

test('only income is colored and signed', async () => {
  const expense = await render(transaction)
  assert.match(expense, /(?<!\+)\$10\.00/)
  assert.doesNotMatch(expense, /text-(positive|negative)-typography/)
  const income = await render({ ...transaction, amount: 10 })
  assert.match(income, /text-positive-typography/)
  assert.match(income, /\+\$10\.00/)
})

test('linked standalone occurrences show the recurring icon', async () => {
  const icon = /aria-label="Recurring transaction"/
  const linked = { recurrenceId: 'rent', occurrenceTimestamp: transaction.timestamp }
  assert.match(await render({ ...transaction, ...linked, confirmed: true }), icon)
  assert.doesNotMatch(await render(transaction), icon)
})
