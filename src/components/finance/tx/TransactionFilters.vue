<script setup lang="ts">
import { Repeat2, CalendarDays } from 'lucide-vue-next'
import { unref, computed, isRef } from 'vue'

import FilterButton from '@/components/finance/FilterButton.vue'
import UserFilterButton from '@/components/finance/UserFilterButton.vue'
import FilterDrawer from '@/components/finance/tx/FilterDrawer.vue'
import { type FilterContext } from '@/composables/filters'
import { filterTransactions } from '@/lib/filters'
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
  const filter = filters.value.byRecurring ?? filters.value.byRecurring
  if (typeof filter === 'boolean' || isRef(filter)) return unref(filter)
  return unref(filter?.recurring ?? filter?.is_recurring)
})
const hasRecurringFilter = () => hasFilter('byRecurring') || hasFilter('is_recurring')
const toggleRecurring = (recurring: boolean) => {
  if (recurringFilter.value === recurring) {
    deleteFilter('byRecurring')
    deleteFilter('is_recurring')
  } else {
    deleteFilter('is_recurring')
    setFilter('byRecurring', { recurring })
  }
}
const recurringTx = filterTransactions(
  computed(() => props.tx),
  {
    byRecurring: { recurring: true }
  }
)
const standaloneTx = filterTransactions(
  computed(() => props.tx),
  {
    byRecurring: { recurring: false }
  }
)
</script>

<template>
  <FilterDrawer
    v-model:open="open"
    :filterContext="filterContext"
    :transactions="tx"
    :categories="categories"
    :showClear="hasFilters() && !open"
  >
    <div class="flex flex-wrap gap-2" role="group" aria-label="Recurrence">
      <FilterButton
        value="recurring"
        :transactions="computed(() => recurringTx)"
        :active="!hasRecurringFilter() || recurringFilter === true"
        :aria-pressed="recurringFilter === true"
        @toggle="toggleRecurring(true)"
      >
        <Repeat2 class="mr-2 size-5" />
        <span class="mr-2">Recurring</span>
      </FilterButton>
      <FilterButton
        value="standalone"
        :transactions="computed(() => standaloneTx)"
        :active="!hasRecurringFilter() || recurringFilter === false"
        :aria-pressed="recurringFilter === false"
        title="Standalone transactions, including edited occurrences"
        @toggle="toggleRecurring(false)"
      >
        <CalendarDays class="mr-2 size-5" />
        <span class="mr-2">Non-recurring</span>
      </FilterButton>
    </div>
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
