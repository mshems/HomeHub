<script setup lang="ts">
import { computed } from 'vue'

import { getBudgetVariant } from '@/lib/monthlySpending'
import { balanceChartVariants } from '@/lib/variants'

const props = defineProps<{ label: string; spent: number; budget: number }>()

const share = computed(() => {
  if (props.budget > 0) return Math.round((props.spent / props.budget) * 100)
  return props.spent > 0 ? 100 : 0
})
const variant = computed(() => getBudgetVariant(props.spent, props.budget))
</script>

<template>
  <div
    class="bg-foreground/10 h-2 overflow-hidden rounded-full"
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
</template>
