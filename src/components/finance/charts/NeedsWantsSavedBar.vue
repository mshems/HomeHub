<script setup lang="ts">
import type { Plugin } from 'chart.js'
import { computed, toRef, useTemplateRef } from 'vue'

import SegmentBar from '@/components/finance/charts/SegmentBar.vue'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton, SkeletonText } from '@/components/ui/skeleton'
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
  /** Whether the month is over, so that what was not spent has been saved. */
  finished?: boolean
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
const share = (amount: number) => {
  if (!props.income) return '—'
  const percentage = (amount / props.income) * 100
  return percentage > 0 && percentage < 1 ? '<1%' : `${Math.round(percentage)}%`
}
const incomeName = computed(() => (props.averaged ? 'Average income' : 'Income'))

const wrapper = useTemplateRef<HTMLDivElement>('wrapper')
const { positiveColor, highlightColor, accentColor } = useThemeColors(wrapper)

// In bar order, starting from the left.
const segments = computed(() => [
  {
    name: 'Needs',
    amount: needs.value,
    color: highlightColor.value,
    labelColor: 'hsl(265 70% 20%)'
  },
  {
    name: 'Wants',
    amount: wants.value,
    color: accentColor.value,
    labelColor: 'hsl(199 80% 20%)'
  },
  {
    name: props.finished ? 'Saved' : 'Not spent',
    amount: saved.value,
    color: positiveColor.value,
    labelColor: 'hsl(120 100% 15%)'
  }
])

// Writes each segment's share on it, if there is room with a little to spare on each side.
const shareLabels: Plugin<'bar'> = {
  id: 'shareLabels',
  afterDatasetsDraw({ ctx, chartArea, scales }) {
    if (!props.income) return
    ctx.save()
    ctx.font = `600 12px ${getComputedStyle(ctx.canvas).fontFamily}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    let start = 0
    for (const { amount, labelColor } of segments.value) {
      const left = scales.x.getPixelForValue(start)
      const right = scales.x.getPixelForValue((start += amount))
      const label = share(amount)
      if (right - left < ctx.measureText(label).width + 8) continue
      // A dark shade of the segment's hue, as the fills are light in both themes.
      ctx.fillStyle = labelColor
      ctx.fillText(label, (left + right) / 2, (chartArea.top + chartArea.bottom) / 2)
    }
    ctx.restore()
  }
}
</script>

<template>
  <Card>
    <CardHeader class="px-4 pt-4 pb-2">
      <CardTitle
        class="font-title flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-xl leading-snug font-semibold"
      >
        <div>Spending Types</div>
        <span
          v-if="income && !loading"
          class="text-muted-foreground font-sans text-sm font-normal tracking-normal tabular-nums"
        >
          of {{ money(income) }} {{ averaged ? 'average income' : 'income' }}
        </span>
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
          :plugins="[shareLabels]"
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
      <div v-if="loading" class="mt-3 flex justify-between text-sm">
        <div v-for="item in segments" :key="item.name">
          <div><SkeletonText class="w-16" /></div>
          <div><SkeletonText class="w-20" /></div>
        </div>
      </div>
      <dl v-else class="mt-3 flex flex-wrap justify-between gap-x-4 gap-y-2 text-sm">
        <div v-for="item in segments" :key="item.name">
          <dt class="text-muted-foreground flex items-center gap-1.5">
            <span class="size-2 rounded-full" :style="{ backgroundColor: item.color }" />
            {{ item.name }}
          </dt>
          <dd class="tabular-nums">
            <span class="font-semibold">{{ money(item.amount) }}</span>
            <span class="text-muted-foreground ml-1.5">{{ share(item.amount) }}</span>
          </dd>
        </div>
      </dl>
    </CardContent>
  </Card>
</template>
