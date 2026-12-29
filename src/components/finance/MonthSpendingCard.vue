<script setup lang="ts">
import { ChevronRight } from 'lucide-vue-next'
import { DateTime } from 'luxon'
import { computed } from 'vue'

import BudgetBar from '@/components/finance/BudgetBar.vue'
import BudgetPace from '@/components/finance/BudgetPace.vue'
import CategoryTile from '@/components/ui/icon/CategoryTile.vue'
import WidgetCard from '@/components/widgets/WidgetCard.vue'
import { formatBalance } from '@/lib/balance'
import type { ITransaction } from '@/lib/models'
import { getBudgetVariant } from '@/lib/monthlySpending'
import { balanceTextVariants } from '@/lib/variants'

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
)

const money = (amount: number) => formatBalance(amount, true, 0)
</script>

<template>
  <WidgetCard title="Monthly" :to="{ name: 'transactions-list', query }">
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
            <CategoryTile :category="category.id" class="size-8" />
            <span class="truncate text-sm font-medium capitalize">{{ category.label }}</span>
          </span>
          <span class="mt-1 block text-sm tabular-nums">
            <span
              class="font-semibold"
              :class="
                balanceTextVariants({ variant: getBudgetVariant(category.spent, category.budget) })
              "
            >
              {{ money(category.budget - category.spent) }}
            </span>
            <span class="text-muted-foreground">
              {{ category.spent > category.budget ? ' over' : ' left' }} of
              {{ money(category.budget) }}
            </span>
          </span>
          <BudgetBar
            :label="category.label"
            :spent="category.spent"
            :budget="category.budget"
            class="bg-foreground/10 mt-2 h-1"
          />
        </RouterLink>
      </li>
    </ul>
  </WidgetCard>
</template>
