/* global globalThis */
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

const { useSwipeNavigation, usePeriodSwipe } = await server.ssrLoadModule(
  '/src/composables/swipeNavigation.ts'
)

const setup = ({ reducedMotion = false } = {}) => {
  globalThis.window = { matchMedia: () => ({ matches: reducedMotion }) }
  const log = []
  const el = {
    animate(keyframes) {
      const name = log.includes('exit') ? 'enter' : 'exit'
      log.push(name)
      el[name] = keyframes.transform
      return { finished: Promise.resolve(), cancel: () => log.push(`cancel ${name}`) }
    }
  }
  return { el, log, ...useSwipeNavigation({ value: el }) }
}

test('new content enters from the opposite side once navigation finishes', async () => {
  const { el, log, animateAndNavigate } = setup()

  await animateAndNavigate('left', async () => {
    await new Promise((resolve) => setTimeout(resolve, 5))
    log.push('navigated')
  })

  assert.deepEqual(log.slice(0, 4), ['exit', 'navigated', 'enter', 'cancel exit'])
  assert.deepEqual(el.exit, ['translateX(0)', 'translateX(-30%)'])
  assert.deepEqual(el.enter, ['translateX(30%)', 'translateX(0)'])
})

test('failed navigation restores the content and allows another swipe', async () => {
  const { log, isAnimating, animateAndNavigate } = setup()

  await assert.rejects(animateAndNavigate('right', () => Promise.reject(new Error('nope'))))

  assert.deepEqual(log, ['exit', 'cancel exit'])
  assert.equal(isAnimating.value, false)
})

test('reduced motion navigates without animating', async () => {
  const { log, animateAndNavigate } = setup({ reducedMotion: true })

  await animateAndNavigate('left', () => log.push('navigated'))

  assert.deepEqual(log, ['navigated'])
})

const swipe = async (from, to, endType = 'touchend') => {
  globalThis.window = { innerWidth: 390, matchMedia: () => ({ matches: true }) }
  const steps = []
  const page = new EventTarget()
  const { containerEl, contentEl } = usePeriodSwipe((amount) => steps.push(amount))
  containerEl.value = { $el: page }
  contentEl.value = {}
  await new Promise((resolve) => setTimeout(resolve))

  const touch = (type, x) =>
    page.dispatchEvent(
      Object.assign(new Event(type), {
        touches: x === undefined ? [] : [{ clientX: x, clientY: 0 }]
      })
    )
  touch('touchstart', from)
  touch('touchmove', to)
  touch(endType)
  return steps
}

test('swiping across the page steps a period', async () => {
  assert.deepEqual(await swipe(100, 250), [-1])
  assert.deepEqual(await swipe(250, 100), [1])
})

test('swipes from the screen edges are left to the browser', async () => {
  assert.deepEqual(await swipe(10, 250), [])
  assert.deepEqual(await swipe(380, 100), [])
})

test('swipes the browser takes over do not step a period', async () => {
  assert.deepEqual(await swipe(100, 250, 'touchcancel'), [])
})
