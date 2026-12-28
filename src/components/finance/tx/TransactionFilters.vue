<script setup lang="ts">
import { FilterX, Repeat2, CalendarDays } from 'lucide-vue-next'
import { unref, computed, isRef } from 'vue'

import CategoryFilterButton from '@/components/finance/CategoryFilterButton.vue'
import FilterButton from '@/components/finance/FilterButton.vue'
import UserFilterButton from '@/components/finance/UserFilterButton.vue'
import {
  Accordion,
  AccordionContent,
  AccordionTrigger,
  AccordionItem
} from '@/components/ui/accordion'
import { Button } from '@/components/ui/button'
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

const { filters, hasFilter, hasFilters, clearFilters, setFilter, deleteFilter, toggleCategory } =
  props.filterContext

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
  <Accordion
    type="single"
    collapsible
    :modelValue="open ? 'categories' : ''"
    @update:modelValue="(value) => (open = value === 'categories')"
  >
    <AccordionItem value="categories">
      <div class="relative">
        <AccordionTrigger>
          <div class="flex w-full items-center justify-between pr-3 pl-1">
            <div class="">Filters</div>
          </div>
        </AccordionTrigger>
        <Button
          v-if="hasFilters() && !open"
          variant="accent"
          class="absolute top-4 right-11 h-8 px-2"
          type="button"
          aria-label="Clear filters"
          @click.stop="clearFilters"
        >
          <FilterX class="size-6" />
        </Button>
      </div>
      <AccordionContent class="bg-muted mt-2 space-y-2 rounded-lg p-2 pb-2">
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
        <div class="flex flex-wrap gap-2" role="group" aria-label="Categories">
          <template v-for="c in categories" :key="c.id">
            <CategoryFilterButton
              :active="
                !hasFilter('byCategory') ||
                unref(filters.byCategory?.categories)?.includes(c.id) ||
                false
              "
              :category="c"
              :transactions="computed(() => tx)"
              :aria-pressed="!!unref(filters.byCategory?.categories)?.includes(c.id)"
              :aria-label="c.name"
              :title="c.name"
              @toggle="toggleCategory(c.id)"
            />
          </template>
        </div>
      </AccordionContent>
    </AccordionItem>
  </Accordion>
</template>
