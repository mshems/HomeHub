<script setup lang="ts">
import { onClickOutside } from '@vueuse/core'
import {
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  LinearScale,
  LineElement,
  PointElement
} from 'chart.js'
import type { Plugin } from 'chart.js'
import { DateTime } from 'luxon'
import { computed, ref, toRef, useTemplateRef, unref, watch } from 'vue'
import { Bar } from 'vue-chartjs'

import ChartTooltip from '@/components/charts/ChartTooltip.vue'
import { useThemeColors } from '@/composables/themeColors'
import { useWNS } from '@/composables/wns'
import { formatBalance } from '@/lib/balance'
import type { ICategory, ITransaction } from '@/lib/models'

ChartJS.register(CategoryScale, LinearScale, BarElement, PointElement, LineElement)

const props = defineProps<{
  transactions: any[]
  categories: ICategory[]
  months: number
  activeMonth?: any
}>()

const wrapper = useTemplateRef<HTMLDivElement>('wrapper')
const { positiveColor, negativeColor, warningColor, mutedColor, gridColor } =
  useThemeColors(wrapper)

const nowRef = computed(() => unref(props.activeMonth) ?? DateTime.now())
const categories = toRef(props, 'categories')
const monthlyWNS = computed(() =>
  Array.from({ length: unref(props.months) }, (_, i) => {
    const monthStart = nowRef.value.startOf('month').minus({ months: unref(props.months) - 1 - i })
    const m = monthStart.month
    const y = monthStart.year
    const label = monthStart.toFormat('MMM yy')

    const monthTx = computed(() =>
      (props.transactions as ITransaction[]).filter((tx) => {
        const d = DateTime.fromSeconds(tx.timestamp)
        return d.month === m && d.year === y
      })
    )

    return { label, title: monthStart.toFormat('MMMM yyyy'), ...useWNS(monthTx, categories) }
  })
)

// Average income across all complete (non-current) months that had income
const avgIncome = computed(() => {
  const completedMonths = monthlyWNS.value.slice(0, -1).filter((m) => m.incomeTotal.value > 0)
  if (!completedMonths.length) return 0
  return completedMonths.reduce((sum, m) => sum + m.incomeTotal.value, 0) / completedMonths.length
})

const monthlyData = computed(() => {
  const result = {
    labels: monthlyWNS.value.map((m) => m.label),
    needsPct: [] as number[],
    wantsPct: [] as number[],
    savedPct: [] as number[],
    needsAmt: [] as number[],
    wantsAmt: [] as number[],
    savedAmt: [] as number[],
    // The income each month's percentages are relative to.
    income: [] as { amount: number; averaged: boolean }[]
  }

  monthlyWNS.value.forEach((m, i) => {
    const isCurrentMonth = i === monthlyWNS.value.length - 1
    const divisor =
      isCurrentMonth && m.incomeTotal.value === 0
        ? avgIncome.value
        : isCurrentMonth && avgIncome.value > 0
          ? avgIncome.value
          : m.incomeTotal.value

    if (divisor === 0) {
      result.needsPct.push(0)
      result.wantsPct.push(0)
      result.savedPct.push(0)
    } else if (isCurrentMonth) {
      result.needsPct.push((-m.needsTotal.value / divisor) * 100)
      result.wantsPct.push((-m.wantsTotal.value / divisor) * 100)
      result.savedPct.push(Math.max(0, m.savedTotal.value / divisor) * 100)
    } else {
      result.needsPct.push(m.needsPercentage.value)
      result.wantsPct.push(m.wantsPercentage.value)
      result.savedPct.push(m.savedPercentage.value)
    }

    result.income.push({ amount: divisor, averaged: isCurrentMonth && avgIncome.value > 0 })
    result.needsAmt.push(-m.needsTotal.value)
    result.wantsAmt.push(-m.wantsTotal.value)
    result.savedAmt.push(m.savedTotal.value)
  })

  return result
})

const chartData = computed<any>(() => ({
  labels: monthlyData.value.labels,
  datasets: [
    {
      label: 'Needs',
      data: monthlyData.value.needsPct,
      backgroundColor: warningColor.value,
      hoverBackgroundColor: warningColor.value,
      stack: 'wns',
      type: 'bar' as const,
      borderRadius: 2
    },
    {
      label: 'Wants',
      data: monthlyData.value.wantsPct,
      backgroundColor: negativeColor.value,
      hoverBackgroundColor: negativeColor.value,
      stack: 'wns',
      type: 'bar' as const,
      borderRadius: 2
    },
    {
      label: 'Saved',
      data: monthlyData.value.savedPct,
      backgroundColor: positiveColor.value,
      hoverBackgroundColor: positiveColor.value,
      stack: 'wns',
      type: 'bar' as const,
      borderRadius: 2
    }
  ]
}))

const chartOptions = computed(() => ({
  responsive: true,
  maintainAspectRatio: false,
  animation: false as const,
  // No touch events, so swiping or scrolling across the chart does not open the tooltip.
  events: ['mousemove' as const, 'mouseout' as const, 'click' as const],
  interaction: { mode: 'index' as const, intersect: false },
  // The template renders its own themed tooltip.
  plugins: { legend: { display: false }, tooltip: { enabled: false } },
  scales: {
    x: {
      stacked: true,
      grid: { display: false },
      ticks: { color: mutedColor.value, font: { size: 10 } }
    },
    y: {
      stacked: true,
      grid: { color: gridColor.value },
      ticks: {
        color: mutedColor.value,
        font: { size: 10 },
        // Each bar is a share of that month's income.
        callback: (value: string | number) => `${value}%`
      }
    }
  }
}))

const bar = useTemplateRef<{ chart: ChartJS | null }>('bar')
const plot = useTemplateRef<HTMLDivElement>('plot')
const active = ref<{ index: number; position: number }>()

function hideTooltip() {
  active.value = undefined
}
onClickOutside(plot, hideTooltip)
watch([() => props.months, () => nowRef.value.toMillis()], hideTooltip)
watch(
  () => active.value?.index,
  () => bar.value?.chart?.draw()
)

// Tracks the month the tooltip describes and shades its column. Chart.js delays events by a frame,
// so hiding goes through it too: a DOM listener could run before a pending move and be undone.
const activeColumn: Plugin<'bar'> = {
  id: 'activeColumn',
  afterEvent(chart, { event, inChartArea }) {
    if (event.type === 'mouseout') return hideTooltip()
    const [element] = chart.getActiveElements()
    if (!inChartArea || !element) return
    const x = chart.scales.x.getPixelForValue(element.index)
    active.value = { index: element.index, position: (x / chart.width) * 100 }
  },
  beforeDatasetsDraw({ ctx, chartArea, scales }) {
    if (!active.value) return
    const width = chartArea.width / monthlyData.value.labels.length
    const x = scales.x.getPixelForValue(active.value.index)
    ctx.save()
    ctx.fillStyle = gridColor.value
    ctx.fillRect(x - width / 2, chartArea.top, width, chartArea.height)
    ctx.restore()
  }
}

const tooltip = computed(() => {
  if (!active.value) return
  const { index, position } = active.value
  const month = monthlyWNS.value[index]
  if (!month) return
  const data = monthlyData.value
  const income = data.income[index]
  const row = (name: string, color: string, amount: number, percentage: number) => ({
    name,
    color,
    amount: formatBalance(amount, true, 0),
    percentage: income.amount ? `${Math.round(percentage)}%` : '—'
  })
  return {
    position,
    title: month.title,
    rows: [
      row('Needs', warningColor.value, data.needsAmt[index], data.needsPct[index]),
      row('Wants', negativeColor.value, data.wantsAmt[index], data.wantsPct[index]),
      row('Saved', positiveColor.value, data.savedAmt[index], data.savedPct[index])
    ],
    income: {
      name: income.averaged ? 'Avg. income' : 'Income',
      amount: formatBalance(income.amount, true, 0)
    }
  }
})
</script>

<template>
  <div ref="wrapper" class="w-full space-y-1">
    <p class="text-chart-foreground text-xs font-medium tracking-wide">
      <span class="text-warning-typography">Needs</span>
      <span class="text-chart-muted"> | </span>
      <span class="text-negative-typography">Wants</span>
      <span class="text-chart-muted"> | </span>
      <span class="text-positive-typography">Saved</span>
    </p>
    <div ref="plot" class="relative h-[200px]">
      <Bar ref="bar" :data="chartData" :options="chartOptions" :plugins="[activeColumn]" />
      <ChartTooltip v-if="tooltip" :position="tooltip.position">
        <div class="mb-1 font-semibold">{{ tooltip.title }}</div>
        <div class="grid grid-cols-[auto_auto_auto] items-center gap-x-4">
          <template v-for="row in tooltip.rows" :key="row.name">
            <span class="flex items-center gap-2">
              <span class="size-2 rounded-full" :style="{ backgroundColor: row.color }" />
              {{ row.name }}
            </span>
            <span class="text-right tabular-nums">{{ row.amount }}</span>
            <span class="text-muted-foreground text-right tabular-nums">{{ row.percentage }}</span>
          </template>
        </div>
        <div class="border-muted-foreground/50 mt-1 flex justify-between gap-4 border-t pt-1">
          <span>{{ tooltip.income.name }}</span>
          <span class="tabular-nums">{{ tooltip.income.amount }}</span>
        </div>
      </ChartTooltip>
    </div>
  </div>
</template>
