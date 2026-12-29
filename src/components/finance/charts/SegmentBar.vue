<script setup lang="ts">
import { onClickOutside } from '@vueuse/core'
import { BarElement, CategoryScale, Chart as ChartJS, LinearScale } from 'chart.js'
import type { Plugin } from 'chart.js'
import { computed, ref, useTemplateRef, watch } from 'vue'
import { Bar } from 'vue-chartjs'

import ChartTooltip from '@/components/finance/charts/ChartTooltip.vue'
import { formatBalance } from '@/lib/balance'
import { findSegment } from '@/lib/monthlySpending'

ChartJS.register(CategoryScale, LinearScale, BarElement)

/** One bar split into amounts, from the left. The slot is the tooltip of the segment hovered. */
const props = defineProps<{
  segments: {
    name: string
    amount: number
    color: string
    /** Written on the segment if there is room, in `labelColor`. */
    label?: string
    labelColor?: string
  }[]
  /** The amount at the right end of the bar. */
  maximum: number
  plugins?: Plugin<'bar'>[]
  /** What is shown; the tooltip closes when it changes. */
  subject?: unknown
}>()

const wrapper = useTemplateRef<HTMLDivElement>('wrapper')
const activeIndex = ref<number>()
const tooltip = computed(() => {
  const index = activeIndex.value ?? -1
  const segment = props.segments[index]
  if (!segment?.amount) return
  const start = props.segments.slice(0, index).reduce((sum, { amount }) => sum + amount, 0)
  // Percentage along the bar of the hovered segment's center.
  return { index, position: ((start + segment.amount / 2) / props.maximum) * 100 }
})

function showTooltip(event: MouseEvent) {
  const { left, width } = (event.currentTarget as HTMLElement).getBoundingClientRect()
  activeIndex.value = findSegment(
    props.segments.map(({ amount }) => amount),
    ((event.clientX - left) / width) * props.maximum
  )
}
function hideTooltip() {
  activeIndex.value = undefined
}
onClickOutside(wrapper, hideTooltip)
watch(() => props.subject, hideTooltip)

const description = computed(() =>
  props.segments.map(({ name, amount }) => `${name}: ${formatBalance(amount, true, 0)}`).join('; ')
)

// Leaves out labels without room for a little space on each side.
const segmentLabels: Plugin<'bar'> = {
  id: 'segmentLabels',
  afterDatasetsDraw({ ctx, chartArea, scales }) {
    ctx.save()
    ctx.font = `600 12px ${getComputedStyle(ctx.canvas).fontFamily}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    const middle = (chartArea.top + chartArea.bottom) / 2
    let start = 0
    for (const { amount, color, label, labelColor } of props.segments) {
      const left = scales.x.getPixelForValue(start)
      const right = scales.x.getPixelForValue((start += amount))
      if (!label || !labelColor) continue
      const { width } = ctx.measureText(label)
      if (right - left < width + 8) continue
      const center = (left + right) / 2
      // Covers what other plugins have drawn there.
      ctx.fillStyle = color
      ctx.fillRect(center - width / 2 - 2, middle - 8, width + 4, 16)
      ctx.fillStyle = labelColor
      ctx.fillText(label, center, middle)
    }
    ctx.restore()
  }
}

// Datasets stack in order, starting from the left.
const chartData = computed(() => ({
  labels: [''],
  datasets: props.segments.map(({ name, amount, color }) => ({
    label: name,
    data: [amount],
    backgroundColor: color,
    hoverBackgroundColor: color
  }))
}))

const chartOptions = computed(() => ({
  indexAxis: 'y' as const,
  responsive: true,
  maintainAspectRatio: false,
  animation: false as const,
  datasets: { bar: { barPercentage: 1, categoryPercentage: 1 } },
  // The canvas is too short for Chart.js tooltips, so the template renders its own.
  plugins: {
    legend: { display: false },
    tooltip: { enabled: false }
  },
  scales: {
    x: { stacked: true, display: false, max: props.maximum },
    y: { stacked: true, display: false }
  }
}))
</script>

<template>
  <div ref="wrapper" class="relative">
    <div
      class="bg-muted h-8 rounded"
      role="img"
      :aria-label="description"
      @pointermove="$event.pointerType === 'mouse' && showTooltip($event)"
      @pointerleave="$event.pointerType === 'mouse' && hideTooltip()"
      @click="showTooltip"
    >
      <Bar
        :data="chartData"
        :options="chartOptions"
        :plugins="[...(plugins ?? []), segmentLabels]"
        class="rounded"
      />
    </div>
    <ChartTooltip v-if="tooltip" :position="tooltip.position">
      <slot :index="tooltip.index" />
    </ChartTooltip>
  </div>
</template>
