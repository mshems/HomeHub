import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { after, test } from 'node:test'
import { createServer } from 'vite'
import { computed, createSSRApp, h, ref } from 'vue'
import { renderToString } from 'vue/server-renderer'

const server = await createServer({
  server: { middlewareMode: true, watch: null, ws: false },
  // Leave the dev server's dependency cache alone
  optimizeDeps: { noDiscovery: true, include: [] },
  ssr: { noExternal: ['rrule'] },
  logLevel: 'error',
  appType: 'custom'
})
after(() => server.close())

const { filterTransactions } = await server.ssrLoadModule('/src/lib/filters.ts')
const {
  getRecurringOccurrenceUpdates,
  legacyStandaloneRecurringTransactionId,
  recurringTransactionId
} = await server.ssrLoadModule('/src/lib/recurrences.ts')
const { useFilters } = await server.ssrLoadModule('/src/composables/filters.ts')
const { useWNS } = await server.ssrLoadModule('/src/composables/wns.ts')

const transaction = (id, category, amount) => ({
  id,
  category,
  amount,
  name: id,
  notes: '',
  paid_by: 'user',
  timestamp: 0
})

test('filters recurring occurrences separately from ordinary and edited standalone transactions', () => {
  const original = 1705320000
  const edits = { ...transaction('edited', 'housing', -1500), timestamp: 1705406400 }
  const updates = getRecurringOccurrenceUpdates('rent:home', original, '-push-id', edits)
  const standalone = {
    ...updates['data/finance/transactions/-push-id'],
    id: '-push-id'
  }
  const legacyId = legacyStandaloneRecurringTransactionId('legacy', original)
  const transactions = ref([
    transaction('ordinary', 'housing', -100),
    transaction(recurringTransactionId('rent:home', original), 'housing', -1250),
    standalone,
    transaction(legacyId, 'food', -20),
    transaction(recurringTransactionId('other', original), 'food', -10),
    transaction('recurrence:invalid:not-a-timestamp', 'food', -5)
  ])
  const ids = (filtered) => filtered.value.map((item) => item.id)
  const recurringIds = [
    recurringTransactionId('rent:home', original),
    '-push-id',
    legacyId,
    recurringTransactionId('other', original)
  ]
  const otherIds = ['ordinary', 'recurrence:invalid:not-a-timestamp']

  assert.deepEqual(
    ids(filterTransactions(transactions, {})),
    transactions.value.map((item) => item.id)
  )
  assert.deepEqual(
    ids(filterTransactions(transactions, { byRecurring: { recurring: true } })),
    recurringIds
  )
  assert.deepEqual(ids(filterTransactions(transactions, { byRecurring: true })), recurringIds)
  assert.deepEqual(ids(filterTransactions(transactions, { byRecurring: false })), otherIds)
  assert.deepEqual(ids(filterTransactions(transactions, { byRecurring: { is_recurring: false } })), otherIds)
  assert.deepEqual(
    ids(
      filterTransactions(transactions, {
        byRecurring: { is_recurring: true },
        byCategory: { categories: ['housing'] }
      })
    ),
    [recurringTransactionId('rent:home', original), '-push-id']
  )
  assert.deepEqual(
    ids(
      filterTransactions(transactions, {
        byRecurring: { is_recurring: false },
        byCategory: { categories: ['housing'] }
      })
    ),
    ['ordinary']
  )

  const filter = ref(true)
  const context = useFilters()
  context.setFilter('byRecurring', { recurring: filter })
  const filtered = filterTransactions(transactions, context.filters.value)
  assert.deepEqual(ids(filtered), recurringIds)
  filter.value = false
  assert.deepEqual(ids(filtered), otherIds)
  context.swoggleFilter('byRecurring', { recurring: false })
  assert.equal(context.hasFilter('byRecurring'), false)
  assert.deepEqual(ids(filtered), transactions.value.map((item) => item.id))

  context.setFilter('byRecurring', filter)
  assert.deepEqual(ids(filtered), otherIds)
  filter.value = true
  assert.deepEqual(ids(filtered), recurringIds)
  context.deleteFilter('byRecurring')
  context.setFilter('byRecurring', false)
  assert.deepEqual(ids(filtered), otherIds)
  context.deleteFilter('byRecurring')
  assert.deepEqual(ids(filtered), transactions.value.map((item) => item.id))
})

test('the clear button covers every filter and moves while the filters are open', async () => {
  const source = await readFile(
    new URL('../src/components/finance/filters/TransactionFilters.vue', import.meta.url),
    'utf8'
  )
  assert.match(source, /:showClear="hasFilters\(\) && !open"/)

  // While the filters are open, the clear button moves to the status row before the total
  const view = await readFile(
    new URL('../src/views/finance/transactions/TransactionsView.vue', import.meta.url),
    'utf8'
  )
  assert.match(view, /v-model:open="filtersOpen"/)
  assert.match(view, /<FilterStatusRow[\s\S]*?:showClear="filterContext\.hasFilters\(\) && filtersOpen"/)
  const row = await readFile(
    new URL('../src/components/finance/filters/FilterStatusRow.vue', import.meta.url),
    'utf8'
  )
  assert.match(row, /v-if="showClear"[^>]*aria-label="Clear filters"[\s\S]*:balance="total"/)
})

test('the status row is accented only while filters are selected, and the net keeps its color', async () => {
  const { default: FilterStatusRow } = await server.ssrLoadModule(
    '/src/components/finance/filters/FilterStatusRow.vue'
  )
  const render = (props) =>
    renderToString(
      createSSRApp(FilterStatusRow, {
        label: '3 transactions',
        total: 100,
        showClear: false,
        ...props
      })
    )
  const filtered = await render({ active: true })
  assert.match(filtered, /bg-accent/)
  assert.doesNotMatch(filtered, /bg-muted/)
  const unfiltered = await render({ active: false })
  assert.match(unfiltered, /bg-muted/)
  assert.doesNotMatch(unfiltered, /bg-accent/)
  for (const html of [filtered, unfiltered]) assert.match(html, /bg-positive/)
  assert.doesNotMatch(await render({ active: false, loading: true }), /3 transactions|bg-positive/)
})

test('unconfirmed transactions are the generated occurrences not confirmed yet', () => {
  const id = recurringTransactionId('rent', 1705320000)
  const transactions = ref([
    transaction('ordinary', 'housing', -100),
    { ...transaction(id, 'housing', -1250), confirmed: false },
    { ...transaction('saved', 'housing', -1250), recurrenceId: 'rent', confirmed: true }
  ])
  const ids = (filters) => filterTransactions(transactions, filters).value.map((item) => item.id)
  assert.deepEqual(ids({ byUnconfirmed: true }), [id])
  assert.deepEqual(ids({ byUnconfirmed: false }), ['ordinary', 'saved'])
})

test('the filter panel shows one recurrence option and the picked categories as selected', async () => {
  const { default: TransactionFilters } = await server.ssrLoadModule(
    '/src/components/finance/filters/TransactionFilters.vue'
  )
  const categories = [
    { id: 'home', name: 'Home' },
    { id: 'travel', name: 'Travel' }
  ]
  const pressed = async (filters) => {
    const html = await renderToString(
      createSSRApp({
        render: () =>
          h(TransactionFilters, {
            open: true,
            tx: [],
            users: [],
            categories,
            filterContext: useFilters(filters)
          })
      })
    )
    // Categories without transactions are offered too.
    assert.match(html, /Travel/)
    return [...html.matchAll(/<button[^>]*aria-pressed="true"[^>]*>(.*?)<\/button>/gs)].map(
      ([, content]) => content.replace(/<[^>]*>/g, '').trim()
    )
  }
  assert.deepEqual(await pressed({}), ['All'])
  assert.deepEqual(await pressed({ byRecurring: { recurring: true } }), ['Recurring'])
  assert.deepEqual(await pressed({ byRecurring: { recurring: false } }), ['Non-recurring'])
  assert.deepEqual(
    await pressed({ byUnconfirmed: true, byCategory: { categories: ['home'] } }),
    ['Unconfirmed', 'Home']
  )
})

test('category toggles share multi-select behavior and preserve other filters', () => {
  const context = useFilters({ byRecurrenceStatus: { status: 'inactive' } })
  const categories = ref(['home'])
  context.setFilter('byCategory', { categories })
  context.toggleCategory('groceries')
  assert.deepEqual(context.filters.value.byCategory.categories, ['home', 'groceries'])
  assert.deepEqual(context.filters.value.byRecurrenceStatus, { status: 'inactive' })
  context.toggleCategory('home')
  assert.deepEqual(context.filters.value.byCategory.categories, ['groceries'])
  context.toggleCategory('groceries')
  assert.equal(context.hasFilter('byCategory'), false)
  assert.deepEqual(context.filters.value.byRecurrenceStatus, { status: 'inactive' })
})

test('filter buttons share their styling and show counts without replacing transaction totals', async () => {
  const { default: FilterButton } = await server.ssrLoadModule('/src/components/finance/filters/FilterButton.vue')
  const render = async (props) =>
    renderToString(createSSRApp({ render: () => h(FilterButton, props, () => h('span', 'Status')) }))

  const zero = await render({ value: 'inactive', count: 0, active: false })
  assert.match(zero, /Status/)
  assert.match(zero, /<div>0<\/div>/)
  assert.match(zero, /bg-transparent/)
  const active = await render({ value: 'active', count: 3, active: true })
  assert.match(active, /<div>3<\/div>/)
  assert.match(active, /bg-secondary/)
  assert.doesNotMatch(active, /bg-transparent/)
  const balance = await render({
    value: 'recurring',
    transactions: ref([transaction('rent', 'housing', -100)]),
    active: true
  })
  assert.match(balance, /bg-negative/)
  assert.match(balance, /100/)
})

test('filters by category type without a component and reacts to category changes', () => {
  const transactions = ref([
    transaction('rent', 'housing', -100),
    transaction('coffee', 'food', -10),
    transaction('unknown', 'missing', -5)
  ])
  const categories = ref([
    { id: 'housing', type: 'need' },
    { id: 'food', type: 'want' }
  ])
  const filtered = computed(() =>
    filterTransactions(transactions, { byType: { type: 'need', categories } }).value
  )

  assert.deepEqual(filtered.value.map((item) => item.id), ['rent'])
  categories.value = [
    { id: 'housing', type: 'want' },
    { id: 'food', type: 'need' }
  ]
  assert.deepEqual(filtered.value.map((item) => item.id), ['coffee'])
  transactions.value.push(transaction('groceries', 'food', -20))
  assert.deepEqual(filtered.value.map((item) => item.id), ['coffee', 'groceries'])
})

test('computes wants and needs from reactive category data', () => {
  const transactions = ref([
    transaction('rent', 'housing', -100),
    transaction('coffee', 'food', -10),
    transaction('salary', 'income', 200)
  ])
  const categories = ref([
    { id: 'housing', type: 'need' },
    { id: 'food', type: 'want' }
  ])
  const result = computed(() => useWNS(transactions, categories))

  assert.equal(result.value.needsTotal.value, -100)
  assert.equal(result.value.wantsTotal.value, -10)

  categories.value = [
    { id: 'housing', type: 'want' },
    { id: 'food', type: 'need' }
  ]
  assert.equal(result.value.needsTotal.value, -10)
  assert.equal(result.value.wantsTotal.value, -100)
})

test('recurrence filtering ignores the default active status', async () => {
  const { hasRecurrenceFilters } = await server.ssrLoadModule('/src/composables/filters.ts')
  const context = useFilters({ byRecurrenceStatus: { status: 'active' } })
  assert.equal(hasRecurrenceFilters(context), false)
  context.setFilter('byRecurrenceStatus', { status: 'all' })
  assert.equal(hasRecurrenceFilters(context), true)
  context.clearFilters()
  assert.equal(hasRecurrenceFilters(context), false)
  context.toggleCategory('food')
  assert.equal(hasRecurrenceFilters(context), true)
})
