<script setup lang="ts">
import { ChevronRight } from 'lucide-vue-next'
import { DateTime } from 'luxon'
import { computed } from 'vue'

import SpendingPaceChart from '@/components/finance/SpendingPaceChart.vue'
import CategoryIcon from '@/components/ui/icon/CategoryIcon.vue'
import WidgetCard from '@/components/widgets/WidgetCard.vue'
import { formatBalance } from '@/lib/balance'
import { getSpendingPace } from '@/lib/financeSummary'
import type { ITransaction } from '@/lib/models'
import { balanceChartVariants, balanceTextVariants, balanceVariants } from '@/lib/variants'

const props = withDefaults(
  defineProps<{
    transactions: ITransaction[]
    budget: number
    categories?: { id: string; label: string; spent: number; budget: number }[]
    today?: DateTime
  }>(),
  { categories: () => [], today: () => DateTime.now() }
)

const query = computed(() => ({ m: props.today.month, y: props.today.year }))
const pace = computed(() => getSpendingPace(props.transactions, props.budget, props.today))
// Includes what is scheduled for later in the month.
const total = computed(() => Math.max(0, pace.value.spent[pace.value.spent.length - 1]))
const remaining = computed(() => props.budget - total.value)
const ahead = computed(
  () => pace.value.spent[props.today.day] - pace.value.expected[props.today.day]
)

const variant = computed(() => {
  if (remaining.value < 0) return 'debit'
  return ahead.value > 0 ? 'warning' : 'credit'
})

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
  <WidgetCard :title="today.monthLong!" :to="{ name: 'transactions-list', query }">
    <div class="font-title flex flex-wrap items-end justify-between gap-3">
      <div>
        <p class="text-4xl font-semibold tabular-nums sm:text-5xl">
          {{ money(remaining) }}
          <span class="text-muted-foreground text-base font-medium sm:text-lg">
            {{ remaining < 0 ? 'over budget' : 'left to spend' }}
          </span>
        </p>
      </div>
      <p class="rounded-sm px-3 py-1 text-sm font-medium" :class="balanceVariants({ variant })">
        {{ money(ahead) }} {{ ahead > 0 ? 'ahead of' : 'under' }} pace
      </p>
    </div>

    <SpendingPaceChart
      class="font-title mt-3"
      :spent="pace.spent"
      :expected="pace.expected"
      :budget="budget"
      :day="today.day"
      :color="balanceTextVariants({ variant })"
    />
    <RouterLink
      :to="{ name: 'budgets', query }"
      class="font-title flex items-center gap-1 pt-2 font-semibold"
    >
      Budgets <ChevronRight class="size-4" />
    </RouterLink>
    <ul v-if="tightest.length" class="font-title mt-2 grid gap-2 sm:grid-cols-3">
      <li v-for="category in tightest" :key="category.id">
        <RouterLink
          :to="{ name: 'budgets', query }"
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
