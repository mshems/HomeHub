<script setup lang="ts">
import { CalendarCheck, CalendarX, List } from 'lucide-vue-next'
import { computed, unref } from 'vue'

import FilterButton from '@/components/finance/filters/FilterButton.vue'
import FilterDrawer from '@/components/finance/filters/FilterDrawer.vue'
import { hasRecurrenceFilters, type FilterContext } from '@/composables/filters'
import type { ICategory, IRecurringTransaction } from '@/lib/models'
import { filterRecurringTransactions, type RecurrenceStatus } from '@/lib/recurrences'

const props = defineProps<{
  filterContext: FilterContext
  recurrences: IRecurringTransaction[]
  categories: ICategory[]
}>()
const open = defineModel<boolean>('open', { default: false })
const { filters, setFilter, deleteFilter } = props.filterContext
const status = computed(() => unref(filters.value.byRecurrenceStatus?.status) ?? 'active')
const activeCount = computed(() => filterRecurringTransactions(props.recurrences, 'active').length)

const toggleStatus = (value: RecurrenceStatus) => {
  if (status.value === value) deleteFilter('byRecurrenceStatus')
  else setFilter('byRecurrenceStatus', { status: value })
}
</script>

<template>
  <FilterDrawer
    v-model:open="open"
    :filterContext="filterContext"
    :transactions="recurrences"
    :categories="categories"
    :showClear="hasRecurrenceFilters(filterContext) && !open"
  >
    <div class="flex flex-wrap gap-2" role="group" aria-label="Recurrence status">
      <FilterButton
        value="all"
        :count="recurrences.length"
        :active="status === 'all'"
        :aria-pressed="status === 'all'"
        @toggle="setFilter('byRecurrenceStatus', { status: 'all' })"
      >
        <List class="mr-2 size-5" />
        <span class="mr-2">All</span>
      </FilterButton>
      <FilterButton
        value="active"
        :count="activeCount"
        :active="status === 'all' || status === 'active'"
        :aria-pressed="status === 'active'"
        @toggle="toggleStatus('active')"
      >
        <CalendarCheck class="mr-2 size-5" />
        <span class="mr-2">Active</span>
      </FilterButton>
      <FilterButton
        value="inactive"
        :count="recurrences.length - activeCount"
        :active="status === 'all' || status === 'inactive'"
        :aria-pressed="status === 'inactive'"
        @toggle="toggleStatus('inactive')"
      >
        <CalendarX class="mr-2 size-5" />
        <span class="mr-2">Inactive</span>
      </FilterButton>
    </div>
  </FilterDrawer>
</template>
