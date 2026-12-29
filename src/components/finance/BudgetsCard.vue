<script setup lang="ts">
import type { DateTime } from 'luxon'
import { computed } from 'vue'

import BudgetBar from '@/components/finance/BudgetBar.vue'
import LoadingRegion from '@/components/layout/LoadingRegion.vue'
import CategoryTile from '@/components/ui/icon/CategoryTile.vue'
import { Skeleton, SkeletonText } from '@/components/ui/skeleton'
import WidgetCard from '@/components/widgets/WidgetCard.vue'
import { formatBalance } from '@/lib/balance'
import { OTHER_BUDGET_ID } from '@/lib/budgets'
import { getBudgetVariant } from '@/lib/monthlySpending'
import { balanceTextVariants } from '@/lib/variants'

const props = defineProps<{
  categories: { id: string; label: string; spent: number; budget: number }[]
  /** Spending in categories without a budget, which comes out of what the others leave. */
  unbudgeted: number
  month: DateTime
  loading?: boolean
}>()

const query = computed(() => ({ m: props.month.month, y: props.month.year }))

// Closest to (or furthest over) its limit first, then everything without a budget of its own.
const rows = computed(() => {
  const used = ({ spent, budget }: { spent: number; budget: number }) => spent / (budget || 1)
  const own = props.categories
    .filter(({ id }) => id !== OTHER_BUDGET_ID)
    .sort((a, b) => used(b) - used(a))
    .map((category) => ({
      ...category,
      to: { name: 'category-detail', params: { id: category.id }, query: query.value }
    }))
  const other = props.categories.find(({ id }) => id === OTHER_BUDGET_ID)
  const spent = (other?.spent ?? 0) + props.unbudgeted
  const budget = other?.budget ?? 0
  if (!spent && !budget) return own
  return [
    ...own,
    {
      id: OTHER_BUDGET_ID,
      label: 'Everything else',
      spent,
      budget,
      to: { name: 'budgets', query: query.value }
    }
  ]
})
const over = computed(() => rows.value.filter(({ spent, budget }) => spent > budget).length)

const money = (amount: number) => formatBalance(amount, true, 0)
</script>

<template>
  <WidgetCard title="Budgets" :to="{ name: 'budgets', query }">
    <template #action>
      <span v-if="over && !loading" class="text-muted-foreground text-sm">{{ over }} over</span>
    </template>
    <LoadingRegion
      v-if="loading"
      label="Loading budgets..."
      class="grid gap-x-8 gap-y-4 sm:grid-cols-2"
    >
      <div v-for="row in 5" :key="row" class="py-1">
        <div class="mb-2 flex items-center gap-3">
          <Skeleton class="size-9 shrink-0 rounded-lg" />
          <span class="min-w-0 grow"><SkeletonText class="w-24" /></span>
          <span class="shrink-0 text-right">
            <span class="block"><SkeletonText class="w-16" /></span>
            <span class="block text-sm"><SkeletonText class="w-20" /></span>
          </span>
        </div>
        <Skeleton class="h-2 rounded-full" />
      </div>
    </LoadingRegion>
    <ul v-else class="grid gap-x-8 gap-y-4 sm:grid-cols-2">
      <li v-for="row in rows" :key="row.id" class="min-w-0">
        <RouterLink
          :to="row.to"
          class="hover:text-accent-typography focus-visible:ring-ring block rounded-md py-1 focus-visible:ring-2 focus-visible:outline-hidden"
        >
          <span class="mb-2 flex items-center gap-3">
            <CategoryTile :category="row.id" class="size-9" />
            <span class="min-w-0 grow truncate font-medium first-letter:uppercase">
              {{ row.label }}
            </span>
            <span class="shrink-0 text-right tabular-nums">
              <span
                class="block font-medium"
                :class="balanceTextVariants({ variant: getBudgetVariant(row.spent, row.budget) })"
              >
                {{ money(row.budget - row.spent) }} {{ row.spent > row.budget ? 'over' : 'left' }}
              </span>
              <span class="text-muted-foreground block text-sm">
                {{ money(row.spent) }} of {{ money(row.budget) }}
              </span>
            </span>
          </span>
          <BudgetBar :label="row.label" :spent="row.spent" :budget="row.budget" />
        </RouterLink>
      </li>
    </ul>
  </WidgetCard>
</template>
