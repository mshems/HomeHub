import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { after, test } from 'node:test'
import { createServer } from 'vite'
import { createRenderer, h, ref } from 'vue'

const server = await createServer({
  server: { middlewareMode: true, watch: null, ws: false },
  optimizeDeps: { noDiscovery: true, include: [] },
  logLevel: 'error',
  appType: 'custom'
})
after(() => server.close())

const { useThemeColors } = await server.ssrLoadModule('/src/composables/themeColors.ts')

test('the chart palette has light and dark values and Tailwind aliases', async () => {
  const css = await readFile(new URL('../src/assets/main.css', import.meta.url), 'utf8')
  const root = css.match(/:root\s*\{([\s\S]*?)\n\}/)[1]
  const dark = css.match(/\.dark\s*\{([\s\S]*?)\n\}/)[1]
  const theme = css.match(/@theme inline\s*\{([\s\S]*?)\n\}/)[1]
  for (const name of [
    'positive',
    'negative',
    'negative-alternate',
    'warning',
    'accent',
    'highlight',
    'muted',
    'grid'
  ]) {
    const pattern = new RegExp(`--chart-${name}:\\s*([^;]+);`)
    assert.match(root, pattern)
    assert.match(dark, pattern)
    // Positive is currently the same in both themes
    if (name !== 'positive') assert.notEqual(root.match(pattern)[1], dark.match(pattern)[1])
  }
  for (const name of [
    'positive',
    'negative',
    'negative-alternate',
    'warning',
    'accent',
    'highlight',
    'muted',
    'foreground',
    'background',
    'grid'
  ]) {
    assert.ok(theme.includes(`--color-chart-${name}: var(--chart-${name});`))
  }
  assert.match(root, /--chart-background: var\(--card\)/)
  assert.match(root, /--chart-foreground: var\(--foreground\)/)
})

test('chart colors read semantic tokens and update when the theme changes', () => {
  const original = {
    getComputedStyle: globalThis.getComputedStyle,
    MutationObserver: globalThis.MutationObserver,
    document: globalThis.document
  }
  const tokens = {
    '--color-chart-positive': 'green',
    '--color-chart-negative': 'red',
    '--color-chart-negative-alternate': 'dark red',
    '--color-chart-warning': 'yellow',
    '--color-chart-accent': 'blue',
    '--color-chart-highlight': 'purple',
    '--color-chart-muted': 'grey',
    '--color-chart-grid': 'grid',
    '--color-chart-background': 'white',
    '--color-chart-foreground': 'black'
  }
  let observer
  globalThis.document = { documentElement: {} }
  globalThis.getComputedStyle = () => ({
    getPropertyValue: (name) => tokens[name] ?? '',
    color: 'category color'
  })
  globalThis.MutationObserver = class {
    constructor(callback) {
      this.callback = callback
      observer = this
    }
    observe(target, options) {
      this.target = target
      this.options = options
    }
    disconnect() {
      this.disconnected = true
    }
  }

  const renderer = createRenderer({
    patchProp() {},
    insert() {},
    remove() {},
    createElement: () => ({}),
    createText: () => ({}),
    createComment: () => ({}),
    setText() {},
    setElementText() {},
    parentNode: () => null,
    nextSibling: () => null
  })
  let colors
  const app = renderer.createApp({
    setup() {
      colors = useThemeColors(ref({}))
      return () => h('div')
    }
  })
  try {
    app.mount({})
    assert.deepEqual(
      Object.fromEntries(Object.entries(colors).map(([key, color]) => [key, color.value])),
      {
        positiveColor: 'green',
        negativeColor: 'red',
        negativeAlternateColor: 'dark red',
        warningColor: 'yellow',
        accentColor: 'blue',
        highlightColor: 'purple',
        mutedColor: 'grey',
        gridColor: 'grid',
        backgroundColor: 'white',
        resolvedColor: 'category color'
      }
    )
    assert.equal(observer.target, globalThis.document.documentElement)
    assert.deepEqual(observer.options.attributeFilter, ['class'])
    tokens['--color-chart-negative'] = 'pink'
    observer.callback()
    assert.equal(colors.negativeColor.value, 'pink')
    app.unmount()
    assert.equal(observer.disconnected, true)
  } finally {
    for (const [key, value] of Object.entries(original)) {
      if (value === undefined) delete globalThis[key]
      else globalThis[key] = value
    }
  }
})
