import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { createServer } from 'vite'

const server = await createServer({
  server: { middlewareMode: true, watch: null, ws: false },
  optimizeDeps: { noDiscovery: true, include: [] },
  logLevel: 'error',
  appType: 'custom'
})
after(() => server.close())

const { sortMeals } = await server.ssrLoadModule('/src/lib/meals.ts')

test('meals are listed in the order they are eaten, with unknown ones last', () => {
  const meals = ['brunch', 'dinner', 'prep', 'breakfast', 'lunch'].map((meal) => ({ meal }))
  assert.deepEqual(
    sortMeals(meals).map(({ meal }) => meal),
    ['breakfast', 'lunch', 'dinner', 'prep', 'brunch']
  )
  assert.equal(meals[0].meal, 'brunch')
})
