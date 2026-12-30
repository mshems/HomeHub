import { DateTime } from 'luxon'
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

const { getDayQuery, getMonthQuery } = await server.ssrLoadModule('/src/lib/dateQuery.ts')
const now = DateTime.local(2026, 12, 30)
const current = { m: 12, y: 2026 }

test('the month comes from the query, with the current one for what is missing', () => {
  assert.deepEqual(getMonthQuery({ m: '3', y: '2024' }, now), { m: 3, y: 2024 })
  assert.deepEqual(getMonthQuery({ m: '3' }, now), { m: 3, y: 2026 })
  assert.deepEqual(getMonthQuery({ y: '2024' }, now), { m: 12, y: 2024 })
  assert.deepEqual(getMonthQuery({}, now), current)
})

test('a query that names no month shows the current one', () => {
  for (const query of [
    { m: 'abc', y: '2024' },
    { m: '13', y: '2024' },
    { m: '0', y: '2024' },
    { m: '-1' },
    { m: '3.5' },
    { m: '3', y: 'x' },
    { m: '3', y: '26' },
    { m: ['3', '4'], y: '2024' }
  ]) {
    assert.deepEqual(getMonthQuery(query, now), current, JSON.stringify(query))
  }
})

test('the week comes from the query, or is the current one', () => {
  assert.equal(getDayQuery({ d: '2026-02-04' }, now), '2026-02-04')
  for (const d of [undefined, null, '', 'garbage', '2026-02-30', ['2026-02-04', '2026-02-11']]) {
    assert.equal(getDayQuery({ d }, now), '2026-12-28', String(d))
  }
})
