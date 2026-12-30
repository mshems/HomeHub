import { DateTime } from 'luxon'
import assert from 'node:assert/strict'
import { after, beforeEach, mock, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'
import { effectScope, nextTick, ref } from 'vue'

import { runSetup } from './fakes/setup.js'

const fake = fileURLToPath(new URL('./fakes/reads.js', import.meta.url))
const server = await createServer({
  server: { middlewareMode: true, watch: null, ws: false },
  // Leave the dev server's dependency cache alone
  optimizeDeps: { noDiscovery: true, include: [] },
  resolve: { alias: { 'firebase/database': fake, vuefire: fake } },
  ssr: { noExternal: ['rrule'] },
  logLevel: 'error',
  appType: 'custom'
})
after(() => server.close())

const { reads } = await server.ssrLoadModule(fake)
const { useRecipes } = await server.ssrLoadModule('/src/composables/recipes.ts')
const { useRecurrenceTransactions, useTransactions, useTransactionsInWindow } = await server.ssrLoadModule('/src/composables/transactions.ts')
const { usePlannedDates } = await server.ssrLoadModule('/src/composables/mealprep.ts')
const { createKeeper } = await server.ssrLoadModule('/src/lib/keepLoaded.ts')
const load = async (path) => (await server.ssrLoadModule(path)).default

beforeEach(() => (reads.length = 0))

test('saving recipes and transactions does not load them all', () => {
  assert.equal(typeof useRecipes().update, 'function')
  assert.equal(typeof useTransactions().update, 'function')
  assert.deepEqual(reads, [])
})

test('the meal dialog loads recipes once it is opened', async () => {
  const { state, unmount } = runSetup(await load('/src/components/mealprep/MealPrepDialog.vue'), {})
  assert.deepEqual(reads, [])
  for (const open of [true, false, true]) {
    state.open = open
    await nextTick()
  }
  assert.deepEqual(reads, [{ path: 'data/recipes' }])
  unmount()
})

test('tag suggestions are loaded once tags are edited', async () => {
  const recipe = { id: 'soup', tags: ['soup'] }
  const { state, unmount } = runSetup(await load('/src/components/recipes/RecipeTags.vue'), {
    recipe
  })
  assert.deepEqual(reads, [])
  state.startEditing()
  await nextTick()
  assert.deepEqual(reads, [{ path: 'data/recipes' }])
  unmount()
})

test('planned dates read a year of the meal plan, once logged in', async () => {
  const enabled = ref(false)
  usePlannedDates('soup', enabled)
  assert.deepEqual(reads, [])
  enabled.value = true
  await nextTick()
  const from = DateTime.now().minus({ years: 1 }).toISODate()
  assert.deepEqual(reads, [{ path: 'data/mealprep', by: 'key', from }])
})

const years = (first, last = first) => ({
  path: 'data/finance/transactions',
  by: 'timestamp',
  from: DateTime.local(first, 1, 1).toSeconds(),
  to: DateTime.local(last, 12, 31).endOf('day').toSeconds()
})
const loadedYears = () => reads.filter(({ path }) => path === 'data/finance/transactions')

test('transactions load by whole years, each once while paging', async () => {
  const month = ref(DateTime.local(2026, 3, 1))
  const { data } = useTransactionsInWindow(month, () => month.value.endOf('month'))
  assert.deepEqual(data.value, [])
  assert.deepEqual(loadedYears(), [years(2026)])
  for (const [y, m] of [
    [2026, 1],
    [2025, 12],
    [2026, 2],
    [2027, 1]
  ]) {
    month.value = DateTime.local(y, m, 1)
    await nextTick()
  }
  assert.deepEqual(loadedYears(), [years(2026), years(2025), years(2027)])
})

test('an old month loads its own year, not every one since', () => {
  const month = DateTime.local(2022, 5, 1)
  useTransactionsInWindow(month, month.endOf('month'))
  assert.deepEqual(loadedYears(), [years(2022)])
})

test('several years load side by side, and all of history as one range', async () => {
  const end = DateTime.local(2026, 3, 31)
  const start = ref(DateTime.local(2024, 11, 1))
  useTransactionsInWindow(start, end)
  assert.deepEqual(loadedYears(), [years(2024), years(2025), years(2026)])
  start.value = DateTime.local(1970, 1, 1)
  await nextTick()
  assert.deepEqual(loadedYears().slice(3), [years(1970, 2023)])
})

test('years stop loading with the page that needed them', async () => {
  const scope = effectScope()
  const month = ref(DateTime.local(2026, 3, 1))
  scope.run(() => useTransactionsInWindow(month, month))
  scope.stop()
  month.value = DateTime.local(2025, 3, 1)
  await nextTick()
  assert.deepEqual(loadedYears(), [years(2026)])
})

test('a recurrence loads only its own transactions, old and new', () => {
  useRecurrenceTransactions('rent')
  assert.deepEqual(reads, [
    { path: 'data/finance/transactions', by: 'recurrenceId', from: 'rent', to: 'rent' },
    {
      path: 'data/finance/transactions',
      by: 'key',
      from: 'recurring-rent-',
      to: 'recurring-rent-\uf8ff'
    }
  ])
})

test('a list stays subscribed for a while after its last use', () => {
  mock.timers.enable({ apis: ['setTimeout'] })
  let active = 0
  const subscribe = () => {
    active++
    return () => active--
  }
  const keep = createKeeper(1000)
  keep('recipes', subscribe)
  mock.timers.tick(900)
  // Used again, which starts the time over without a second subscription.
  keep('recipes', subscribe)
  assert.equal(active, 1)
  mock.timers.tick(900)
  assert.equal(active, 1)
  mock.timers.tick(100)
  assert.equal(active, 0)
  mock.timers.reset()
})
