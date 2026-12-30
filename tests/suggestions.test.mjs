import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { createServer } from 'vite'
import { nextTick, ref } from 'vue'

import { runSetup } from './fakes/setup.js'

const server = await createServer({
  mode: 'offline',
  server: { middlewareMode: true, watch: null, ws: false },
  // Leave the dev server's dependency cache alone
  optimizeDeps: { noDiscovery: true, include: [] },
  logLevel: 'error',
  appType: 'custom'
})
after(() => server.close())

const { getPastNames, suggestCategory, suggestNames } = await server.ssrLoadModule(
  '/src/lib/suggestions.ts'
)

let time = 0
/** Each is later than the one before. */
const tx = (name, category, amount = -10) => ({ name, category, amount, timestamp: ++time })
const categories = [
  'groceries',
  'restaurants',
  'gifts',
  'activities',
  'transportation',
  'other',
  'income'
].map((id) => ({ id, name: id }))
const categoryOf = (transactions, name, credit = false) =>
  suggestCategory(getPastNames(transactions, credit), name, categories, credit)

test('names are completed from the start of a word, most used first', () => {
  const past = getPastNames(
    [
      tx('Corner Cafe', 'restaurants'),
      tx('Cafe Luna', 'restaurants'),
      tx('Car wash', 'transportation'),
      tx('car  wash ', 'transportation'),
      tx('Oscar', 'gifts'),
      tx('Card refund', 'other', 5)
    ],
    false
  )
  const names = (text) => suggestNames(past, text).map(({ name }) => name)
  assert.deepEqual(names('ca'), ['car wash', 'Cafe Luna', 'Corner Cafe'])
  assert.deepEqual(names(' '), [])
  // Nothing is left to complete.
  assert.deepEqual(names('Cafe Luna'), [])
  assert.equal(suggestNames(past, 'c', 2).length, 2)
})

test('a name used before gets its usual category, going by its latest uses', () => {
  const past = [
    ...Array.from({ length: 6 }, () => tx('Target', 'groceries')),
    ...Array.from({ length: 3 }, () => tx('Target', 'gifts'))
  ]
  assert.equal(categoryOf(past, ' target'), 'gifts')
  // A category that no longer exists is not suggested.
  assert.equal(categoryOf([tx('Kennel', 'pets')], 'Kennel'), undefined)
})

test('a new name goes by the words it shares, if they agree', () => {
  const past = [
    tx('Thai takeout', 'restaurants'),
    tx('Birthday present', 'gifts'),
    tx('Market 12', 'groceries')
  ]
  assert.equal(categoryOf(past, 'Pizza takeout'), 'restaurants')
  assert.equal(categoryOf(past, 'Birthday takeout'), undefined)
  assert.equal(categoryOf(past, 'Bus 12'), undefined)
})

test('a name that mentions a category gets it, except for money in', () => {
  assert.equal(categoryOf([], 'Gift for Sam'), 'gifts')
  assert.equal(categoryOf([], 'Gift from Sam', true), undefined)
  assert.equal(categoryOf([], 'Income tax'), undefined)
  // A refund only goes by other money in.
  assert.equal(categoryOf([tx('Shoes', 'gifts')], 'Shoes', true), undefined)
})

test('the category follows the name until one is chosen', async () => {
  const { useTransactionSuggestions } = await server.ssrLoadModule('/src/composables/suggestions.ts')
  const { useCredit } = await server.ssrLoadModule('/src/composables/credit.ts')
  const { useCategoriesList } = await server.ssrLoadModule('/src/composables/categories.ts')
  const { state, unmount } = runSetup(
    {
      setup: () => {
        const name = ref('')
        const category = ref('other')
        const { credit, setCredit } = useCredit(category, 'other')
        const suggestions = useTransactionSuggestions({
          name,
          category,
          credit,
          categories: useCategoriesList(),
          defaultCategory: 'other'
        })
        return { name, category, setCredit, ...suggestions }
      }
    },
    {}
  )
  await new Promise((resolve) => setTimeout(resolve, 20))
  const enter = async (name) => {
    state.name = name
    await nextTick()
    return [state.category, state.isSuggested]
  }
  assert.deepEqual(await enter('Weekly groceries'), ['groceries', true])
  assert.deepEqual(await enter('Zzz'), ['other', false])
  await enter('Weekly groceries')
  state.setCredit(true)
  await nextTick()
  assert.deepEqual([state.category, state.isSuggested], ['income', false])
  state.setCredit(false)
  await nextTick()
  assert.equal(state.category, 'groceries')

  state.chooseCategory('gifts')
  assert.deepEqual(await enter('Thai takeout'), ['gifts', false])
  unmount()
})
