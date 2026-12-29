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
  '/src/components/finance/lists/TransactionListItem.vue'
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
    const unconfirmedIcon = /aria-label="Unconfirmed occurrence"/
    if (pending && confirmed === false) assert.match(html, unconfirmedIcon)
    if (confirmed !== false) assert.doesNotMatch(html, unconfirmedIcon)
    if (confirmed === true) assert.match(html, /text-positive-typography[^"]*"[^>]*aria-label="Confirmed occurrence"/)
  }
})

test('only income amounts are colored', async () => {
  assert.doesNotMatch(await render(transaction), /text-(positive|negative)-typography/)
  assert.match(await render({ ...transaction, amount: 10 }), /text-positive-typography/)
})

test('linked standalone occurrences show the recurring icon', async () => {
  const icon = /aria-label="Recurring transaction"/
  const linked = { recurrenceId: 'rent', occurrenceTimestamp: transaction.timestamp }
  assert.match(await render({ ...transaction, ...linked, confirmed: true }), icon)
  assert.doesNotMatch(await render(transaction), icon)
})
