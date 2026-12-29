<script setup lang="ts">
import { computed, unref } from 'vue'

import FilterDrawer from '@/components/finance/filters/FilterDrawer.vue'
import FilterSwitch from '@/components/finance/filters/FilterSwitch.vue'
import { hasRecurrenceFilters, type FilterContext } from '@/composables/filters'
import type { ICategory, IRecurringTransaction } from '@/lib/models'
import { filterRecurringTransactions, type RecurrenceStatus } from '@/lib/recurrences'

const props = defineProps<{
  filterContext: FilterContext
  recurrences: IRecurringTransaction[]
  categories: ICategory[]
}>()
const open = defineModel<boolean>('open', { default: false })
const { filters, setFilter } = props.filterContext
const status = computed<RecurrenceStatus | 'all'>({
  get: () => unref(filters.value.byRecurrenceStatus?.status) ?? 'active',
  set: (value) => setFilter('byRecurrenceStatus', { status: value })
})
const activeCount = computed(() => filterRecurringTransactions(props.recurrences, 'active').length)
const statusOptions = computed<{ value: RecurrenceStatus | 'all'; label: string; count: number }[]>(
  () => [
    { value: 'all', label: 'All', count: props.recurrences.length },
    { value: 'active', label: 'Active', count: activeCount.value },
    {
      value: 'inactive',
      label: 'Inactive',
      count: props.recurrences.length - activeCount.value
    }
  ]
)
</script>

<template>
  <FilterDrawer
    v-model:open="open"
    :filterContext="filterContext"
    :categories="categories"
    :showClear="hasRecurrenceFilters(filterContext) && !open"
  >
    <FilterSwitch v-model="status" label="Recurrence status" :options="statusOptions" />
  </FilterDrawer>
</template>
