import { initializeApp } from 'firebase/app'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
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

test('muted warning text is visibly softer than the main warning text in both themes', async () => {
  const css = await readFile(new URL('../src/assets/main.css', import.meta.url), 'utf8')
  const [light, dark] = css.split('.dark {')
  const color = (theme, name) =>
    theme.match(new RegExp(`--${name}: hsl\\((\\d+) (\\d+) (\\d+)\\)`)).slice(1).map(Number)

  for (const [theme, direction] of [[light, 1], [dark, -1]]) {
    const [hue, saturation, lightness] = color(theme, 'warning-foreground')
    const [mutedHue, mutedSaturation, mutedLightness] = color(theme, 'warning-muted-foreground')
    assert.equal(mutedHue, hue)
    assert.ok(saturation - mutedSaturation >= 25)
    assert.ok((mutedLightness - lightness) * direction >= 5)
  }
})

test('only unconfirmed recurring occurrences use the muted warning foreground for secondary text', async () => {
  const generated = recurringTransactionId('rent', transaction.timestamp)
  const standalone = legacyStandaloneRecurringTransactionId('rent', transaction.timestamp)
  for (const [id, confirmed, warning] of [
    [generated, undefined, true],
    [generated, false, true],
    [generated, true, false],
    [standalone, true, false],
    [transaction.id, false, false],
    [transaction.id, undefined, false]
  ]) {
    const html = await render({ ...transaction, id, confirmed })
    const muted = warning ? 'text-warning-muted-foreground' : 'text-muted-foreground'
    const opposite = warning ? 'text-muted-foreground' : 'text-warning-muted-foreground'
    assert.equal(html.match(new RegExp(`(?:^|[\\s"])${muted}(?=[\\s"])`, 'g'))?.length, 2)
    assert.doesNotMatch(html, new RegExp(`(?:^|[\\s"])${opposite}(?:[\\s"]|$)`))
    assert.match(html, /class="[^"]*\bellipsis\b[^"]*"/)
    assert.match(html, /class="[^"]*\bflex items-center font-serif text-sm\b[^"]*"/)
    assert.match(html, /class="[^"]*\bml-2\b[^"]*"/)
    assert.match(html, /text-negative-typography/)
    if (warning) assert.match(html, /bg-warning text-warning-foreground/)
    else assert.match(html, /bg-card text-card-foreground/)
    if (confirmed === true) assert.match(html, /text-positive-typography[^"]*"[^>]*aria-label="Confirmed occurrence"/)
  }
})

test('linked standalone occurrences show the recurring icon', async () => {
  const icon = /aria-label="Recurring transaction"/
  const linked = { recurrenceId: 'rent', occurrenceTimestamp: transaction.timestamp }
  assert.match(await render({ ...transaction, ...linked, confirmed: true }), icon)
  assert.doesNotMatch(await render(transaction), icon)
})
