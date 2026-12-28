import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { createServer } from 'vite'
import { createSSRApp, h } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { renderToString } from 'vue/server-renderer'

const server = await createServer({
  server: { middlewareMode: true, watch: null, ws: false },
  // Leave the dev server's dependency cache alone
  optimizeDeps: { noDiscovery: true, include: [] },
  logLevel: 'error',
  appType: 'custom'
})
after(() => server.close())

const { default: FinanceTabs } = await server.ssrLoadModule(
  '/src/components/finance/FinanceTabs.vue'
)

const render = async (location) => {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      ['finance', '/finance'],
      ['transactions-list', '/finance/transactions'],
      ['transaction-metrics', '/finance/transactions/metrics'],
      ['recurrences', '/finance/recurrences'],
      ['budgets', '/finance/budgets']
    ].map(([name, path]) => ({ name, path, component: {} }))
  })
  await router.push(location)
  const app = createSSRApp({ render: () => h(FinanceTabs) })
  app.use(router)
  const html = await renderToString(app)
  return [...html.matchAll(/<a [^>]*>/g)].map(([link]) => ({
    href: link.match(/href="([^"]*)"/)[1].replaceAll('&amp;', '&'),
    current: link.includes('aria-current="page"')
  }))
}

test('finance tabs carry the chosen month and mark the current tab', async () => {
  assert.deepEqual(await render('/finance/transactions/metrics?m=3&y=2025&extra=1'), [
    { href: '/finance', current: false },
    { href: '/finance/transactions?m=3&y=2025', current: false },
    { href: '/finance/transactions/metrics?m=3&y=2025', current: true },
    { href: '/finance/recurrences?m=3&y=2025', current: false },
    { href: '/finance/budgets?m=3&y=2025', current: false }
  ])
})

test('without a chosen month the tabs link to the current one', async () => {
  const links = await render('/finance/recurrences')
  assert.deepEqual(
    links.map((link) => link.href),
    [
      '/finance',
      '/finance/transactions',
      '/finance/transactions/metrics',
      '/finance/recurrences',
      '/finance/budgets'
    ]
  )
})
