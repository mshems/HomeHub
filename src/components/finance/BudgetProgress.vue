<script setup lang="ts">
import { ChevronDown, ChevronUp, TrendingUp } from 'lucide-vue-next'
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
  <div class="flex items-center gap-3">
    <slot name="icon" />
    <!-- Without a budget there is no bar, so the label centres against the amount and average. -->
    <div class="grid min-w-0 grow grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2">
      <span class="truncate font-medium capitalize" :class="budget === undefined && 'row-span-2'">
        {{ label }}
      </span>
      <span class="justify-self-end tabular-nums">
        <span class="font-medium" :class="trend && balanceTextVariants(trend)">
          <component
            :is="trend.icon"
            v-if="trend"
            class="mb-0.5 inline size-4"
            role="img"
            :aria-label="trend.label"
          />
          {{ money(spent) }}
        </span>
        <template v-if="budget !== undefined">
          <span class="text-muted-foreground"> of </span>
          {{ money(budget) }}
        </template>
      </span>
      <div
        v-if="budget !== undefined"
        class="bg-muted col-span-2 my-1 h-2 overflow-hidden rounded-full"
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
      <span v-if="budget !== undefined" class="text-sm" :class="balanceTextVariants({ variant })">
        {{ money(remaining) }} {{ remaining < 0 ? 'over' : 'left' }}
      </span>
      <span
        v-if="average !== undefined"
        class="text-muted-foreground col-start-2 justify-self-end text-sm tabular-nums"
      >
        <TrendingUp class="mb-0.5 inline size-4" aria-hidden="true" />
        {{ money(average) }} avg
      </span>
    </div>
  </div>
</template>
