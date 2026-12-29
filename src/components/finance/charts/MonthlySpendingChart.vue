<script setup lang="ts">
import { onClickOutside } from '@vueuse/core'
import { BarElement, CategoryScale, Chart as ChartJS, LinearScale } from 'chart.js'
import type { Plugin } from 'chart.js'
import type { DateTime } from 'luxon'
import { computed, ref, useTemplateRef, watch } from 'vue'
import { Bar } from 'vue-chartjs'

import ChartTooltip from '@/components/finance/charts/ChartTooltip.vue'
import { useThemeColors } from '@/composables/themeColors'
import { formatBalance } from '@/lib/balance'

ChartJS.register(CategoryScale, LinearScale, BarElement)

/** Bars take the text color of this component, and the amount in the tooltip `amountClass`. */
const props = defineProps<{
  months: { start: DateTime; total: number }[]
  amountClass?: string
  /** Whether clicking a month, or its name, emits `select`. */
  selectable?: boolean
}>()
const emit = defineEmits<{ select: [month: DateTime] }>()

const wrapper = useTemplateRef<HTMLDivElement>('wrapper')
const { resolvedColor, mutedColor, gridColor } = useThemeColors(wrapper)

const money = (amount: number) => formatBalance(amount, true, 0)
const average = computed(
  () => props.months.reduce((sum, { total }) => sum + total, 0) / (props.months.length || 1)
)

const active = ref<{ index: number; position: number }>()
const hideTooltip = () => (active.value = undefined)
onClickOutside(wrapper, hideTooltip)
watch(() => props.months, hideTooltip)

const tooltip = computed(() => {
  const month = props.months[active.value?.index ?? -1]
  if (!month) return
  return {
    position: active.value!.position,
    title: month.start.toFormat('LLLL yyyy'),
    total: money(month.total),
    amountClass: month.total ? props.amountClass : undefined
  }
})

const activeColumn: Plugin<'bar'> = {
  id: 'activeColumn',
  afterEvent(chart, { event, inChartArea }) {
    if (event.type === 'mouseout') return hideTooltip()
    if (props.selectable) {
      const { left, right, top } = chart.chartArea
      const x = event.x ?? -1
      const inMonth = x >= left && x <= right && (event.y ?? -1) >= top
      chart.canvas.style.cursor = inMonth ? 'pointer' : ''
      const month = inMonth && props.months[chart.scales.x.getValueForPixel(x) ?? -1]
      if (month && event.type === 'click') return emit('select', month.start)
    }
    const [element] = chart.getActiveElements()
    if (!inChartArea || !element) return
    const x = chart.scales.x.getPixelForValue(element.index)
    active.value = { index: element.index, position: (x / chart.width) * 100 }
  }
}

const averageLine: Plugin<'bar'> = {
  id: 'averageLine',
  afterDatasetsDraw({ ctx, chartArea, scales }) {
    if (!average.value) return
    const y = scales.y.getPixelForValue(average.value)
    ctx.save()
    ctx.strokeStyle = mutedColor.value
    ctx.setLineDash([4, 3])
    ctx.beginPath()
    ctx.moveTo(chartArea.left, y)
    ctx.lineTo(chartArea.right, y)
    ctx.stroke()
    ctx.restore()
  }
}

const chartData = computed(() => ({
  labels: props.months.map(({ start }) => start.toFormat('LLL')),
  datasets: [
    {
      data: props.months.map(({ total }) => total),
      backgroundColor: resolvedColor.value,
      hoverBackgroundColor: resolvedColor.value,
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
      grid: { display: false },
      ticks: { color: mutedColor.value, font: { size: 10 }, maxRotation: 0, autoSkipPadding: 12 }
    },
    y: {
      beginAtZero: true,
      grid: { color: gridColor.value },
      ticks: {
        color: mutedColor.value,
        font: { size: 10 },
        maxTicksLimit: 5,
        callback: (value: string | number) => money(Number(value))
      }
    }
  }
}))
</script>

<template>
  <div ref="wrapper" class="relative h-[200px] w-full" @click.stop>
    <Bar :data="chartData" :options="chartOptions" :plugins="[activeColumn, averageLine]" />
    <ChartTooltip v-if="tooltip" :position="tooltip.position">
      <div class="font-semibold">{{ tooltip.title }}</div>
      <div class="tabular-nums" :class="tooltip.amountClass">{{ tooltip.total }}</div>
    </ChartTooltip>
  </div>
</template>
