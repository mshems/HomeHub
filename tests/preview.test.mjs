import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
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
const { useConfirmRecurringOccurrence, useRecurringTransaction } = await server.ssrLoadModule(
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

test('lists can start from a key', async () => {
  const { useDbList } = await server.ssrLoadModule('/src/composables/rtdb.ts')
  const { ref, set } = await server.ssrLoadModule('firebase/database')
  const meals = { a: { label: 'Soup' } }
  await set(ref(null, 'data/test'), {
    '2025-12-31': { meals },
    '2026-01-01': { meals },
    '2026-02-01': { meals }
  })
  const days = useDbList('data/test', { from: '2026-01-01' })
  await days.promise.value
  assert.deepEqual(
    days.value.map(({ id }) => id),
    ['2026-01-01', '2026-02-01']
  )
  await set(ref(null, 'data/test'), null)
})

test('transactions before the window are left out, and recurrences find all of theirs', async () => {
  const { DateTime } = await server.ssrLoadModule('luxon')
  const { useRecurrenceTransactions, useTransactionsInWindow } = await server.ssrLoadModule(
    '/src/composables/transactions.ts'
  )
  const { ref, update } = await server.ssrLoadModule('firebase/database')
  const at = (month) => DateTime.local(2020, month, 10).toSeconds()
  const added = {
    early: { timestamp: at(1) },
    inside: { timestamp: at(3), recurrenceId: 'gym', occurrenceTimestamp: at(3) },
    [`recurring-gym-${at(2) * 1000}`]: { timestamp: at(2) },
    other: { timestamp: at(3), recurrenceId: 'gym-2', occurrenceTimestamp: at(3) }
  }
  await update(ref(null, 'data/finance/transactions'), added)
  const settle = () => new Promise((resolve) => setTimeout(resolve, 20))

  const start = DateTime.local(2020, 3, 1)
  const { data, pending } = useTransactionsInWindow(start, start.endOf('month'))
  const gym = useRecurrenceTransactions('gym')
  await settle()
  assert.equal(pending.value, false)
  const ids = data.value.map(({ id }) => id)
  assert.ok(ids.includes('inside') && ids.includes('other') && !ids.includes('early'))
  assert.deepEqual(gym.data.value.map(({ id }) => id).sort(), [
    'inside',
    `recurring-gym-${at(2) * 1000}`
  ])
  await update(
    ref(null, 'data/finance/transactions'),
    Object.fromEntries(Object.keys(added).map((id) => [id, null]))
  )
})

test('recurring occurrences can be confirmed offline', async () => {
  const transactions = useCollection('data/finance/transactions')
  const recurrence = useRecurringTransaction('rent')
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
    code: 'auth/invalid-credential'
  })
  await auth.signInWithEmailAndPassword(null, 'sam@preview.test', 'preview')
  assert.equal((await getCurrentUser()).email, 'sam@preview.test')
})

test('every stand-in exists and is not ignored by git', async () => {
  const { resolve } = await resolveConfig({ logLevel: 'error' }, 'serve', 'offline')
  const files = resolve.alias
    .map(({ replacement }) => replacement)
    .filter((file) => typeof file === 'string' && file.includes('/preview/'))
  assert.ok(files.length > 0)
  for (const file of files) {
    assert.ok(existsSync(file), `${file} is missing`)
    // `git check-ignore` exits with 1 when the file is not ignored
    assert.throws(() => execFileSync('git', ['check-ignore', '-q', file]), { status: 1 })
  }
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
