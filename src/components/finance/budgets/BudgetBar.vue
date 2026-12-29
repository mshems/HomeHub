<script setup lang="ts">
import { computed, type HTMLAttributes } from 'vue'

import { getBudgetVariant } from '@/lib/monthlySpending'
import { cn } from '@/lib/utils'
import { balanceChartVariants } from '@/lib/variants'

// `highlight` is the part of `spent` to pick out, such as one transaction's.
const props = defineProps<{
  label: string
  spent: number
  budget: number
  highlight?: number
  class?: HTMLAttributes['class']
}>()

const share = computed(() => {
  if (props.budget > 0) return Math.round((props.spent / props.budget) * 100)
  return props.spent > 0 ? 100 : 0
})
// Of the filled part, so that it stays in proportion when the bar is full.
const highlighted = computed(() => {
  if (!props.highlight || props.highlight < 0 || props.spent <= 0) return 0
  return Math.min(props.highlight / props.spent, 1) * 100
})
// Over budget, the full bar stands for what was spent, and the limit falls short of its end.
const limit = computed(() =>
  props.budget > 0 && props.spent > props.budget ? (props.budget / props.spent) * 100 : undefined
)
const variant = computed(() => getBudgetVariant(props.spent, props.budget))
</script>

<template>
  <div
    :class="cn('bg-muted relative h-2 overflow-hidden rounded-full', props.class)"
    role="progressbar"
    :aria-label="`${label} budget used`"
    aria-valuemin="0"
    aria-valuemax="100"
    :aria-valuenow="Math.min(share, 100)"
    :aria-valuetext="
      highlighted ? `${share}%, ${Math.round(highlighted)}% of it highlighted` : `${share}%`
    "
  >
    <div
      class="flex h-full overflow-hidden rounded-full"
      :class="balanceChartVariants({ variant })"
      :style="{ width: `${Math.min(share, 100)}%` }"
    >
      <!-- The rest of the spending is faded, leaving the highlight at the end. -->
      <template v-if="highlighted">
        <div class="bg-card/60 flex-1" />
        <div class="min-w-1" :style="{ width: `${highlighted}%` }" />
      </template>
    </div>
    <div
      v-if="limit !== undefined"
      class="bg-foreground absolute inset-y-0 w-0.5 -translate-x-1/2"
      :style="{ left: `${limit}%` }"
      aria-hidden="true"
    />
  </div>
</template>
