<script setup lang="ts">
import { BarElement, CategoryScale, Chart as ChartJS, LinearScale, Tooltip } from 'chart.js'
import type { Plugin } from 'chart.js'
import { DateTime } from 'luxon'
import { computed, toRef, useTemplateRef } from 'vue'
import { Bar } from 'vue-chartjs'

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useFilters } from '@/composables/filters'
import { useThemeColors } from '@/composables/themeColors'
import { useFilteredTransactions } from '@/composables/transactions'
import { formatBalance } from '@/lib/balance'
import type { ITransaction } from '@/lib/models'
import { getMonthlySpendingQuarters } from '@/lib/monthlySpending'
import { cn } from '@/lib/utils'
import { balanceTextVariants } from '@/lib/variants'

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip)

const props = defineProps<{
  transactions: ITransaction[]
  month?: DateTime
}>()
const transactions = toRef(props, 'transactions')
const { total: totalRecurringExpenses } = useFilteredTransactions(
  transactions,
  useFilters({ byRecurring: { recurring: true }, byCredit: { credit: false } }).filters
)
const { total: totalExpensesNonRecurring, transactions: nonRecurringExpenses } =
  useFilteredTransactions(
    transactions,
    useFilters({ byRecurring: { recurring: false }, byCredit: { credit: false } }).filters
  )

const maximum = 8540
const threshold = 1000

const recurring = computed(() => Math.abs(totalRecurringExpenses.value))
const other = computed(() => Math.abs(totalExpensesNonRecurring.value))
const spent = computed(() => recurring.value + other.value)
const variant = computed(() => {
  if (spent.value > maximum) return 'debit'
  if (spent.value > maximum - threshold) return 'warning'
  return 'credit'
})

const remaining = computed(() => Math.max(0, maximum - spent.value))
const quarters = computed(() => getMonthlySpendingQuarters(nonRecurringExpenses.value, props.month))

const wrapper = useTemplateRef<HTMLDivElement>('wrapper')
const { positiveColor, negativeColor, negativeAlternateColor, mutedColor, backgroundColor } =
  useThemeColors(wrapper)

// Splits the budget left after recurring expenses into quarters.
const quarterLines: Plugin<'bar'> = {
  id: 'quarterLines',
  afterDatasetsDraw({ ctx, chartArea, scales }) {
    const discretionary = maximum - recurring.value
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

// Datasets stack in order, starting from the left.
const chartData = computed(() => ({
  labels: ['Spending'],
  datasets: [
    {
      label: 'Recurring',
      data: [recurring.value],
      backgroundColor: mutedColor.value,
      hoverBackgroundColor: mutedColor.value,
      borderColor: backgroundColor.value
    },
    ...quarters.value.map((quarter, index) => ({
      label: quarter.label,
      data: [quarter.amount],
      backgroundColor: index % 2 === 0 ? negativeColor.value : negativeAlternateColor.value,
      hoverBackgroundColor: index % 2 === 0 ? negativeColor.value : negativeAlternateColor.value
    })),
    {
      label: 'Remaining',
      data: [remaining.value],
      backgroundColor: positiveColor.value,
      hoverBackgroundColor: positiveColor.value
    }
  ]
}))

const chartOptions = computed(() => ({
  indexAxis: 'y' as const,
  responsive: true,
  maintainAspectRatio: false,
  animation: false as const,
  datasets: { bar: { barPercentage: 1, categoryPercentage: 1 } },
  plugins: {
    legend: { display: false },
    tooltip: {
      callbacks: {
        title: () => '',
        label: (ctx: any) => `${ctx.dataset.label}: ${formatBalance(ctx.parsed.x, true, 0)}`
      }
    }
  },
  scales: {
    // Overspending extends the bar past the budget instead of being clipped.
    x: { stacked: true, display: false, max: Math.max(maximum, spent.value) },
    y: { stacked: true, display: false }
  }
}))
</script>

<template>
  <Card>
    <CardHeader class="pb-2">
      <CardTitle class="font-title text-xl leading-snug font-semibold">
        <div class="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <div>Budget</div>
          <div class="flex max-w-full flex-wrap items-baseline gap-x-1 text-lg sm:ml-auto">
            <span :class="cn(balanceTextVariants({ variant }), 'whitespace-nowrap')">
              {{ formatBalance(spent, true, 0) }}
            </span>
            <span class="text-muted-foreground whitespace-nowrap">spent of</span>
            <span class="whitespace-nowrap">{{ formatBalance(maximum, true, 0) }}</span>
          </div>
        </div>
      </CardTitle>
    </CardHeader>
    <CardContent class="px-6 pt-0">
      <div ref="wrapper" class="space-y-2">
        <div
          class="h-8"
          role="img"
          :aria-label="`Recurring: ${formatBalance(recurring, true, 0)}; ${quarters.map((quarter) => `${quarter.label}: ${formatBalance(quarter.amount, true, 0)}`).join('; ')}; Remaining: ${formatBalance(remaining, true, 0)}`"
        >
          <Bar
            :data="chartData"
            :options="chartOptions"
            :plugins="[quarterLines]"
            class="rounded"
          />
        </div>
      </div>
    </CardContent>
  </Card>
</template>
