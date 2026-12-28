<script setup lang="ts">
import { ChevronRight } from 'lucide-vue-next'
import { DateTime } from 'luxon'
import { computed } from 'vue'

import BudgetPace from '@/components/finance/BudgetPace.vue'
import CategoryIcon from '@/components/ui/icon/CategoryIcon.vue'
import WidgetCard from '@/components/widgets/WidgetCard.vue'
import { formatBalance } from '@/lib/balance'
import type { ITransaction } from '@/lib/models'
import { balanceChartVariants, balanceTextVariants } from '@/lib/variants'

const props = withDefaults(
  defineProps<{
    transactions: ITransaction[]
    budget: number
    categories?: { id: string; label: string; spent: number; budget: number }[]
    today?: DateTime
    /** Any time in the month to describe; defaults to the current one. */
    month?: DateTime
  }>(),
  { categories: () => [], today: () => DateTime.now(), month: undefined }
)

const month = computed(() => props.month ?? props.today)
const query = computed(() => ({ m: month.value.month, y: month.value.year }))

// Closest to (or furthest over) its limit first.
const tightest = computed(() =>
  [...props.categories]
    .sort((a, b) => b.spent / (b.budget || 1) - a.spent / (a.budget || 1))
    .slice(0, 3)
    .map((category) => ({
      ...category,
      variant:
        category.spent > category.budget
          ? ('debit' as const)
          : category.spent > category.budget * 0.75
            ? ('warning' as const)
            : ('credit' as const),
      share: Math.min(category.spent / (category.budget || 1), 1) * 100
    }))
)

const money = (amount: number) => formatBalance(amount, true, 0)
</script>

<template>
  <WidgetCard :title="month.monthLong!" :to="{ name: 'transactions-list', query }">
    <BudgetPace :transactions="transactions" :budget="budget" :today="today" :month="month" />
    <RouterLink
      :to="{ name: 'budgets', query }"
      class="font-title flex items-center gap-1 pt-2 font-semibold"
    >
      Budgets <ChevronRight class="size-4" />
    </RouterLink>
    <ul v-if="tightest.length" class="font-title mt-2 grid gap-2 sm:grid-cols-3">
      <li v-for="category in tightest" :key="category.id">
        <RouterLink
          :to="{ name: 'category-detail', params: { id: category.id }, query }"
          class="bg-background/50 hover:bg-background block rounded-lg p-3 transition-colors"
        >
          <span class="flex items-center gap-2">
            <CategoryIcon :category="category.id" class="size-4 shrink-0" />
            <span class="truncate text-sm font-medium capitalize">{{ category.label }}</span>
          </span>
          <span class="mt-1 block text-sm tabular-nums">
            <span class="font-semibold" :class="balanceTextVariants({ variant: category.variant })">
              {{ money(category.budget - category.spent) }}
            </span>
            <span class="text-muted-foreground">
              {{ category.spent > category.budget ? ' over' : ' left' }} of
              {{ money(category.budget) }}
            </span>
          </span>
          <span class="bg-foreground/10 mt-2 block h-1 overflow-hidden rounded-full">
            <span
              class="block h-full rounded-full"
              :class="balanceChartVariants({ variant: category.variant })"
              :style="{ width: `${category.share}%` }"
            />
          </span>
        </RouterLink>
      </li>
    </ul>
  </WidgetCard>
</template>
