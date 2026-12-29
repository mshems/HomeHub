import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { createServer } from 'vite'

const server = await createServer({
  server: { middlewareMode: true, watch: null, ws: false },
  // Leave the dev server's dependency cache alone
  optimizeDeps: { noDiscovery: true, include: [] },
  logLevel: 'error',
  appType: 'custom'
})
after(() => server.close())

const {
  filterRecipes,
  getPlannedDates,
  getRecipeLines,
  getSearchMatch,
  getTagsByUse,
  splitRecipeBody
} = await server.ssrLoadModule('/src/lib/recipes.ts')

const INGREDIENTS = '<h2>Ingredients</h2><ul><li><p>2 cans <strong>beans</strong></p></li></ul>'
const STEPS = '<h2>Directions</h2><ol><li><p>Warm &amp; stir</p></li><li><p>Serve</p></li></ol>'

const outline = (body) =>
  getRecipeLines(body).map(({ kind, text, step }) => `${kind}${step ? '*' : ''}: ${text}`)

test('a body becomes lines, with its steps marked', () => {
  assert.deepEqual(outline(INGREDIENTS + STEPS), [
    'heading: Ingredients',
    'item: 2 cans beans',
    'heading: Directions',
    'item*: Warm & stir',
    'item*: Serve'
  ])
  assert.deepEqual(outline(undefined), [])
  assert.deepEqual(outline('<p></p>'), [])
})

test('only numbered lists are steps, whatever the titles say', () => {
  assert.deepEqual(outline('<ul><li><p>Oats</p></li></ul><ol><li><p>Stir</p></li></ol>'), [
    'item: Oats',
    'item*: Stir'
  ])
  assert.deepEqual(outline('<p>Directions</p><ul><li><p>Chill</p></li></ul>'), [
    'heading: Directions',
    'item: Chill'
  ])
})

test('each numbered list counts from its own start', () => {
  const body =
    '<ol><li><p>A</p><ol><li><p>B</p></li></ol></li><li><p>C</p></li></ol>' +
    '<ol><li><p>D</p></li></ol><ol start="4"><li><p>E</p></li></ol>'
  assert.deepEqual(
    getRecipeLines(body).map(({ number }) => number),
    [1, 1, 2, 1, 4]
  )
})

test('titles may be plain or bold paragraphs, and other paragraphs stay text', () => {
  assert.deepEqual(
    outline('<p><strong>Ingredients:</strong></p><p>Oats<br>Milk</p><p>Method</p><p>Stir.</p>'),
    ['heading: Ingredients:', 'text: Oats', 'text: Milk', 'heading: Method', 'text: Stir.']
  )
})

test('list items keep all their paragraphs, and nested items are their own lines', () => {
  assert.deepEqual(
    outline('<ul><li><p>Sauce</p><p>(optional)</p><ul><li><p>Soy</p></li></ul></li></ul>'),
    ['item: Sauce (optional)', 'item: Soy']
  )
})

test('a body splits around its ingredients without losing anything', () => {
  const intro = '<p>From Grandma</p>'
  const sauce = '<h3>For the sauce</h3><ul><li><p>Soy</p></li></ul>'
  const sections = splitRecipeBody(intro + INGREDIENTS + sauce + STEPS)
  assert.deepEqual(sections, { intro, ingredients: INGREDIENTS + sauce, steps: STEPS })
})

test('a body stays whole unless both parts are titled, in order', () => {
  for (const body of [
    undefined,
    INGREDIENTS,
    STEPS,
    STEPS + INGREDIENTS,
    '<ul><li><p>Ingredients</p></li></ul>' + STEPS
  ]) {
    assert.equal(splitRecipeBody(body), undefined)
  }
})

const recipes = [
  { title: 'Tacos', tags: ['dinner', 'quick'], favorite: true, body: INGREDIENTS },
  { title: 'Bean Soup', tags: ['dinner'], favorite: false, body: '' },
  { title: 'Toast' }
]
const titles = (filters) => filterRecipes(recipes, filters).map(({ title }) => title)

test('recipes are found by name, tag, or text, and filters combine', () => {
  assert.deepEqual(titles({}), ['Tacos', 'Bean Soup', 'Toast'])
  assert.deepEqual(titles({ term: ' BEAN ' }), ['Tacos', 'Bean Soup'])
  assert.deepEqual(titles({ term: 'strong' }), [])
  assert.deepEqual(titles({ tags: ['dinner', 'quick'] }), ['Tacos'])
  assert.deepEqual(titles({ favorites: true }), ['Tacos'])
  assert.deepEqual(titles({ term: 'soup', favorites: true }), [])
})

test('a search match is shown only when the name and tags do not explain it', () => {
  assert.equal(getSearchMatch(recipes[0], 'bean'), '2 cans beans')
  assert.equal(getSearchMatch(recipes[1], 'bean'), undefined)
  assert.equal(getSearchMatch(recipes[0], ''), undefined)
})

test('tags are listed by use', () => {
  assert.deepEqual(getTagsByUse(recipes), ['dinner', 'quick'])
})

test('planned dates are split into the next, including today, and the last', () => {
  const day = (id, recipe) => ({ id, meals: { a: { recipe } } })
  const days = [
    day('2026-01-01', { id: 'x' }),
    day('2026-01-05', { id: 'x' }),
    day('2026-01-10', { id: 'x' }),
    day('2026-01-12', { id: 'x' }),
    day('2026-01-11', { id: 'y' }),
    day('2026-01-09', ''),
    { id: '2026-01-08' }
  ]
  assert.deepEqual(getPlannedDates(days, 'x', '2026-01-10'), {
    next: '2026-01-10',
    last: '2026-01-05'
  })
  assert.deepEqual(getPlannedDates(days, 'z', '2026-01-10'), { next: undefined, last: undefined })
})
