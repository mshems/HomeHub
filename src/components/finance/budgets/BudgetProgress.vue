<script setup lang="ts">
import { computed } from 'vue'

import BudgetBar from '@/components/finance/budgets/BudgetBar.vue'
import { formatBalance } from '@/lib/balance'
import { getBudgetVariant } from '@/lib/monthlySpending'
import { balanceTextVariants } from '@/lib/variants'

const props = defineProps<{
  category: string
  label: string
  spent: number
  /** Without a budget only the amount spent is shown. */
  budget?: number
}>()

// Without a budget there is no status.
const variant = computed(() =>
  props.budget === undefined ? undefined : getBudgetVariant(props.spent, props.budget)
)
const money = (amount: number) => formatBalance(amount, true, 0)
</script>

<template>
  <div class="flex flex-col gap-2">
    <div class="flex items-center gap-2 sm:gap-3">
      <slot name="icon" />
      <div class="min-w-0 grow">
        <div class="truncate font-sans font-medium capitalize">{{ label }}</div>
      </div>
      <slot name="chart" />
      <!-- A fixed width keeps the charts of all rows in one column. -->
      <div class="w-28 shrink-0 text-right tabular-nums">
        <div class="font-medium" :class="variant && balanceTextVariants({ variant })">
          <template v-if="budget === undefined">{{ money(spent) }}</template>
          <template v-else>
            {{ money(budget - spent) }} {{ spent > budget ? 'over' : 'left' }}
          </template>
        </div>
        <div v-if="budget !== undefined" class="text-muted-foreground text-sm">
          {{ money(spent) }} of {{ money(budget) }}
        </div>
      </div>
    </div>

    <BudgetBar
      v-if="budget !== undefined"
      :category="category"
      :label="label"
      :spent="spent"
      :budget="budget"
    />
  </div>
</template>
