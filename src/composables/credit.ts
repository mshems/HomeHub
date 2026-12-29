import { ref, type Ref } from 'vue'

/**
 * Whether a transaction is money in. Choosing income also picks its category, and going back to
 * an expense restores the category from before, so that no expense is left filed as income.
 */
export const useCredit = (category: Ref<string>, defaultCategory: string) => {
  const credit = ref(false)
  let expenseCategory = defaultCategory
  const setCredit = (value: boolean) => {
    if (value) {
      if (category.value !== 'income') expenseCategory = category.value
      category.value = 'income'
    } else if (credit.value && category.value === 'income') {
      category.value = expenseCategory
    }
    credit.value = value
  }
  return { credit, setCredit }
}
