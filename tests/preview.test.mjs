import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { createServer, resolveConfig } from 'vite'
import { nextTick } from 'vue'

const server = await createServer({
  mode: 'offline',
  server: { middlewareMode: true, watch: null, ws: false },
  // Leave the dev server's dependency cache alone
  optimizeDeps: { noDiscovery: true, include: [] },
  logLevel: 'error',
  appType: 'custom'
})
after(() => server.close())

const { useCollection } = await server.ssrLoadModule('/src/composables/collections.ts')
const { useConfirmRecurringOccurrence } = await server.ssrLoadModule(
  '/src/composables/recurrences.ts'
)
const { recurringTransactionId } = await server.ssrLoadModule('/src/lib/recurrences.ts')

test('the app composables read and write the offline sample data', async () => {
  const recipes = useCollection('data/recipes')
  assert.equal(recipes.collection.pending.value, true)
  await recipes.collection.promise.value
  const seeded = recipes.collection.value.length
  assert.ok(seeded > 0)

  await recipes.create({ title: 'Toast', favorite: false, tags: [], steps: [{ text: 'Toast it' }] })
  const toast = recipes.collection.value.find((recipe) => recipe.title === 'Toast')
  assert.equal(recipes.collection.value.length, seeded + 1)
  // Stored like the Realtime Database: `id` is not spread and empty arrays are dropped.
  assert.deepEqual({ ...toast }, { title: 'Toast', favorite: false, steps: [{ text: 'Toast it' }] })

  await recipes.remove(toast.id)
  assert.equal(recipes.collection.value.length, seeded)

  await assert.rejects(recipes.create({ title: undefined }), /Invalid value/)
  assert.equal(recipes.collection.value.length, seeded)
})

test('recurring occurrences can be confirmed offline', async () => {
  const transactions = useCollection('data/finance/transactions')
  const recurrence = useCollection('data/finance/recurrences').get('rent')
  await recurrence.promise.value

  const confirm = useConfirmRecurringOccurrence()
  const id = await confirm(recurringTransactionId('rent', recurrence.value.timestamp))
  await nextTick()

  assert.equal(transactions.collection.value.find((tx) => tx.id === id).recurrenceId, 'rent')
  assert.deepEqual(Object.values(recurrence.value.occurrenceTransactions), [id])
})

test('sample users can log out and back in', async () => {
  const auth = await server.ssrLoadModule('firebase/auth')
  const { getCurrentUser } = await server.ssrLoadModule('vuefire')

  await auth.signOut()
  assert.equal(await getCurrentUser(), null)
  await assert.rejects(auth.signInWithEmailAndPassword(null, 'sam@preview.test', 'nope'), {
    code: 'auth/wrong-password'
  })
  await auth.signInWithEmailAndPassword(null, 'sam@preview.test', 'preview')
  assert.equal((await getCurrentUser()).email, 'sam@preview.test')
})

test('stand-ins are never part of a build or the regular dev server', async () => {
  for (const [command, mode] of [
    ['build', 'offline'],
    ['build', 'production'],
    ['serve', 'development']
  ]) {
    const { resolve } = await resolveConfig({ logLevel: 'error' }, command, mode)
    assert.ok(!resolve.alias.some(({ replacement }) => replacement.includes('/preview/')))
  }
})
