<script setup lang="ts">
import { onClickOutside } from '@vueuse/core'
import { BarElement, CategoryScale, Chart as ChartJS, LinearScale } from 'chart.js'
import ChartDataLabels, { type Context } from 'chartjs-plugin-datalabels'
import { computed, ref, toRef, useTemplateRef, watch } from 'vue'
import { Bar } from 'vue-chartjs'

import ChartTooltip from '@/components/charts/ChartTooltip.vue'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useThemeColors } from '@/composables/themeColors'
import { useWNS } from '@/composables/wns'
import { formatBalance } from '@/lib/balance'
import type { ICategory, ITransaction } from '@/lib/models'
import { findSegment } from '@/lib/monthlySpending'

ChartJS.register(CategoryScale, LinearScale, BarElement)

const props = defineProps<{
  /** The transactions of one month. */
  transactions: ITransaction[]
  categories: ICategory[]
  /** What needs, wants and savings are shares of. */
  income: number
  /** Whether `income` is an average of earlier months rather than this month's own. */
  averaged?: boolean
}>()

const { needsTotal, wantsTotal } = useWNS(toRef(props, 'transactions'), toRef(props, 'categories'))

// Net refunds count as nothing spent.
const needs = computed(() => Math.max(0, -needsTotal.value))
const wants = computed(() => Math.max(0, -wantsTotal.value))
const saved = computed(() => Math.max(0, props.income - needs.value - wants.value))
// Overspending extends the bar past the income instead of being clipped.
const axisMaximum = computed(() => Math.max(props.income, needs.value + wants.value))

const money = (amount: number) => formatBalance(amount, true, 0)
const share = (amount: number) =>
  props.income ? `${Math.round((amount / props.income) * 100)}%` : '—'
const incomeName = computed(() => (props.averaged ? 'Avg. income' : 'Income'))

const wrapper = useTemplateRef<HTMLDivElement>('wrapper')
const { positiveColor, negativeColor, warningColor } = useThemeColors(wrapper)

// In bar order, starting from the left.
const segments = computed(() => {
  let end = 0
  return [
    {
      name: 'Needs',
      amount: needs.value,
      color: warningColor.value,
      text: 'text-warning-typography',
      labelColor: 'hsl(47 80% 22%)'
    },
    {
      name: 'Wants',
      amount: wants.value,
      color: negativeColor.value,
      text: 'text-negative-typography',
      labelColor: 'hsl(0 65% 30%)'
    },
    {
      name: 'Saved',
      amount: saved.value,
      color: positiveColor.value,
      text: 'text-positive-typography',
      labelColor: 'hsl(120 100% 15%)'
    }
  ].map((segment) => {
    const start = end
    end += segment.amount
    return { ...segment, start }
  })
})

const activeIndex = ref<number>()
const tooltip = computed(() => {
  const segment = segments.value[activeIndex.value ?? -1]
  if (!segment?.amount) return
  return {
    // Percentage along the bar of the hovered segment's center.
    position: ((segment.start + segment.amount / 2) / axisMaximum.value) * 100,
    active: segment.name
  }
})

function showTooltip(event: MouseEvent) {
  const { left, width } = (event.currentTarget as HTMLElement).getBoundingClientRect()
  activeIndex.value = findSegment(
    segments.value.map((segment) => segment.amount),
    ((event.clientX - left) / width) * axisMaximum.value
  )
}
function hideTooltip() {
  activeIndex.value = undefined
}
onClickOutside(wrapper, hideTooltip)
watch(() => props.transactions, hideTooltip)

const chartData = computed(() => ({
  labels: ['Income'],
  datasets: segments.value.map(({ name, amount, color }) => ({
    label: name,
    data: [amount],
    backgroundColor: color,
    hoverBackgroundColor: color
  }))
}))

// A label is shown only if its segment has room for it, with a little to spare on each side.
function fitsSegment({ chart, datasetIndex, dataIndex }: Context) {
  const bar = chart.getDatasetMeta(datasetIndex).data[dataIndex] as BarElement
  const { x, base } = bar.getProps(['x', 'base'], true)
  const { ctx } = chart
  ctx.save()
  ctx.font = `600 12px ${ChartJS.defaults.font.family}`
  const { width } = ctx.measureText(share(segments.value[datasetIndex].amount))
  ctx.restore()
  return Math.abs(Number(x) - Number(base)) >= width + 8
}

const chartOptions = computed(() => ({
  indexAxis: 'y' as const,
  responsive: true,
  maintainAspectRatio: false,
  animation: false as const,
  datasets: { bar: { barPercentage: 1, categoryPercentage: 1 } },
  // The canvas is too short for Chart.js tooltips, so the template renders its own.
  plugins: {
    legend: { display: false },
    tooltip: { enabled: false },
    datalabels: {
      display: props.income ? fitsSegment : false,
      formatter: share,
      // A dark shade of each segment's hue, as the fills are light in both themes.
      color: ({ datasetIndex }: Context) => segments.value[datasetIndex].labelColor,
      font: { size: 12, weight: 600 }
    }
  },
  scales: {
    x: { stacked: true, display: false, max: axisMaximum.value },
    y: { stacked: true, display: false }
  }
}))
</script>

<template>
  <Card>
    <CardHeader class="px-4 pt-4 pb-2">
      <CardTitle
        class="font-title flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-xl leading-snug font-semibold"
      >
        <div>Spending Types</div>
      </CardTitle>
    </CardHeader>
    <CardContent class="px-4 pt-0">
      <div ref="wrapper" class="relative">
        <div
          class="bg-muted h-8 rounded"
          role="img"
          :aria-label="segments.map(({ name, amount }) => `${name}: ${money(amount)}`).join('; ')"
          @pointermove="$event.pointerType === 'mouse' && showTooltip($event)"
          @pointerleave="$event.pointerType === 'mouse' && hideTooltip()"
          @click="showTooltip"
        >
          <Bar
            :data="chartData"
            :options="chartOptions"
            :plugins="[ChartDataLabels]"
            class="rounded"
          />
        </div>
        <ChartTooltip v-if="tooltip" :position="tooltip.position">
          <div class="grid grid-cols-[auto_auto_auto] gap-x-4">
            <!-- `contents` lays the cells out on the grid while they share the row's emphasis. -->
            <div
              v-for="row in segments"
              :key="row.name"
              class="contents"
              :class="row.name === tooltip.active ? 'font-semibold' : 'text-muted-foreground'"
            >
              <span class="flex items-center gap-2">
                <span class="size-2 rounded-full" :style="{ backgroundColor: row.color }" />
                {{ row.name }}
              </span>
              <span class="text-right tabular-nums">{{ money(row.amount) }}</span>
              <span class="text-right tabular-nums">{{ share(row.amount) }}</span>
            </div>
          </div>
          <div class="border-muted-foreground/50 mt-1 flex justify-between gap-4 border-t pt-1">
            <span>{{ incomeName }}</span>
            <span class="tabular-nums">{{ money(income) }}</span>
          </div>
        </ChartTooltip>
      </div>
      <!-- The bar has no axis, so the shares are spelled out under it. -->
      <!-- <dl class="mt-2 flex flex-wrap justify-between gap-x-4 text-sm">
        <div v-for="item in segments" :key="item.name" class="flex gap-1">
          <dt :class="item.text">{{ item.name }}</dt>
          <dd class="tabular-nums">{{ share(item.amount) }}</dd>
        </div>
      </dl> -->
    </CardContent>
  </Card>
</template>
