<script setup lang="ts">
import CategoryMetricsChart from './CategoryMetricsChart.vue'
import CategoryTrendItem from './CategoryTrendItem.vue'
import { ref, unref } from 'vue'
import { computed } from 'vue'

import { ItemGroup } from '@/components/ui/item'
import { getCategoriesList } from '@/composables/categories'
import { useDateProps } from '@/composables/dateProps'
import { useFilters } from '@/composables/filters'
import { getTransactionsInWindow, useFilteredTransactions } from '@/composables/transactions'
import type { ICategory } from '@/lib/models'

const props = defineProps<{
  m: number
  y: number
  windowSize?: number
}>()

const selectedUser = ref<string | undefined>('all')

const { data: categories } = getCategoriesList()
const { month, year, date } = useDateProps(props)

const windowSize = computed(() => props.windowSize ?? 18)
const windowStart = computed(() => date.value.startOf('month').minus({ months: unref(windowSize) }))
const windowEnd = computed(() => date.value.endOf('month'))
const { data: transactions } = getTransactionsInWindow(windowStart, windowEnd)
const { transactions: inWindowTx } = useFilteredTransactions(
  transactions,
  useFilters({
    byUser: { user_id: computed(() => selectedUser.value || 'all') },
    byDateRange: {
      start: windowStart,
      end: windowEnd
    }
  }).filters
)

const { transactions: monthTransactions } = useFilteredTransactions(
  inWindowTx,
  useFilters({
    byMonth: { month, year }
  }).filters
)

const inWindowTxByCategory = (category: ICategory) =>
  useFilteredTransactions(
    inWindowTx,
    useFilters({
      byCategory: { categories: [category.id] }
    }).filters
  ).transactions

const activeMonthTotal = (category: ICategory) => {
  const { total } = useFilteredTransactions(
    monthTransactions,
    useFilters({
      byCategory: { categories: [category.id] }
    }).filters
  )
  return total
}
</script>

<template>
  <div class="space-y-3">
    <div class="bg-muted rounded-md p-3">
      <CategoryMetricsChart
        :transactions="inWindowTx"
        :categories="categories"
        :months="windowSize"
        :active-month="date"
      />
    </div>
    <ItemGroup class="grid grid-cols-1 gap-2 lg:grid-cols-2">
      <template
        v-for="category in categories.filter((category) => category.id != 'transfer')"
        :key="category.id"
      >
        <CategoryTrendItem
          :category="category"
          :transactions="inWindowTxByCategory(category)"
          :months="windowSize"
          :active-month="computed(() => date)"
          :active-month-total="activeMonthTotal(category)"
          :inverted="category.id === 'income'"
        />
      </template>
    </ItemGroup>
  </div>
</template>
