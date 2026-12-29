<script setup lang="ts">
import { Chart as ChartJS, type BarElement } from 'chart.js'
import ChartDataLabels, { type Context } from 'chartjs-plugin-datalabels'
import { computed, toRef, useTemplateRef } from 'vue'

import SegmentBar from '@/components/charts/SegmentBar.vue'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useThemeColors } from '@/composables/themeColors'
import { useWNS } from '@/composables/wns'
import { formatBalance } from '@/lib/balance'
import type { ICategory, ITransaction } from '@/lib/models'

const props = defineProps<{
  /** The transactions of one month. */
  transactions: ITransaction[]
  categories: ICategory[]
  /** What needs, wants and savings are shares of. */
  income: number
  /** Whether `income` is an average of earlier months rather than this month's own. */
  averaged?: boolean
  loading?: boolean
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
const { positiveColor, highlightColor, accentColor } = useThemeColors(wrapper)

// In bar order, starting from the left.
const segments = computed(() => [
  {
    name: 'Needs',
    amount: needs.value,
    color: highlightColor.value,
    text: 'text-highlight-typography',
    labelColor: 'hsl(265 70% 20%)'
  },
  {
    name: 'Wants',
    amount: wants.value,
    color: accentColor.value,
    text: 'text-accent-typography',
    labelColor: 'hsl(199 80% 20%)'
  },
  {
    name: 'Saved',
    amount: saved.value,
    color: positiveColor.value,
    text: 'text-positive-typography',
    labelColor: 'hsl(120 100% 15%)'
  }
])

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

const datalabels = computed(() => ({
  display: props.income ? fitsSegment : false,
  formatter: share,
  // A dark shade of each segment's hue, as the fills are light in both themes.
  color: ({ datasetIndex }: Context) => segments.value[datasetIndex].labelColor,
  font: { size: 12, weight: 600 }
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
      <div ref="wrapper">
        <Skeleton v-if="loading" class="h-8 rounded" />
        <SegmentBar
          v-else
          v-slot="{ index }"
          :segments="segments"
          :maximum="axisMaximum"
          :plugins="[ChartDataLabels]"
          :datalabels="datalabels"
          :subject="transactions"
        >
          <div class="grid grid-cols-[auto_auto_auto] gap-x-4">
            <!-- `contents` lays the cells out on the grid while they share the row's emphasis. -->
            <div
              v-for="row in segments"
              :key="row.name"
              class="contents"
              :class="row.name === segments[index].name ? 'font-semibold' : 'text-muted-foreground'"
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
        </SegmentBar>
      </div>
      <ul class="mt-2 flex flex-wrap gap-x-4 text-xs font-medium tracking-wide">
        <li v-for="item in segments" :key="item.name" class="flex items-center gap-1.5">
          <span class="size-2 rounded-full" :style="{ backgroundColor: item.color }" />
          <span :class="item.text">{{ item.name }}</span>
        </li>
      </ul>
    </CardContent>
  </Card>
</template>
