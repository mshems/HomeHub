import { useTransactionsInWindow } from './transactions'
import { DateTime } from 'luxon'
import { computed, ref, watch, type Ref } from 'vue'

import type { ICategory } from '@/lib/models'
import { getPastNames, suggestCategory, suggestNames } from '@/lib/suggestions'

/** As many as on the Overview, so that what it loaded is used again. */
const MONTHS = 12

interface TransactionFields {
  name: Ref<string>
  category: Ref<string>
  credit: Ref<boolean>
  categories: Ref<ICategory[]>
  defaultCategory: string
}

/**
 * Suggests names for a new transaction from those of the past year, and keeps its category at the
 * one suggested for its name until another is chosen with `chooseCategory`.
 */
export const useTransactionSuggestions = ({
  name,
  category,
  credit,
  categories,
  defaultCategory
}: TransactionFields) => {
  const now = DateTime.now()
  const { data: transactions } = useTransactionsInWindow(
    now.startOf('month').minus({ months: MONTHS - 1 }),
    now
  )
  const past = computed(() => getPastNames(transactions.value, credit.value))
  const names = computed(() => suggestNames(past.value, name.value))

  const chosen = ref(false)
  const suggested = computed(() =>
    suggestCategory(past.value, name.value, categories.value, credit.value)
  )
  watch([suggested, credit], () => {
    if (chosen.value) return
    category.value = suggested.value ?? (credit.value ? 'income' : defaultCategory)
  })
  const chooseCategory = (value: string) => {
    chosen.value = true
    category.value = value
  }
  /** Whether the category is a suggestion, rather than chosen or the default. */
  const isSuggested = computed(() => !chosen.value && !!suggested.value)
  return { names, isSuggested, chooseCategory }
}
