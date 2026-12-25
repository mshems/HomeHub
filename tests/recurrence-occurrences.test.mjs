import { DateTime } from 'luxon'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { after, beforeEach, test } from 'node:test'
import { createServer } from 'vite'

const fake = (name) => fileURLToPath(new URL(`./fakes/${name}.js`, import.meta.url))
const server = await createServer({
  server: { middlewareMode: true, watch: null, ws: false },
  // Leave the dev server's dependency cache alone
  optimizeDeps: { noDiscovery: true, include: [] },
  resolve: { alias: { 'firebase/database': fake('database'), vuefire: fake('vuefire') } },
  ssr: { noExternal: ['rrule'] },
  logLevel: 'error',
  appType: 'custom'
})
after(() => server.close())

const { store } = await server.ssrLoadModule(fake('database'))
const {
  useConfirmRecurringOccurrence,
  useDeleteStandaloneOccurrence,
  useSaveRecurringOccurrence,
  useUnconfirmRecurringOccurrence
} = await server.ssrLoadModule('/src/composables/recurrences.ts')
const { legacyStandaloneRecurringTransactionId, recurringTransactionId } =
  await server.ssrLoadModule('/src/lib/recurrences.ts')

const at = (month) => DateTime.fromObject({ year: 2024, month, day: 15, hour: 12 }).toSeconds()
const original = at(2)
const key = String(original * 1000)
const generatedId = recurringTransactionId('rent', original)
const legacyId = legacyStandaloneRecurringTransactionId('rent', original)

const confirm = useConfirmRecurringOccurrence()
const save = useSaveRecurringOccurrence()
const unconfirm = useUnconfirmRecurringOccurrence()
const deleteStandalone = useDeleteStandaloneOccurrence()

const transactions = () => store.read('data/finance/transactions') ?? {}
const recurrence = () => store.read('data/finance/recurrences/rent')

beforeEach(() => {
  store.reset()
  store.write('data/finance/recurrences/rent', {
    amount: -1250,
    category: 'home',
    name: 'Rent',
    notes: '',
    paid_by: 'joint-account',
    timestamp: at(1),
    rrule: 'FREQ=MONTHLY'
  })
})

test('confirming creates one linked record with an ordinary ID, even when repeated concurrently', async () => {
  const [first, second] = await Promise.all([confirm(generatedId), confirm(generatedId)])
  assert.equal(first, second)
  assert.equal(await confirm(generatedId), first)
  assert.doesNotMatch(first, /^recurr/)
  assert.deepEqual(Object.keys(transactions()), [first])
  assert.equal(transactions()[first].recurrenceId, 'rent')
  assert.equal(transactions()[first].occurrenceTimestamp, original)
  assert.deepEqual(recurrence().occurrenceTransactions, { [key]: first })
  assert.deepEqual(recurrence().excludedOccurrences, { [key]: true })
})

test('saving a confirmed occurrence reuses its record and keeps the original time', async () => {
  const id = await confirm(generatedId)
  const edited = { ...transactions()[id], name: 'Moved rent', timestamp: at(3) }
  assert.equal(await save(generatedId, edited), id)
  assert.deepEqual(Object.keys(transactions()), [id])
  assert.equal(transactions()[id].name, 'Moved rent')
  assert.equal(transactions()[id].timestamp, at(3))
  assert.equal(transactions()[id].occurrenceTimestamp, original)
})

test('legacy records are reused and can be unconfirmed', async () => {
  const legacy = { name: 'Old rent', timestamp: original, confirmed: true }
  store.write(`data/finance/transactions/${legacyId}`, legacy)
  store.write(`data/finance/recurrences/rent/excludedOccurrences/${key}`, true)

  assert.equal(await confirm(generatedId), legacyId)
  assert.deepEqual(transactions(), { [legacyId]: legacy })

  assert.equal(await unconfirm(legacyId), generatedId)
  assert.deepEqual(transactions(), {})
  assert.equal(recurrence().excludedOccurrences, undefined)
})

test('unconfirming a linked record removes it and both parent entries', async () => {
  const id = await confirm(generatedId)
  assert.equal(await unconfirm(id), generatedId)
  assert.deepEqual(transactions(), {})
  assert.equal(recurrence().occurrenceTransactions, undefined)
  assert.equal(recurrence().excludedOccurrences, undefined)
})

test('deleting a linked record clears its index but keeps the occurrence excluded', async () => {
  const id = await confirm(generatedId)
  await deleteStandalone({ ...transactions()[id], id })
  assert.deepEqual(transactions(), {})
  assert.equal(recurrence().occurrenceTransactions, undefined)
  assert.deepEqual(recurrence().excludedOccurrences, { [key]: true })
  await assert.rejects(confirm(generatedId), /occurrence not found/)
})

test('deleting a record never creates a missing parent recurrence', async () => {
  const orphan = { id: '-orphan', recurrenceId: 'gone', occurrenceTimestamp: original }
  store.write('data/finance/transactions/-orphan', { name: 'Orphan' })
  await deleteStandalone(orphan)
  assert.deepEqual(transactions(), {})
  assert.equal(store.read('data/finance/recurrences/gone'), undefined)
})
