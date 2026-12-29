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

const { default: MonthTotals } = await server.ssrLoadModule(
  '/src/components/finance/MonthTotals.vue'
)

const text = (html) => html.replace(/<!--.*?-->|<[^>]*>/g, '').trim()
const cards = async (props) => {
  const html = await renderToString(createSSRApp({ render: () => h(MonthTotals, props) }))
  return html
    .split('<dt')
    .slice(1)
    .map((card, index) => ({
      label: text(`<dt${card.split('</dt>')[0]}`),
      amount: text(card.split('</dt>')[1].split('</dd>')[0]),
      negative: html.split('<dt')[index].includes('bg-negative')
    }))
}

test('the net comes first, then what came in and went out', async () => {
  assert.deepEqual(await cards({ income: 6100, spent: -2833, net: 3267 }), [
    { label: 'Net gain', amount: '$3,267', negative: false },
    { label: 'In', amount: '$6,100', negative: false },
    { label: 'Out', amount: '$2,833', negative: true }
  ])
})

test('a loss is named and colored as one', async () => {
  const [net] = await cards({ income: 2900, spent: -3412, net: -512 })
  assert.deepEqual(net, { label: 'Net loss', amount: '$512', negative: true })
})

test('nothing gained or lost is neither', async () => {
  const [net] = await cards({ income: 0, spent: 0, net: 0 })
  assert.deepEqual(net, { label: 'Net', amount: '$0', negative: false })
})
