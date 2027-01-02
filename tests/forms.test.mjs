import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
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

const load = async (path) => (await server.ssrLoadModule(path)).default
const database = await server.ssrLoadModule('firebase/database')
const read = async (path) => (await database.get(database.ref(null, path))).val()
const write = (path, value) => database.set(database.ref(null, path), value)
const settle = () => new Promise((resolve) => setTimeout(resolve, 20))

const RecipeEditor = await load('/src/components/recipes/editor/RecipeEditor.vue')
const MealPrepDialog = await load('/src/components/mealprep/MealPrepDialog.vue')
const MealPrepDay = await load('/src/components/mealprep/MealPrepDay.vue')

test('a recipe that could not be loaded cannot be saved over', async () => {
  const { state, events, unmount } = runSetup(RecipeEditor, { recipeId: 'missing' })
  state.onSave()
  await settle()
  assert.equal(state.loadError, 'Recipe not found')
  state.data.title = 'Blank'
  state.onSave()
  assert.deepEqual(events, [])
  unmount()

  const source = await readFile(
    new URL('../src/components/recipes/editor/RecipeEditor.vue', import.meta.url),
    'utf8'
  )
  assert.match(source, /:disabled="!!loadError"/)
})

test('loaded and new recipes can be saved', async () => {
  const existing = runSetup(RecipeEditor, { recipeId: 'tacos' })
  await settle()
  existing.state.onSave()
  assert.equal(existing.events[0][1].title, 'Black Bean Tacos')
  existing.unmount()

  const added = runSetup(RecipeEditor, {})
  added.state.data.title = 'Toast'
  added.state.onSave()
  assert.equal(added.events[0][1].title, 'Toast')
  added.unmount()
})

test('clearing tags does not submit the form around them', async () => {
  const source = await readFile(
    new URL('../src/components/ui/tag-select/TagSelect.vue', import.meta.url),
    'utf8'
  )
  const button = source.match(/<Button[\s\S]*?@click="clearAllTags"/)?.[0]
  assert.match(button, /type="button"/)
})

test('editing notes or tags leaves newer changes to the recipe alone', async () => {
  for (const [name, draft, field] of [
    ['RecipeNotes', 'Less salt', 'notes'],
    ['RecipeTags', ['easy'], 'tags']
  ]) {
    const stale = { ...(await read('data/recipes/soup')), id: 'soup' }
    await write('data/recipes/soup/title', `Changed during ${name}`)
    const { state, unmount } = runSetup(await load(`/src/components/recipes/${name}.vue`), {
      recipe: stale
    })
    state.draft = draft
    await state.save()
    const saved = await read('data/recipes/soup')
    assert.equal(saved.title, `Changed during ${name}`)
    assert.deepEqual(saved[field], draft)
    unmount()
  }
})

test('a meal is changed in place, moved between days, and kept when saving fails', async () => {
  const day = '2030-01-07'
  const meals = `data/mealprep/${day}/meals`
  const at = (date) => new Date(`${date}T12:00:00`).getTime() / 1000
  const meal = { meal: 'dinner', label: 'Soup', recipe: '', link: '', notes: '' }
  await write(`${meals}/a`, meal)
  await write(`${meals}/b`, meal)
  const { state, unmount } = runSetup(MealPrepDay, { day })

  await state.onUpdate('a', { ...meal, label: 'Stew' }, at(day))
  assert.deepEqual(await read(meals), { a: { ...meal, label: 'Stew' }, b: meal })

  // The database rejects undefined values.
  await state.onUpdate('a', { ...meal, label: undefined }, at('2030-01-08'))
  assert.equal(state.error, 'Unable to save the meal')
  assert.equal((await read(meals)).a.label, 'Stew')

  await state.onUpdate('a', meal, at('2030-01-08'))
  assert.equal(state.error, '')
  assert.deepEqual(await read(meals), { b: meal })
  assert.deepEqual(await read('data/mealprep/2030-01-08/meals'), { a: meal })
  unmount()
})

test('the meal dialog starts afresh each time it opens', async () => {
  const { state, events, unmount } = runSetup(MealPrepDialog, { timestamp: 1000 })
  const toggle = async (open) => {
    state.open = open
    await nextTick()
  }
  const isFresh = () => {
    assert.deepEqual({ ...state.data }, {
      meal: 'dinner',
      label: '',
      recipe: undefined,
      link: '',
      notes: ''
    })
    assert.equal(state.selectedRecipe, undefined)
    assert.equal(state.date, 1000)
  }

  await toggle(true)
  const recipe = { id: 'soup', title: 'Tomato Soup' }
  state.selectedRecipe = recipe
  state.selectRecipe(recipe)
  state.date = 2000
  state.onSave()
  assert.equal(events[0][1].label, 'Tomato Soup')
  assert.deepEqual({ ...events[0][1].recipe }, recipe)
  assert.equal(events[0][2], 2000)
  await toggle(false)
  await toggle(true)
  isFresh()

  state.data.notes = 'Abandoned'
  await toggle(false)
  await toggle(true)
  isFresh()
  unmount()
})

test('switching between income and expense does not leave an expense filed as income', async () => {
  const { useCredit } = await server.ssrLoadModule('/src/composables/credit.ts')
  const category = ref('groceries')
  const { credit, setCredit } = useCredit(category, 'other')

  setCredit(true)
  setCredit(true)
  assert.deepEqual([credit.value, category.value], [true, 'income'])
  setCredit(false)
  assert.deepEqual([credit.value, category.value], [false, 'groceries'])

  // A category chosen by hand is kept.
  setCredit(true)
  category.value = 'gifts'
  setCredit(false)
  assert.equal(category.value, 'gifts')

  // Saved income that turns out to be an expense has no earlier category.
  const saved = ref('income')
  const loaded = useCredit(saved, 'other')
  loaded.credit.value = true
  loaded.setCredit(false)
  assert.equal(saved.value, 'other')
})

test('a large amount is shown with commas, which are not part of its value', async () => {
  const MoneyInput = await load('/src/components/ui/money-input/MoneyInput.vue')
  const { state, events, unmount } = runSetup(MoneyInput, { amount: 1234567.5, grouped: true })
  assert.equal(state.inner, '1,234,567.50')
  state.inner = '12,345.67'
  assert.deepEqual(events, [['update:amount', 12345.67]])
  unmount()
})
