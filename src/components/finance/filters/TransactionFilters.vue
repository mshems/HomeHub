<script setup lang="ts">
import { unref, computed, isRef } from 'vue'

import FilterDrawer from '@/components/finance/filters/FilterDrawer.vue'
import FilterSwitch from '@/components/finance/filters/FilterSwitch.vue'
import { type FilterContext } from '@/composables/filters'
import type { ICategory, ITransaction, IUser } from '@/lib/models'

const props = defineProps<{
  filterContext: FilterContext
  tx: ITransaction[]
  categories: ICategory[]
  users: IUser[]
}>()
const open = defineModel<boolean>('open', { default: false })

const { filters, hasFilter, hasFilters, setFilter, deleteFilter } = props.filterContext

const recurringFilter = computed(() => {
  const filter = filters.value.byRecurring
  if (typeof filter === 'boolean' || isRef(filter)) return unref(filter)
  return unref(filter?.recurring ?? filter?.is_recurring)
})
type RecurrenceFilter = 'all' | 'recurring' | 'unconfirmed' | 'standalone'
const recurrenceOptions: { value: RecurrenceFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'recurring', label: 'Recurring' },
  { value: 'unconfirmed', label: 'Unconfirmed' },
  { value: 'standalone', label: 'Non-recurring' }
]
// Unconfirmed transactions are all recurring, so these exclude each other.
const recurrence = computed<RecurrenceFilter>({
  get: () => {
    if (hasFilter('byUnconfirmed')) return 'unconfirmed'
    if (recurringFilter.value === undefined) return 'all'
    return recurringFilter.value ? 'recurring' : 'standalone'
  },
  set: (value) => {
    deleteFilter('byRecurring')
    deleteFilter('byUnconfirmed')
    if (value === 'unconfirmed') setFilter('byUnconfirmed', true)
    else if (value !== 'all') setFilter('byRecurring', { recurring: value === 'recurring' })
  }
})
</script>

<template>
  <FilterDrawer
    v-model:open="open"
    :filterContext="filterContext"
    :categories="categories"
    :showClear="hasFilters() && !open"
  >
    <FilterSwitch v-model="recurrence" label="Recurrence" :options="recurrenceOptions" />
    <!-- <div class="flex flex-wrap gap-2">
      <template v-for="u in users" :key="u.id">
        <UserFilterButton
          :active="!hasFilter('byUser') || unref(filters.byUser?.user_id) === u.id || false"
          :user="u"
          :transactions="computed(() => tx)"
          @toggle="(v: string) => swoggleFilter('byUser', { user_id: v })"
        />
      </template>
    </div> -->
  </FilterDrawer>
</template>
