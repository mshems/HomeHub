<script setup lang="ts">
import { TrendingUp, ChevronDown, ChevronUp } from 'lucide-vue-next'
import { computed } from 'vue'

import BudgetBar from '@/components/finance/BudgetBar.vue'
import { formatBalance } from '@/lib/balance'
import { balanceTextVariants } from '@/lib/variants'

const props = defineProps<{
  label: string
  spent: number
  /** Without a budget only the amount spent is shown. */
  budget?: number
  /** Typical monthly spending, which `spent` is marked as above or below. */
  average?: number
}>()

// Compared in cents, so that rounding errors in the average do not count.
const trend = computed(() => {
  if (props.average === undefined) return undefined
  const difference = Math.round((props.spent - props.average) * 100)
  if (difference > 0) return { icon: ChevronUp, label: 'Above average', variant: 'debit' as const }
  if (difference < 0) {
    return { icon: ChevronDown, label: 'Below average', variant: 'credit' as const }
  }
  return undefined
})
const money = (amount: number) => formatBalance(amount, true, 0)
</script>

<template>
  <div class="flex flex-col gap-2">
    <div class="flex items-center gap-2 sm:gap-3">
      <slot name="icon" />
      <div class="min-w-0 grow">
        <div class="truncate font-sans font-medium capitalize">{{ label }}</div>
        <div
          v-if="average !== undefined"
          class="text-muted-foreground truncate font-sans text-sm tabular-nums"
        >
          <TrendingUp class="mb-0.5 inline size-4" role="img" aria-label="Monthly average" />
          {{ money(average) }}
        </div>
      </div>
      <slot name="chart" />
      <!-- A fixed width keeps the charts of all rows in one column. -->
      <div class="w-20 shrink-0 text-right tabular-nums">
        <div class="font-medium" :class="trend && balanceTextVariants(trend)">
          <component
            :is="trend.icon"
            v-if="trend"
            class="mb-0.5 inline size-4"
            role="img"
            :aria-label="trend.label"
          />
          {{ money(spent) }}
        </div>
        <div v-if="budget !== undefined" class="text-muted-foreground font-sans text-sm">
          of {{ money(budget) }}
        </div>
      </div>
    </div>

    <BudgetBar v-if="budget !== undefined" :label="label" :spent="spent" :budget="budget" />
  </div>
</template>
