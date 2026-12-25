import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { createServer } from 'vite'
import { computed, ref } from 'vue'

const server = await createServer({
  server: { middlewareMode: true, watch: null },
  logLevel: 'error',
  appType: 'custom'
})
after(() => server.close())

const { filterTransactions } = await server.ssrLoadModule('/src/lib/filters.ts')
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
