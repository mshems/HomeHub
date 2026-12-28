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

const { DateTime } = await server.ssrLoadModule('luxon')
const { findSegment, getBudgetVariant, getMonthlySpendingQuarters, monthlyBudget } =
  await server.ssrLoadModule('/src/lib/monthlySpending.ts')

const month = DateTime.local(2026, 12, 1)
const tx = (day, amount, date = month) => ({
  timestamp: date.set({ day }).toSeconds(),
  amount
})

test('groups non-recurring expenses by days 1–7, 8–14, 15–21 and 22–month end', () => {
  const transactions = [
    tx(1, -10),
    tx(7, -20),
    tx(8, -30),
    tx(14, '-40'),
    tx(15, -50),
    tx(21, -60),
    tx(22, -70),
    tx(31, -80),
    tx(16, 100),
    tx(19, 0),
    tx(20, undefined),
    tx(20, 'invalid')
  ]
  assert.deepEqual(getMonthlySpendingQuarters(transactions, month), [
    { label: 'Days 1–7', amount: 30 },
    { label: 'Days 8–14', amount: 70 },
    { label: 'Days 15–21', amount: 110 },
    { label: 'Days 22–31', amount: 150 }
  ])
})

test('uses the selected month for empty data and short months', () => {
  const february = DateTime.local(2024, 2, 1)
  const quarters = getMonthlySpendingQuarters([], february)
  assert.deepEqual(quarters, [
    { label: 'Days 1–7', amount: 0 },
    { label: 'Days 8–14', amount: 0 },
    { label: 'Days 15–21', amount: 0 },
    { label: 'Days 22–29', amount: 0 }
  ])
  assert.equal(getMonthlySpendingQuarters([tx(29, -8, february)], february)[3].amount, 8)
  assert.equal(
    getMonthlySpendingQuarters([tx(28, -8, february)], DateTime.local(2023, 2, 1))[3].label,
    'Days 22–28'
  )
})

test('finds the segment under a bar position, skipping empty ones', () => {
  const amounts = [100, 0, 50, 0]
  assert.equal(findSegment(amounts, 0), 0)
  assert.equal(findSegment(amounts, 101), 2)
  assert.equal(findSegment(amounts, 500), 2)
  assert.equal(findSegment([0, 0], 0), -1)
})

test('warns near the budget and flags spending over it', () => {
  // The warning starts past 75% of the budget by default
  assert.equal(getBudgetVariant(monthlyBudget * 0.75), 'credit')
  assert.equal(getBudgetVariant(monthlyBudget * 0.75 + 1), 'warning')
  assert.equal(getBudgetVariant(monthlyBudget), 'warning')
  assert.equal(getBudgetVariant(monthlyBudget + 1), 'debit')
})

test('ignores transactions outside the selected month and year', () => {
  assert.deepEqual(
    getMonthlySpendingQuarters(
      [
        tx(1, -10, DateTime.local(2025, 12, 1)),
        tx(1, -20, DateTime.local(2026, 11, 1)),
        tx(1, -30)
      ],
      month
    ).map((quarter) => quarter.amount),
    [30, 0, 0, 0]
  )
})
