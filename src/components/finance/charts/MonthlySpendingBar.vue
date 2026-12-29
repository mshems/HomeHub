<script setup lang="ts">
import type { Plugin } from 'chart.js'
import type { DateTime } from 'luxon'
import { computed, useTemplateRef } from 'vue'

import SegmentBar from '@/components/finance/charts/SegmentBar.vue'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton, SkeletonText } from '@/components/ui/skeleton'
import { useFilters } from '@/composables/filters'
import { useThemeColors } from '@/composables/themeColors'
import { useFilteredTransactions } from '@/composables/transactions'
import { formatBalance, formatShare } from '@/lib/balance'
import { TRANSFER_CATEGORY_ID } from '@/lib/budgets'
import type { ITransaction } from '@/lib/models'
import { getBudgetVariant, getMonthlySpendingQuarters } from '@/lib/monthlySpending'
import { cn } from '@/lib/utils'
import { balanceTextVariants } from '@/lib/variants'

const props = defineProps<{
  transactions: ITransaction[]
  month?: DateTime
  budget: number
  loading?: boolean
}>()
const transactions = computed(() =>
  props.transactions.filter(({ category }) => category !== TRANSFER_CATEGORY_ID)
)
const { total: totalRecurringExpenses } = useFilteredTransactions(
  transactions,
  useFilters({ byRecurring: { recurring: true }, byCredit: { credit: false } }).filters
)
const { total: totalExpensesNonRecurring, transactions: nonRecurringExpenses } =
  useFilteredTransactions(
    transactions,
    useFilters({ byRecurring: { recurring: false }, byCredit: { credit: false } }).filters
  )

const recurring = computed(() => Math.abs(totalRecurringExpenses.value))
const other = computed(() => Math.abs(totalExpensesNonRecurring.value))
const spent = computed(() => recurring.value + other.value)
const variant = computed(() => getBudgetVariant(spent.value, props.budget))

const remaining = computed(() => Math.max(0, props.budget - spent.value))
const quarters = computed(() => getMonthlySpendingQuarters(nonRecurringExpenses.value, props.month))
// Overspending extends the bar past the budget instead of being clipped.
const axisMaximum = computed(() => Math.max(props.budget, spent.value))

const money = (amount: number) => formatBalance(amount, true, 0)

const wrapper = useTemplateRef<HTMLDivElement>('wrapper')
const { positiveColor, negativeColor, negativeAlternateColor, mutedColor } = useThemeColors(wrapper)

// Splits the budget left after recurring expenses into quarters.
const quarterLines: Plugin<'bar'> = {
  id: 'quarterLines',
  afterDatasetsDraw({ ctx, chartArea, scales }) {
    const discretionary = props.budget - recurring.value
    if (discretionary <= 0) return
    ctx.save()
    ctx.strokeStyle = '#00000055'
    ctx.lineWidth = 1
    ctx.setLineDash([4, 3])
    ctx.beginPath()
    for (const quarter of [0.25, 0.5, 0.75]) {
      const x = scales.x.getPixelForValue(recurring.value + discretionary * quarter)
      ctx.moveTo(x, chartArea.top)
      ctx.lineTo(x, chartArea.bottom)
    }
    ctx.stroke()
    ctx.restore()
  }
}

const share = (amount: number) => formatShare(amount, props.budget)

// In bar order, starting from the left.
const segments = computed(() => [
  {
    name: 'Recurring',
    amount: recurring.value,
    color: mutedColor.value,
    label: share(recurring.value),
    labelColor: 'hsl(235 25% 12%)'
  },
  ...quarters.value.map(({ label, amount }, index) => ({
    name: label,
    amount,
    color: index % 2 === 0 ? negativeColor.value : negativeAlternateColor.value,
    label: share(amount),
    labelColor: 'hsl(0 80% 10%)'
  })),
  {
    name: 'Remaining',
    amount: remaining.value,
    color: positiveColor.value,
    label: share(remaining.value),
    labelColor: 'hsl(120 100% 15%)'
  }
])

const getTooltip = (index: number) => {
  const segment = segments.value[index]
  const weeks = segments.value.slice(1, -1)
  const isWeek = weeks.includes(segment)
  return {
    // Narrow weeks are hard to target, so any of them lists all four.
    rows: isWeek ? weeks : [segment],
    active: segment.name,
    footer: isWeek
      ? { name: 'Total', amount: money(other.value), share: share(other.value) }
      : { name: 'Budget', amount: money(props.budget), share: '' }
  }
}

// const spendingLines: Plugin<'bar'> = {
//   id: 'spendingLines',
//   afterDatasetsDraw({ ctx, chartArea, scales }) {
//     ctx.save()
//     ctx.fillStyle = backgroundColor.value
//     let amount = recurring.value
//     let previous = false
//     for (const quarter of quarters.value) {
//       if (!quarter.amount) continue
//       if (previous) {
//         const x = scales.x.getPixelForValue(amount)
//         ctx.fillRect(x - 1, chartArea.top, 2, chartArea.height)
//       }
//       previous = true
//       amount += quarter.amount
//     }
//     ctx.restore()
//   }
// }
</script>

<template>
  <Card>
    <CardHeader class="px-4 pt-4 pb-2">
      <CardTitle class="font-title text-xl leading-snug font-semibold">
        <div class="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <div>Spending</div>
          <div v-if="loading" class="text-lg sm:ml-auto"><SkeletonText class="w-36" /></div>
          <div
            v-else
            class="text-card-foreground flex max-w-full flex-wrap items-baseline gap-x-1 text-lg sm:ml-auto"
          >
            <span :class="cn(balanceTextVariants({ variant }), 'whitespace-nowrap')">
              {{ formatBalance(spent, true, 0) }}
            </span>
            <span class="text-muted-foreground whitespace-nowrap">spent of</span>
            <span class="whitespace-nowrap">{{ formatBalance(budget, true, 0) }}</span>
          </div>
        </div>
      </CardTitle>
    </CardHeader>
    <CardContent class="px-4 pt-0">
      <div ref="wrapper">
        <Skeleton v-if="loading" class="h-8 rounded" />
        <SegmentBar
          v-else
          v-slot="{ index }"
          :segments="segments"
          :maximum="axisMaximum"
          :plugins="[quarterLines]"
          :subject="month?.toMillis()"
        >
          <template v-for="tooltip in [getTooltip(index)]" :key="tooltip.active">
            <div class="grid grid-cols-[auto_auto_auto] gap-x-4">
              <!-- `contents` lays the cells out on the grid while they share the row's emphasis. -->
              <div
                v-for="row in tooltip.rows"
                :key="row.name"
                class="contents"
                :class="row.name === tooltip.active ? 'font-semibold' : 'text-muted-foreground'"
              >
                <span>{{ row.name }}</span>
                <span class="text-right tabular-nums">{{ money(row.amount) }}</span>
                <span class="text-right tabular-nums">{{ share(row.amount) || '—' }}</span>
              </div>
              <div
                class="border-muted-foreground/50 col-span-3 mt-1 grid grid-cols-subgrid border-t pt-1"
              >
                <span>{{ tooltip.footer.name }}</span>
                <span class="text-right tabular-nums">{{ tooltip.footer.amount }}</span>
                <span class="text-right tabular-nums">{{ tooltip.footer.share }}</span>
              </div>
            </div>
          </template>
        </SegmentBar>
      </div>
    </CardContent>
  </Card>
</template>
