import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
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

const { reloadWhenStale } = await server.ssrLoadModule('/src/lib/staleApp.ts')
const read = (path) => readFile(new URL(`../${path}`, import.meta.url), 'utf8')

// `cached` is what the browser remembers of the page's file, and `served` what the site now has.
const open = ({ onLine = true, cached = false, served = false } = {}) => {
  const visited = []
  const stored = new Map()
  let onPreloadError, onRouterError
  const browser = {
    document: { querySelectorAll: () => [{ href: '/assets/page.js' }] },
    fetch: async (_url, { cache } = {}) => {
      if (!onLine) throw new TypeError('Failed to fetch')
      if (cache === 'reload') cached = served
      return { ok: cached }
    },
    sessionStorage: {
      getItem: (key) => stored.get(key) ?? null,
      setItem: (key, value) => stored.set(key, value)
    },
    location: { assign: (path) => visited.push(path) },
    addEventListener: (_name, listener) => (onPreloadError = listener)
  }
  reloadWhenStale({ onError: (listener) => (onRouterError = listener) }, browser)
  const failToLoad = (fullPath) => {
    const error = new Error('Failed to fetch dynamically imported module')
    onPreloadError({ payload: error })
    return onRouterError(error, { fullPath })
  }
  return {
    visited,
    failToLoad,
    failOtherwise: () => onRouterError(new Error(), { fullPath: '/' }),
    restore: () => (served = true)
  }
}

test('a page whose files are gone is opened by reloading, but not over and over', async () => {
  const { visited, failToLoad } = open()
  await failToLoad('/finance?m=1')
  await failToLoad('/finance?m=1')
  assert.deepEqual(visited, ['/finance?m=1'])
})

test('a file remembered as missing is found again once it is back', async () => {
  const { visited, failToLoad, restore } = open()
  await failToLoad('/recipes')
  restore()
  await failToLoad('/recipes')
  await failToLoad('/recipes')
  assert.deepEqual(visited, ['/recipes', '/recipes'])
})

test('other errors, and being offline, do not reload the app', async () => {
  const online = open()
  await online.failOtherwise()
  const offline = open({ onLine: false })
  await offline.failToLoad('/finance')
  assert.deepEqual([online.visited, offline.visited], [[], []])
})

test('only files named by their contents are cached for long, and missing ones are not found', async () => {
  const { hosting } = JSON.parse(await read('firebase.json'))
  assert.deepEqual(hosting.rewrites, [{ source: '!/assets/**', destination: '/index.html' }])
  assert.deepEqual(
    hosting.headers.map(({ source, headers }) => [source, headers[0].value]),
    [
      ['/assets/**', 'public, max-age=31536000, immutable'],
      ['!/assets/**', 'no-cache']
    ]
  )
})

test('every font in use is bundled with the app', async () => {
  const [main, tailwind, recipe, html] = await Promise.all(
    ['src/main.ts', 'tailwind.config.js', 'src/assets/recipe-text.scss', 'index.html'].map(read)
  )
  assert.doesNotMatch(html, /fonts\.(googleapis|gstatic)/)
  const used = [
    ...tailwind.matchAll(/: \['([^']+)'/g),
    ...recipe.matchAll(/font-family: '([^']+)'/g)
  ]
    .map(([, name]) => name)
    .filter((name) => name !== 'class')
  assert.ok(used.length >= 4)
  for (const name of used) {
    const file = name.replace(' Variable', '').toLowerCase().replaceAll(' ', '-')
    assert.match(main, new RegExp(`@fontsource-variable/${file}'`))
  }
})

test('photos in the recipe list load as they are scrolled to', async () => {
  assert.match(await read('src/components/recipes/RecipeCard.vue'), /<img\s+loading="lazy"\s+:src=/)
})
