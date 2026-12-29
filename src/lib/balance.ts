import type { Ref } from 'vue'
import { unref } from 'vue'

export const getTransactionAmount = (amount: unknown): number | undefined => {
  if (typeof amount === 'string') {
    const value = amount.trim()
    if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(value)) return undefined
    amount = Number(value)
  }
  return typeof amount === 'number' && Number.isFinite(amount) ? amount : undefined
}

export const parseMoneyInput = (value: string): number | undefined => {
  if (value === '' || value === '.') return 0
  if (/^\d{1,2}$/.test(value)) return Number(value) / 100
  return getTransactionAmount(value)
}

export const balanceType = (balance: number | Ref<number> | undefined) => {
  const amount = getTransactionAmount(unref(balance))
  if (amount === undefined || amount === 0) return 'neutral'
  return amount > 0 ? 'credit' : 'debit'
}

export const formatBalance = (
  balance: number | Ref<number> | undefined,
  absolute: boolean = false,
  precision: number = 2
) => {
  const amount = getTransactionAmount(unref(balance))
  if (amount === undefined) return 'Amount unavailable'
  const amt = absolute ? Math.abs(amount) : amount
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: precision,
    maximumFractionDigits: precision
  }).format(amt)
}

/** `amount` as a percentage of `total`, or nothing if there is no total. */
export const formatShare = (amount: number, total: number) => {
  if (!total) return ''
  const percentage = (amount / total) * 100
  return percentage > 0 && percentage < 1 ? '<1%' : `${Math.round(percentage)}%`
}
