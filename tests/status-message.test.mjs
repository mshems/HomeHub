import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { createServer } from 'vite'
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'

const server = await createServer({
  server: { middlewareMode: true, watch: null, ws: false },
  optimizeDeps: { noDiscovery: true, include: [] },
  logLevel: 'error',
  appType: 'custom'
})
after(() => server.close())

const { default: StatusMessage } = await server.ssrLoadModule(
  '/src/components/layout/StatusMessage.vue'
)

const customIcon = { render: () => h('svg', { 'data-custom-icon': '' }) }
const render = (props) =>
  renderToString(createSSRApp({ render: () => h(StatusMessage, props, () => 'Message') }))

test('the default icon and role still follow the kind', async () => {
  const loading = await render({ kind: 'loading' })
  assert.match(loading, /role="status"/)
  assert.match(loading, /animate-spin/)
  const empty = await render({})
  assert.match(empty, /text-warning-typography/)
  const error = await render({ kind: 'error' })
  assert.match(error, /role="alert"/)
  assert.doesNotMatch(error, /text-warning-typography/)
})

test('a passed icon replaces the default while retaining kind-specific styling', async () => {
  const empty = await render({ icon: customIcon })
  assert.match(empty, /data-custom-icon/)
  assert.match(empty, /text-warning-typography/)
  assert.doesNotMatch(empty, /lucide-circle-alert/)

  const loading = await render({ kind: 'loading', icon: customIcon })
  assert.match(loading, /data-custom-icon/)
  assert.match(loading, /animate-spin/)
  assert.doesNotMatch(loading, /lucide-loader-circle/)
})

test('iconColor overrides the kind color without changing the message color', async () => {
  const empty = await render({ icon: customIcon, iconColor: 'text-primary' })
  assert.match(empty, /text-muted-foreground/)
  assert.match(empty, /data-custom-icon[^>]*text-primary/)
  assert.doesNotMatch(empty, /text-warning-typography/)

  const error = await render({ kind: 'error', iconColor: 'text-accent-typography' })
  assert.match(error, /text-negative-typography/)
  assert.match(error, /text-accent-typography/)
})
