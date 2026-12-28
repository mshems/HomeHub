<script setup lang="ts">
import { computed } from 'vue'

import { formatBalance } from '@/lib/balance'
import { getBudgetVariant } from '@/lib/monthlySpending'
import { balanceBgVariants, balanceTextVariants, balanceChartVariants } from '@/lib/variants'

const props = defineProps<{
  label: string
  spent: number
  budget: number
}>()

const variant = computed(() => getBudgetVariant(props.spent, props.budget))
const remaining = computed(() => props.budget - props.spent)
const share = computed(() => {
  if (props.budget > 0) return Math.round((props.spent / props.budget) * 100)
  return props.spent > 0 ? 100 : 0
})
const money = (amount: number) => formatBalance(amount, true, 0)
</script>

<template>
  <div class="flex items-center gap-3">
    <slot name="icon" />
    <div class="min-w-0 grow">
      <div class="flex flex-wrap justify-between gap-x-2">
        <span class="truncate font-medium capitalize">{{ label }}</span>
        <span class="tabular-nums">
          <span class="font-medium" :class="balanceTextVariants({ variant })">
            {{ money(spent) }}
          </span>
          <span class="text-muted-foreground"> of </span>
          {{ money(budget) }}
        </span>
      </div>
      <div
        class="bg-muted my-1 h-2 overflow-hidden rounded-full"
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
      <p class="text-muted-foreground text-sm">
        {{ money(remaining) }} {{ remaining < 0 ? 'over' : 'left' }}
      </p>
    </div>
  </div>
</template>
