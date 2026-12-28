<script setup lang="ts">
import { DateTime } from 'luxon'
import { computed } from 'vue'

import SpendingPaceChart from '@/components/finance/SpendingPaceChart.vue'
import { formatBalance } from '@/lib/balance'
import { getSpendingPace } from '@/lib/financeSummary'
import type { ITransaction } from '@/lib/models'
import { balanceTextVariants, balanceVariants } from '@/lib/variants'

const props = withDefaults(
  defineProps<{
    transactions: ITransaction[]
    budget: number
    /** Any time in the month to describe; defaults to the current one. */
    month?: DateTime
    today?: DateTime
    chart?: boolean
  }>(),
  { month: undefined, today: () => DateTime.now(), chart: true }
)

const month = computed(() => props.month ?? props.today)
const current = computed(() => month.value.hasSame(props.today, 'month'))
// How far into the month we are: all of a past one, none of a future one.
const day = computed(() => {
  if (current.value) return props.today.day
  return month.value < props.today ? month.value.daysInMonth! : 0
})
const pace = computed(() => getSpendingPace(props.transactions, props.budget, month.value))
// Includes what is scheduled for later in the month.
const total = computed(() => Math.max(0, pace.value.spent[pace.value.spent.length - 1]))
const remaining = computed(() => props.budget - total.value)
const ahead = computed(() => pace.value.spent[day.value] - pace.value.expected[day.value])

const variant = computed(() => {
  if (remaining.value < 0) return 'debit'
  return current.value && ahead.value > 0 ? 'warning' : 'credit'
})

const money = (amount: number) => formatBalance(amount, true, 0)
</script>

<template>
  <div>
    <div class="font-title flex flex-wrap items-end justify-between gap-3">
      <p class="text-4xl font-semibold tabular-nums sm:text-5xl">
        {{ money(remaining) }}
        <span class="text-muted-foreground text-base font-medium sm:text-lg">
          {{ remaining < 0 ? 'over budget' : current ? 'left to spend' : 'under budget' }}
        </span>
      </p>
      <p
        v-if="current"
        class="rounded-sm px-3 py-1 text-sm font-medium"
        :class="balanceVariants({ variant })"
      >
        {{ money(ahead) }} {{ ahead > 0 ? 'ahead of' : 'under' }} pace
      </p>
    </div>

    <SpendingPaceChart
      v-if="chart"
      class="font-title mt-3"
      :spent="pace.spent"
      :expected="pace.expected"
      :budget="budget"
      :day="day"
      :color="balanceTextVariants({ variant })"
    />
  </div>
</template>
