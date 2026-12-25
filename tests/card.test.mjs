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

const { default: Card } = await server.ssrLoadModule('/src/components/ui/card/Card.vue')

async function renderCard(props = {}) {
  return renderToString(createSSRApp({ render: () => h(Card, props, () => 'Card content') }))
}

test('cards keep their default colors and only apply a default hover when requested', async () => {
  for (const props of [{}, { variant: 'default' }, { hoverable: false }]) {
    const html = await renderCard(props)
    assert.match(html, /class="rounded-lg bg-card text-card-foreground"/)
    assert.doesNotMatch(html, /hover:/)
    assert.match(html, /Card content/)
  }

  assert.match(await renderCard({ hoverable: true }), /hover:bg-card-focus/)
})

test('colored cards use their matching foreground and optional focus colors', async () => {
  for (const variant of ['positive', 'negative', 'warning']) {
    const html = await renderCard({ variant })
    assert.match(html, new RegExp(`bg-${variant} text-${variant}-foreground`))
    assert.doesNotMatch(html, /bg-card|text-card-foreground|hover:/)

    const hoverable = await renderCard({ variant, hoverable: true })
    assert.match(hoverable, new RegExp(`hover:bg-${variant}-focus`))
    assert.doesNotMatch(hoverable, /hover:bg-card-focus/)

    assert.doesNotMatch(await renderCard({ variant, hoverable: false }), /hover:/)
  }
})

test('custom classes override the variant colors without removing other variant styles', async () => {
  const html = await renderCard({
    variant: 'warning',
    hoverable: true,
    class: 'bg-accent text-accent-foreground p-4'
  })
  assert.match(html, /bg-accent text-accent-foreground p-4/)
  assert.match(html, /hover:bg-warning-focus/)
  assert.doesNotMatch(html, /(?:^|[\s"])bg-warning(?:[\s"]|$)|text-warning-foreground/)
})
