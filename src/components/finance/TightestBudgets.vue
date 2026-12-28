<script setup lang="ts">
import { ChevronRight } from 'lucide-vue-next'
import { DateTime } from 'luxon'
import { computed } from 'vue'

import CategoryTile from '@/components/ui/icon/CategoryTile.vue'
import { formatBalance } from '@/lib/balance'
import { balanceChartVariants, balanceTextVariants } from '@/lib/variants'

const props = defineProps<{
  categories: { id: string; label: string; spent: number; budget: number }[]
  month: DateTime
}>()

const query = computed(() => ({ m: props.month.month, y: props.month.year }))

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
  <div>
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
  </div>
</template>
