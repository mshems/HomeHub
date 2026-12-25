<script setup lang="ts">
import { CalendarCheck, CalendarX, FilterX, List } from 'lucide-vue-next'
import { computed, unref } from 'vue'

import FilterButton from '@/components/finance/FilterButton.vue'
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger
} from '@/components/ui/accordion'
import { Button } from '@/components/ui/button'
import type { FilterContext } from '@/composables/filters'
import type { IRecurringTransaction } from '@/lib/models'
import { filterRecurringTransactions, type RecurrenceStatus } from '@/lib/recurrences'

const props = defineProps<{
  filterContext: FilterContext
  recurrences: IRecurringTransaction[]
}>()
const { filters, hasFilters, clearFilters, setFilter } = props.filterContext
const status = computed(() => unref(filters.value.byRecurrenceStatus?.status) ?? 'active')
const activeCount = computed(() => filterRecurringTransactions(props.recurrences, 'active').length)

const toggleStatus = (value: RecurrenceStatus) => {
  if (status.value === value) clearFilters()
  else setFilter('byRecurrenceStatus', { status: value })
}
</script>

<template>
  <Accordion type="single" collapsible>
    <AccordionItem value="status">
      <div class="relative">
        <AccordionTrigger>
          <div class="flex w-full items-center justify-between pr-3 pl-1">
            <div class="py-2">Filters</div>
          </div>
        </AccordionTrigger>
        <Button
          v-if="hasFilters() && status !== 'active'"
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
      </AccordionContent>
    </AccordionItem>
  </Accordion>
</template>
