<script setup lang="ts">
import { DateTime } from 'luxon'
import { computed } from 'vue'

import BudgetBar from '@/components/finance/budgets/BudgetBar.vue'
import DetailAmount from '@/components/finance/details/DetailAmount.vue'
import { formatBalance } from '@/lib/balance'
import { getBudgetVariant } from '@/lib/monthlySpending'
import { balanceTextVariants } from '@/lib/variants'

/** How much of a category's budget is used in `month`, at the top of its page. */
const props = defineProps<{
  category: string
  label: string
  spent: number
  budget: number
  month: DateTime
}>()

const over = computed(() => props.spent > props.budget)
const variant = computed(() => getBudgetVariant(props.spent, props.budget))
// There is no share of a budget of nothing.
const used = computed(() =>
  props.budget > 0 ? `${Math.round((props.spent / props.budget) * 100)}% used` : ''
)
// Today included, and only while the month is under way.
const daysLeft = computed(() => {
  const today = DateTime.now()
  if (!props.month.hasSame(today, 'month')) return ''
  const days = today.daysInMonth! - today.day + 1
  return days === 1 ? 'Last day of the month' : `${days} days to go`
})
const money = (amount: number) => formatBalance(amount, true, 0)
</script>

<template>
  <div>
    <div class="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
      <DetailAmount type="debit" :caption="`Spent in ${month.monthLong}`">
        {{ money(spent) }}
        <span class="text-muted-foreground text-base font-medium">of {{ money(budget) }}</span>
      </DetailAmount>
      <p
        class="font-title text-xl font-semibold tabular-nums"
        :class="balanceTextVariants({ variant })"
      >
        {{ money(budget - spent) }} {{ over ? 'over' : 'left' }}
      </p>
    </div>
    <BudgetBar
      :category="category"
      :label="label"
      :spent="spent"
      :budget="budget"
      class="mt-3 h-4"
    />
    <div
      v-if="used || daysLeft"
      class="text-muted-foreground mt-2 flex justify-between gap-4 text-sm tabular-nums"
    >
      <span>{{ used }}</span>
      <span>{{ daysLeft }}</span>
    </div>
  </div>
</template>
