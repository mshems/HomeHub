import { parse } from '@vue/compiler-sfc'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { after, test } from 'node:test'
import { createServer } from 'vite'

const server = await createServer({
  server: { middlewareMode: true, watch: null, ws: false },
  // Leave the dev server's dependency cache alone
  optimizeDeps: { noDiscovery: true, include: [] },
  ssr: { noExternal: ['rrule'] },
  logLevel: 'error',
  appType: 'custom'
})
after(() => server.close())

const { getRecurringTransactionRuleText } = await server.ssrLoadModule('/src/lib/recurrences.ts')

test('describes recurrence schedules for the detail page', () => {
  const transaction = { timestamp: 1705320000, rrule: 'FREQ=MONTHLY;BYMONTHDAY=15' }
  assert.equal(getRecurringTransactionRuleText(transaction), 'every month on the 15th')
  assert.equal(
    getRecurringTransactionRuleText({ ...transaction, rrule: 'FREQ=WEEKLY;BYDAY=MO;COUNT=4' }),
    'every week on Monday for 4 times'
  )
})

test('recurrence details distinguish a missing amount from a real zero', async () => {
  const source = await readFile(new URL('../src/views/finance/recurrences/RecurrenceDetailView.vue', import.meta.url), 'utf8')
  assert.match(source, /<DetailAmount[^>]*>\s*\{\{ formatBalance\(recurrence\.amount, true\) \}\}/)
  assert.doesNotMatch(source, /recurrence\?\.amount \|\| 0/)
})

test('recurrence details offer ending instead of deleting and explain that past occurrences stay', async () => {
  const source = await readFile(new URL('../src/views/finance/recurrences/RecurrenceDetailView.vue', import.meta.url), 'utf8')
  assert.match(source, /End Recurring Transaction/)
  assert.match(source, /Past occurrences will stay in your transactions/)
  assert.match(source, /await endRecurrence\(props\.id\)/)
  assert.match(source, /recurrence\.value\?\.endDate === undefined/)
  assert.match(source, /isRecurringTransactionActive\(recurrence\.value\)/)
  assert.match(source, /v-if="canEnd"/)
  assert.doesNotMatch(source, /DeleteDialog|remove\(props\.id\)|router\.push/)
})

test('recurrence list items link to the detail route and preserve IDs', async () => {
  const source = await readFile(new URL('../src/views/finance/recurrences/RecurrencesView.vue', import.meta.url), 'utf8')
  const { descriptor } = parse(source)
  const links = [...descriptor.template.content.matchAll(/<ListItemLink[\s\S]*?<\/ListItemLink>/g)]
  assert.ok(
    /<AddButton[^>]*name: 'transaction-edit', query: \{ recurring: '1' \}/.test(
      descriptor.template.content
    )
  )
  const link = links.find(([link]) => link.includes('<RecurrenceListItem'))?.[0]
  assert.ok(link)
  assert.match(link, /:to="\{ name: 'recurrence-detail', params: \{ id: recurrence\.id \} \}"/)
  assert.match(link, /<RecurrenceListItem :transaction="recurrence" \/>/)
  assert.match(source, /<RecurrenceFilters\s+:filterContext="filterContext"\s+:recurrences="recurrences"\s+:categories="categories"/)
  assert.match(source, /const categories = useCategoriesList\(\)/)
  assert.match(source, /filterRecurringTransactions\(/)
  assert.match(source, /useFilters\(\{ byRecurrenceStatus: \{ status: 'active' \} \}\)/)
  assert.match(source, /unref\(filterContext\.filters\.value\.byRecurrenceStatus\?\.status\) \?\? 'active'/)
  assert.match(source, /unref\(filterContext\.filters\.value\.byCategory\?\.categories\)/)
  assert.match(source, /No recurring transactions found/)

  const previousWindow = globalThis.window
  globalThis.window = {
    history: { state: { position: 0 } },
    location: { pathname: '/', search: '', hash: '' },
    addEventListener() {},
    removeEventListener() {}
  }
  try {
    const { default: router } = await server.ssrLoadModule('/src/router/index.ts')
    const route = router.resolve({ name: 'recurrence-detail', params: { id: 'rent/home' } })
    assert.equal(route.path, '/finance/recurrences/rent%2Fhome')
    assert.equal(route.params.id, 'rent/home')
    assert.equal(route.meta.requiresAuth, true)
    assert.equal(route.matched[0].props.default, true)
    assert.equal(router.resolve({ name: 'recurrences' }).path, '/finance/recurrences')
  } finally {
    if (previousWindow === undefined) delete globalThis.window
    else globalThis.window = previousWindow
  }
})

test('recurrence status filters use the same accordion and clearing pattern as transaction filters', async () => {
  const source = await readFile(new URL('../src/components/finance/filters/RecurrenceFilters.vue', import.meta.url), 'utf8')
  const { descriptor } = parse(source)
  assert.match(source, /aria-label="Recurrence status"/)
  assert.match(source, /:showClear="hasRecurrenceFilters\(filterContext\) && !open"/)
  assert.match(source, /@toggle="setFilter\('byRecurrenceStatus', \{ status: 'all' \}\)"/)
  assert.match(source, /@toggle="toggleStatus\('active'\)"/)
  assert.match(source, /@toggle="toggleStatus\('inactive'\)"/)
  assert.match(source, /setFilter\('byRecurrenceStatus', \{ status: value \}\)/)
  assert.match(source, /if \(status\.value === value\) deleteFilter\('byRecurrenceStatus'\)/)
  assert.match(source, /:count="recurrences\.length"/)
  assert.match(source, /:count="activeCount"/)
  assert.match(source, /:count="recurrences\.length - activeCount"/)
  assert.match(source, /:active="status === 'all' \|\| status === 'active'"/)
  assert.match(source, /:active="status === 'all' \|\| status === 'inactive'"/)
  for (const value of ['all', 'active', 'inactive']) {
    assert.ok(descriptor.template.content.includes(`:aria-pressed="status === '${value}'"`))
  }
  const transactionFilters = await readFile(new URL('../src/components/finance/filters/TransactionFilters.vue', import.meta.url), 'utf8')
  // Both lists share the drawer, its clear button, and the category filters
  assert.match(source, /<FilterDrawer/)
  assert.match(transactionFilters, /<FilterDrawer/)
  const drawer = await readFile(new URL('../src/components/finance/filters/FilterDrawer.vue', import.meta.url), 'utf8')
  assert.match(drawer, /<Accordion\s+type="single"\s+collapsible/)
  assert.match(drawer, /v-if="showClear"/)
  assert.match(drawer, /aria-label="Clear filters"/)
  assert.match(drawer, /@click\.stop="clearFilters"/)
  assert.match(source, /<span class="mr-2">All<\/span>/)
  assert.match(source, /<span class="mr-2">Active<\/span>/)
  assert.match(source, /<span class="mr-2">Inactive<\/span>/)
  assert.match(source, /:transactions="recurrences"/)
  assert.match(drawer, /role="group" aria-label="Categories"/)
  assert.match(drawer, /v-for="category in categories"/)
  assert.match(drawer, /:category="category"/)
  assert.match(drawer, /:transactions="computed\(\(\) => props\.transactions\)"/)
  assert.match(drawer, /:active="!selectedCategories\.length \|\| selectedCategories\.includes\(category\.id\)"/)
  assert.match(drawer, /:aria-pressed="selectedCategories\.includes\(category\.id\)"/)
  assert.match(drawer, /:aria-label="category\.name"/)
  assert.match(drawer, /@toggle="toggleCategory\(category\.id\)"/)
})

test('the transaction editor offers optional recurrence fields without changing generated occurrence edits', async () => {
  const source = await readFile(new URL('../src/views/finance/transactions/EditTransactionView.vue', import.meta.url), 'utf8')
  assert.match(source, /v-model="recurrenceEnabled"/)
  assert.match(source, /v-if="!occurrence"/)
  assert.match(source, /<RecurrenceFields/)
  const fields = await readFile(new URL('../src/components/finance/form/RecurrenceFields.vue', import.meta.url), 'utf8')
  assert.match(fields, /id="recurrence-frequency"/)
  assert.match(fields, /id="recurrence-until"/)
  assert.match(fields, /<DatePicker\s+id="recurrence-until"\s+v-model:timestamp="recurrenceUntil"\s+:min="startDate"/)
  assert.match(fields, /id="recurrence-count"/)
  assert.match(source, /if \(recurrenceEnabled\.value && !occurrence\.value\)/)
  assert.match(source, /buildRecurringTransaction\(payload\.value, recurrence\.value\)/)
  assert.match(source, /await saveRecurringOccurrence\(id, payload\.value\)/)
})

test('recurrence details link to a dedicated editor that updates the recurrence itself', async () => {
  const detail = await readFile(new URL('../src/views/finance/recurrences/RecurrenceDetailView.vue', import.meta.url), 'utf8')
  assert.match(detail, /name: 'recurrence-edit', params: \{ id: props\.id \}/)
  assert.match(detail, /<Pencil[^>]*\/> Edit\s*<\/RouterLink>/)
  const editor = await readFile(new URL('../src/views/finance/transactions/EditTransactionView.vue', import.meta.url), 'utf8')
  assert.match(editor, /useRecurringTransaction\(recurrenceId\)/)
  assert.match(editor, /await updateRecurringTransaction\(recurrenceId, transaction\)/)
  assert.match(editor, /Changes apply to all generated occurrences/)
})

test('transaction details delete generated occurrences separately from standalone transactions', async () => {
  const source = await readFile(new URL('../src/views/finance/transactions/TransactionDetailView.vue', import.meta.url), 'utf8')
  assert.match(source, /if \(generated\.value\) await deleteRecurringOccurrence\(tx\.value\.id\)/)
  assert.match(source, /else if \(standaloneOccurrence\.value\) await deleteStandaloneOccurrence\(tx\.value\)/)
  assert.match(source, /else await remove\(tx\.value\.id\)/)
  assert.match(source, /await exit\(list, \{ consume: true \}\)/)
  assert.match(source, /<CardFooter class="flex justify-center">/)
  assert.match(source, /:title="recurring \? 'Delete Occurrence' : 'Delete Transaction'"/)
  assert.match(source, /Other occurrences will stay/)
  assert.match(source, /role="alert"/)
  assert.match(source, /:disabled="confirming \|\| unconfirming \|\| deleting"/)
  assert.doesNotMatch(source, /CardFooter v-if="!recurring"/)

  const composable = await readFile(new URL('../src/composables/recurrences.ts', import.meta.url), 'utf8')
  assert.match(composable, /export const useDeleteRecurringOccurrence/)
  assert.match(composable, /getRecurringOccurrenceDeletionUpdates\(occurrence\.recurrenceId, occurrence\.timestamp\)/)
  assert.match(composable, /excludedOccurrences: undefined/)
})

test('transaction details can confirm generated occurrences without editing', async () => {
  const source = await readFile(new URL('../src/views/finance/transactions/TransactionDetailView.vue', import.meta.url), 'utf8')
  assert.match(source, /useConfirmRecurringOccurrence/)
  assert.match(source, /const transactionId = await confirmRecurringOccurrence\(tx\.value\.id\)/)
  assert.match(source, /name: 'transaction-detail', params: \{ id: transactionId \}/)
  assert.match(source, /v-if="generated && tx\.confirmed === false"/)
  assert.match(source, /Confirm(?: Occurrence)?/)
  assert.match(source, /v-if="tx\.confirmed === true"/)
  assert.match(source, /:disabled="confirming \|\| unconfirming \|\| deleting"/)

  const listItem = await readFile(new URL('../src/components/finance/lists/TransactionListItem.vue', import.meta.url), 'utf8')
  assert.match(listItem, /v-if="transaction\.confirmed === true"/)
  assert.match(listItem, /aria-label="Confirmed occurrence"/)
  assert.match(listItem, /:variant="pending \? 'pending' : 'default'"/)
})

test('standalone occurrences can be unconfirmed and remount when navigating back to the generated occurrence', async () => {
  const source = await readFile(new URL('../src/views/finance/transactions/TransactionDetailView.vue', import.meta.url), 'utf8')
  assert.match(source, /standaloneOccurrence = computed\(\(\) => recurring\.value && !generated\.value\)/)
  assert.match(source, /v-if="standaloneOccurrence"/)
  assert.match(source, /title="Unconfirm Occurrence"/)
  assert.match(source, /action="Unconfirm"/)
  assert.match(source, /including any edits/)
  assert.match(source, /await unconfirmRecurringOccurrence\(tx\.value\.id\)/)
  assert.match(source, /@delete="onUnconfirm"/)

  const app = await readFile(new URL('../src/App.vue', import.meta.url), 'utf8')
  assert.match(app, /:key="route\.name === 'transaction-detail' \? route\.fullPath : undefined"/)
})
