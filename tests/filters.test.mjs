import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { after, test } from 'node:test'
import { createServer } from 'vite'
import { computed, createSSRApp, h, ref } from 'vue'
import { renderToString } from 'vue/server-renderer'

const server = await createServer({
  server: { middlewareMode: true, watch: null, ws: false },
  ssr: { noExternal: ['rrule'] },
  logLevel: 'error',
  appType: 'custom'
})
after(() => server.close())

const { filterTransactions } = await server.ssrLoadModule('/src/lib/filters.ts')
const { getRecurringOccurrenceUpdates, recurringTransactionId, standaloneRecurringTransactionId } =
  await server.ssrLoadModule('/src/lib/recurrences.ts')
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
  const standaloneId = standaloneRecurringTransactionId('rent:home', original)
  const edits = { ...transaction('edited', 'housing', -1500), timestamp: 1705406400 }
  const updates = getRecurringOccurrenceUpdates('rent:home', original, edits)
  const standalone = {
    ...updates[`data/finance/transactions/${standaloneId}`],
    id: standaloneId
  }
  const transactions = ref([
    transaction('ordinary', 'housing', -100),
    transaction(recurringTransactionId('rent:home', original), 'housing', -1250),
    standalone,
    transaction(recurringTransactionId('other', original), 'food', -10),
    transaction('recurrence:invalid:not-a-timestamp', 'food', -5)
  ])
  const ids = (filtered) => filtered.value.map((item) => item.id)

  assert.deepEqual(
    ids(filterTransactions(transactions, {})),
    transactions.value.map((item) => item.id)
  )
  assert.deepEqual(ids(filterTransactions(transactions, { byRecurring: { recurring: true } })), [
    recurringTransactionId('rent:home', original),
    recurringTransactionId('other', original)
  ])
  assert.deepEqual(ids(filterTransactions(transactions, { is_recurring: true })), [
    recurringTransactionId('rent:home', original),
    recurringTransactionId('other', original)
  ])
  assert.deepEqual(ids(filterTransactions(transactions, { byRecurring: false })), [
    'ordinary',
    standaloneId,
    'recurrence:invalid:not-a-timestamp'
  ])
  assert.deepEqual(ids(filterTransactions(transactions, { is_recurring: false })), [
    'ordinary',
    standaloneId,
    'recurrence:invalid:not-a-timestamp'
  ])
  assert.deepEqual(
    ids(
      filterTransactions(transactions, {
        is_recurring: true,
        byCategory: { categories: ['housing'] }
      })
    ),
    [recurringTransactionId('rent:home', original)]
  )
  assert.deepEqual(
    ids(
      filterTransactions(transactions, {
        byRecurring: { is_recurring: false },
        byCategory: { categories: ['housing'] }
      })
    ),
    ['ordinary', standaloneId]
  )

  const filter = ref(true)
  const context = useFilters()
  context.setFilter('byRecurring', { recurring: filter })
  const filtered = filterTransactions(transactions, context.filters.value)
  assert.deepEqual(ids(filtered), [
    recurringTransactionId('rent:home', original),
    recurringTransactionId('other', original)
  ])
  filter.value = false
  assert.deepEqual(ids(filtered), ['ordinary', standaloneId, 'recurrence:invalid:not-a-timestamp'])
  context.swoggleFilter('byRecurring', { recurring: false })
  assert.equal(context.hasFilter('byRecurring'), false)
  assert.deepEqual(ids(filtered), transactions.value.map((item) => item.id))

  context.setFilter('is_recurring', filter)
  assert.deepEqual(ids(filtered), ['ordinary', standaloneId, 'recurrence:invalid:not-a-timestamp'])
  filter.value = true
  assert.deepEqual(ids(filtered), [
    recurringTransactionId('rent:home', original),
    recurringTransactionId('other', original)
  ])
  context.deleteFilter('is_recurring')
  context.setFilter('is_recurring', false)
  assert.deepEqual(ids(filtered), ['ordinary', standaloneId, 'recurrence:invalid:not-a-timestamp'])
  context.deleteFilter('is_recurring')
  assert.deepEqual(ids(filtered), transactions.value.map((item) => item.id))
})

test('recurrence controls select either group and are included in clearing filters', async () => {
  const source = await readFile(
    new URL('../src/components/finance/tx/TransactionFilters.vue', import.meta.url),
    'utf8'
  )
  assert.match(source, /@toggle="toggleRecurring\(true\)"/)
  assert.match(source, /@toggle="toggleRecurring\(false\)"/)
  assert.match(source, /setFilter\('byRecurring', \{ recurring \}\)/)
  assert.match(source, /v-if="hasFilters\(\)"/)
  assert.match(source, /aria-label="Recurrence"/)
})

test('filter buttons share their styling and show counts without replacing transaction totals', async () => {
  const { default: FilterButton } = await server.ssrLoadModule('/src/components/finance/FilterButton.vue')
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

test('computes wants, needs and savings from reactive category data', () => {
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
  assert.equal(result.value.savedTotal.value, 90)
  assert.equal(result.value.savedPercentage.value, 45)

  categories.value = [
    { id: 'housing', type: 'want' },
    { id: 'food', type: 'need' }
  ]
  assert.equal(result.value.needsTotal.value, -10)
  assert.equal(result.value.wantsTotal.value, -100)
  assert.equal(result.value.savedTotal.value, 90)
})
