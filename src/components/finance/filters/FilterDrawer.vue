<script setup lang="ts">
import { FilterX } from 'lucide-vue-next'
import { computed, unref } from 'vue'

import CategoryFilterButton from '@/components/finance/filters/CategoryFilterButton.vue'
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger
} from '@/components/ui/accordion'
import { Button } from '@/components/ui/button'
import type { FilterContext } from '@/composables/filters'
import type { ICategory, ITransaction } from '@/lib/models'

const props = defineProps<{
  filterContext: FilterContext
  transactions: ITransaction[]
  categories: ICategory[]
  /** Whether the header offers to clear the filters. */
  showClear: boolean
}>()
const open = defineModel<boolean>('open', { default: false })

const { filters, clearFilters, toggleCategory } = props.filterContext
const selectedCategories = computed(() => unref(filters.value.byCategory?.categories) ?? [])
</script>

<template>
  <Accordion
    type="single"
    collapsible
    :modelValue="open ? 'filters' : ''"
    @update:modelValue="(value) => (open = value === 'filters')"
  >
    <AccordionItem value="filters">
      <div class="relative">
        <AccordionTrigger>
          <div class="flex w-full items-center justify-between pr-3 pl-1">
            <div>Filters</div>
          </div>
        </AccordionTrigger>
        <Button
          v-if="showClear"
          variant="accent"
          class="absolute top-2 right-11 h-8 px-2"
          type="button"
          aria-label="Clear filters"
          @click.stop="clearFilters"
        >
          <FilterX class="size-6" />
        </Button>
      </div>
      <AccordionContent class="bg-muted mt-2 space-y-2 rounded-lg p-2 pb-2">
        <!-- Filters specific to the list being filtered -->
        <slot />
        <div class="flex flex-wrap gap-2" role="group" aria-label="Categories">
          <CategoryFilterButton
            v-for="category in categories"
            :key="category.id"
            :category="category"
            :transactions="computed(() => props.transactions)"
            :active="!selectedCategories.length || selectedCategories.includes(category.id)"
            :aria-pressed="selectedCategories.includes(category.id)"
            :aria-label="category.name"
            :title="category.name"
            @toggle="toggleCategory(category.id)"
          />
        </div>
      </AccordionContent>
    </AccordionItem>
  </Accordion>
</template>
