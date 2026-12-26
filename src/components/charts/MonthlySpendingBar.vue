<script setup lang="ts">
import { BarElement, CategoryScale, Chart as ChartJS, LinearScale, Tooltip } from 'chart.js'
import { computed, toRef, useTemplateRef } from 'vue'
import { Bar } from 'vue-chartjs'

import { Card, CardContent } from '@/components/ui/card'
import { useFilters } from '@/composables/filters'
import { useThemeColors } from '@/composables/themeColors'
import { useFilteredTransactions } from '@/composables/transactions'
import { formatBalance } from '@/lib/balance'
import type { ITransaction } from '@/lib/models'

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip)

const props = defineProps<{
  transactions: ITransaction[]
}>()
const transactions = toRef(props, 'transactions')
const { total: totalRecurringExpenses } = useFilteredTransactions(
  transactions,
  useFilters({ byRecurring: { recurring: true }, byCredit: { credit: false } }).filters
)
const { total: totalExpensesNonRecurring } = useFilteredTransactions(
  transactions,
  useFilters({ byRecurring: { recurring: false }, byCredit: { credit: false } }).filters
)
const maximum = 8540

const recurring = computed(() => Math.abs(totalRecurringExpenses.value))
const other = computed(() => Math.abs(totalExpensesNonRecurring.value))
const spent = computed(() => recurring.value + other.value)
const remaining = computed(() => Math.max(0, maximum - spent.value))

const wrapper = useTemplateRef<HTMLDivElement>('wrapper')
const { positiveColor, negativeColor, mutedColor } = useThemeColors(wrapper)

// Datasets stack in order, starting from the left.
const chartData = computed(() => ({
  labels: ['Spending'],
  datasets: [
    {
      label: 'Recurring',
      data: [recurring.value],
      backgroundColor: mutedColor.value,
      hoverBackgroundColor: mutedColor.value,
      borderRadius: 2
    },
    {
      label: 'Other spending',
      data: [other.value],
      backgroundColor: negativeColor.value,
      hoverBackgroundColor: negativeColor.value,
      borderRadius: 2
    },
    {
      label: 'Remaining',
      data: [remaining.value],
      backgroundColor: positiveColor.value,
      hoverBackgroundColor: positiveColor.value,
      borderRadius: 2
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
    <CardContent class="p-4">
      <div ref="wrapper" class="space-y-2">
        <p class="font-title font-medium">
          Budget: {{ formatBalance(spent, true, 0) }} / {{ formatBalance(maximum, true, 0) }}
        </p>
        <div class="h-8">
          <Bar :data="chartData" :options="chartOptions" class="rounded" />
        </div>
      </div>
    </CardContent>
  </Card>
</template>
