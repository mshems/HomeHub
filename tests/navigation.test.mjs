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

const { createNavigation, isConsumedEntry } = await server.ssrLoadModule(
  '/src/composables/navigation.ts'
)
const { createRouter, createMemoryHistory } = await server.ssrLoadModule('vue-router')

const { resolve } = createRouter({
  history: createMemoryHistory(),
  routes: ['/login', '/list', '/items/:id'].map((path) => ({
    path,
    name: path.split('/')[1],
    component: {}
  }))
})

const setup = ({ back = null, failure, isActive } = {}) => {
  const calls = []
  const history = {
    state: { position: 1 },
    replaceState: (state) => calls.push(['consume', state.consumed])
  }
  let hook
  const router = {
    resolve,
    options: { history: { state: { back } } },
    push: async (to) => calls.push(['push', to]),
    replace: async (to) => calls.push(['replace', to]),
    afterEach: (callback) => {
      hook = callback
      return () => (hook = undefined)
    },
    back: () => {
      calls.push(['back'])
      queueMicrotask(() => hook?.(undefined, undefined, failure))
    }
  }
  return { calls, ...createNavigation(router, { browserHistory: history, isActive }) }
}

test('a finished page goes back and is consumed so Forward cannot reopen it', async () => {
  const { calls, exit } = setup({ back: '/list' })
  await exit('/items/1', { consume: true })
  assert.deepEqual(calls, [['consume', true], ['back']])
})

test('a directly opened page, or one reached from login, is replaced instead', async () => {
  for (const back of [null, '/login?redirect=/items/1']) {
    const { calls, exit } = setup({ back })
    await exit('/items/1', { consume: true })
    assert.deepEqual(calls, [['replace', '/items/1']])
  }
})

test('a previous page describing a removed record is swapped for the new one', async () => {
  const stale = setup({ back: '/items/old' })
  await stale.exit('/items/new', { replacing: '/items/old' })
  assert.deepEqual(stale.calls, [['back'], ['replace', '/items/new']])

  const elsewhere = setup({ back: '/list' })
  await elsewhere.exit('/items/new', { replacing: '/items/old' })
  assert.deepEqual(elsewhere.calls, [['back']])

  const blocked = setup({ back: '/items/old', failure: new Error('aborted') })
  await blocked.exit('/items/new', { replacing: '/items/old' })
  assert.deepEqual(blocked.calls, [['back']])
})

test('repeated or stale exits do not go back twice', async () => {
  const { calls, exit } = setup({ back: '/list' })
  await Promise.all([exit('/list'), exit('/list')])
  assert.deepEqual(calls, [['back']])

  const unmounted = setup({ back: '/list', isActive: () => false })
  await unmounted.exit('/list')
  await unmounted.swap('/items/1')
  assert.deepEqual(unmounted.calls, [])
})

test('up goes back to a parent we came from, optionally syncing its query', async () => {
  const cameFrom = setup({ back: '/list?m=2' })
  await cameFrom.up('/list?m=1')
  await cameFrom.up('/list?m=1', { sync: true })
  assert.deepEqual(cameFrom.calls, [['back'], ['back'], ['replace', '/list?m=1']])

  const other = setup({ back: '/items/1' })
  await other.up('/list')
  await other.up('/list', { replace: true })
  assert.deepEqual(other.calls, [
    ['push', '/list'],
    ['replace', '/list']
  ])
})

test('only the entry that was consumed is blocked', () => {
  const state = { consumed: true, current: '/items/1' }
  assert.equal(isConsumedEntry(state, '/items/1'), true)
  assert.equal(isConsumedEntry(state, '/items/2'), false)
  assert.equal(isConsumedEntry({ current: '/items/1' }, '/items/1'), false)
  assert.equal(isConsumedEntry(null, '/items/1'), false)
})
