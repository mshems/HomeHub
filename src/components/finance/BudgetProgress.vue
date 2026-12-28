<script setup lang="ts">
import { ChevronDown, ChevronUp } from 'lucide-vue-next'
import { computed } from 'vue'

import { formatBalance } from '@/lib/balance'
import { getBudgetVariant } from '@/lib/monthlySpending'
import { balanceTextVariants, balanceChartVariants } from '@/lib/variants'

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
const variant = computed(() => getBudgetVariant(props.spent, props.budget))
const remaining = computed(() => (props.budget ?? 0) - props.spent)
const share = computed(() => {
  if (props.budget && props.budget > 0) return Math.round((props.spent / props.budget) * 100)
  return props.spent > 0 ? 100 : 0
})
const money = (amount: number) => formatBalance(amount, true, 0)
</script>

<template>
  <div class="flex flex-col gap-2">
    <div class="flex items-center gap-3">
      <slot name="icon" />
      <div class="min-w-0 grow">
        <div class="truncate font-sans font-medium capitalize">{{ label }}</div>
        <div
          v-if="average !== undefined"
          class="text-muted-foreground truncate text-sm tabular-nums"
        >
          {{ money(average) }} /mo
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
        <div v-if="budget !== undefined" class="text-muted-foreground text-sm">
          of {{ money(budget) }}
        </div>
      </div>
    </div>

    <div v-if="budget !== undefined" class="flex items-center gap-3">
      <div
        class="bg-muted h-2 grow overflow-hidden rounded-full"
        role="progressbar"
        :aria-label="`${label} budget used`"
        aria-valuemin="0"
        aria-valuemax="100"
        :aria-valuenow="Math.min(share, 100)"
        :aria-valuetext="`${share}%`"
      >
        <div
          class="h-full rounded-full"
          :class="balanceChartVariants({ variant })"
          :style="{ width: `${Math.min(share, 100)}%` }"
        />
      </div>
      <span
        class="w-20 shrink-0 text-right text-sm tabular-nums"
        :class="balanceTextVariants({ variant })"
      >
        {{ money(Math.abs(remaining)) }} {{ remaining < 0 ? 'over' : 'left' }}
      </span>
    </div>
  </div>
</template>
