import assert from 'node:assert/strict'
import { DateTime } from 'luxon'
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

const { default: MonthHeader } = await server.ssrLoadModule(
  '/src/components/finance/MonthHeader.vue'
)

const heading = async (date) => {
  const html = await renderToString(createSSRApp({ render: () => h(MonthHeader, { date }) }))
  return html.match(/<h1[^>]*>(.*?)<\/h1>/s)[1].replace(/<!--.*?-->/g, '')
}

test('a month in another year gets a short title for phones', async () => {
  const html = await heading(DateTime.fromObject({ year: 2020, month: 9 }))
  assert.match(html, /<span class="sm:hidden">Sep 2020<\/span>/)
  assert.match(html, /<span class="hidden sm:inline">September 2020<\/span>/)
})

test('a month in the current year is named once, without the year', async () => {
  const date = DateTime.now().set({ month: 9, day: 1 })
  assert.equal((await heading(date)).trim(), 'September')
})
