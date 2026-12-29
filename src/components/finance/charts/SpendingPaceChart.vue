<script setup lang="ts">
import { onClickOutside } from '@vueuse/core'
import type { DateTime } from 'luxon'
import { computed, ref, useTemplateRef, watch } from 'vue'

import ChartTooltip from '@/components/finance/charts/ChartTooltip.vue'
import { formatBalance, getTransactionAmount } from '@/lib/balance'
import { getAxisTicks } from '@/lib/financeSummary'
import type { ITransaction } from '@/lib/models'
import { isRecurringOccurrence } from '@/lib/recurrences'

const props = defineProps<{
  spent: number[]
  expected: number[]
  /** The transactions of each day. As in the amounts, index 0 is before the 1st. */
  byDay: ITransaction[][]
  budget: number
  month: DateTime
  /** The last day that is not in the future. */
  day: number
  color: string
}>()

const money = (amount: number) => formatBalance(amount, true, 0)
const cost = (transaction: ITransaction) => -(getTransactionAmount(transaction.amount) ?? 0)

const days = computed(() => props.spent.length - 1)
// Headroom keeps the budget line and its label inside the plot.
const maximum = computed(() => Math.max(props.budget, ...props.spent, 1) * 1.15)

const x = (day: number) => (day / days.value) * 100
const y = (amount: number) => 100 - (Math.max(0, amount) / maximum.value) * 100
const line = (amounts: number[], from = 0, to = days.value) =>
  amounts
    .slice(from, to + 1)
    .map((amount, index) => `${index ? 'L' : 'M'}${x(from + index)},${y(amount)}`)
    .join(' ')

const actual = computed(() => line(props.spent, 0, props.day))
const area = computed(() => `${actual.value} L${x(props.day)},100 L0,100 Z`)

const amountTicks = computed(() => getAxisTicks(maximum.value))
// Whether the month is underway, which makes the last day so far worth pointing out.
const underway = computed(() => props.day > 0 && props.day < days.value)
const dayTicks = computed(() => {
  const weekly = [1, 8, 15, 22, 29].filter((day) => day <= days.value)
  if (!underway.value) return weekly
  // Leaves out the ones that today's label would run into.
  return [...weekly.filter((day) => Math.abs(day - props.day) > 2), props.day]
})

const bills = computed(() =>
  props.byDay.flatMap((transactions, day) => {
    const due = transactions.filter((item) => isRecurringOccurrence(item) && cost(item) > 0)
    return due.length && day <= props.day ? [{ day, due }] : []
  })
)
// Only the largest bill is named, if it is big enough to explain a jump and has room below it.
const namedBill = computed(() => {
  const [largest] = bills.value
    .flatMap(({ day, due }) => due.map((item) => ({ day, name: item.name, amount: cost(item) })))
    .sort((a, b) => b.amount - a.amount)
  if (!largest || largest.amount < props.budget * 0.1) return
  return props.spent[largest.day] > maximum.value * 0.2 ? largest : undefined
})

const wrapper = useTemplateRef<HTMLDivElement>('wrapper')
const activeDay = ref<number>()
const hideTooltip = () => (activeDay.value = undefined)
onClickOutside(wrapper, hideTooltip)
watch(() => props.byDay, hideTooltip)

function showTooltip(event: MouseEvent) {
  const { left, width } = (event.currentTarget as HTMLElement).getBoundingClientRect()
  const day = Math.round(((event.clientX - left) / width) * days.value)
  activeDay.value = Math.min(Math.max(day, 1), days.value)
}

const MAX_LISTED = 4
const tooltip = computed(() => {
  const day = activeDay.value
  if (!day || day > days.value) return
  const transactions = [...props.byDay[day]].sort((a, b) => Math.abs(cost(b)) - Math.abs(cost(a)))
  return {
    day,
    title: props.month.set({ day }).toFormat('ccc, LLL d'),
    totalLabel: day > props.day ? 'With scheduled' : 'Spent so far',
    transactions: transactions.slice(0, MAX_LISTED),
    more: Math.max(0, transactions.length - MAX_LISTED)
  }
})
</script>

<template>
  <figure class="text-muted-foreground font-sans text-xs">
    <div class="flex gap-2">
      <!-- The invisible label is the widest one, and makes room for the others. -->
      <div class="relative shrink-0 tabular-nums" aria-hidden="true">
        <span class="invisible">{{ money(amountTicks[amountTicks.length - 1]) }}</span>
        <span
          v-for="tick in amountTicks"
          :key="tick"
          class="absolute right-0 -translate-y-1/2"
          :style="{ top: `${y(tick)}%` }"
        >
          {{ money(tick) }}
        </span>
      </div>
      <div ref="wrapper" class="relative h-44 min-w-0 grow sm:h-52">
        <div
          class="absolute inset-0"
          role="img"
          :aria-label="`${money(spent[day])} spent by day ${day} of ${days}; ${money(expected[day])} planned; budget ${money(budget)}`"
          @pointermove="$event.pointerType === 'mouse' && showTooltip($event)"
          @pointerleave="$event.pointerType === 'mouse' && hideTooltip()"
          @click="showTooltip"
        >
          <svg
            class="absolute inset-0 size-full overflow-visible"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            fill="none"
          >
            <line
              v-for="tick in amountTicks"
              :key="tick"
              x1="0"
              x2="100"
              :y1="y(tick)"
              :y2="y(tick)"
              class="stroke-chart-grid"
              vector-effect="non-scaling-stroke"
            />
            <path :d="area" :class="color" fill="currentColor" opacity="0.15" />
            <line
              x1="0"
              x2="100"
              :y1="y(budget)"
              :y2="y(budget)"
              class="stroke-foreground/60"
              vector-effect="non-scaling-stroke"
            />
            <path
              :d="line(expected)"
              class="stroke-muted-foreground"
              stroke-dasharray="4 4"
              stroke-width="1.5"
              vector-effect="non-scaling-stroke"
            />
            <path
              :d="line(spent, day)"
              :class="color"
              stroke="currentColor"
              stroke-dasharray="2 4"
              stroke-width="2"
              vector-effect="non-scaling-stroke"
            />
            <path
              :d="actual"
              :class="color"
              stroke="currentColor"
              stroke-linejoin="round"
              stroke-width="3"
              vector-effect="non-scaling-stroke"
            />
          </svg>
          <span
            class="absolute left-0 -translate-y-full pb-0.5 font-medium"
            :style="{ top: `${y(budget)}%` }"
          >
            Budget {{ money(budget) }}
          </span>
          <span
            v-for="bill in bills"
            :key="bill.day"
            class="bg-card absolute size-2 -translate-1/2 rounded-full border-2 border-current"
            :class="color"
            :style="{ left: `${x(bill.day)}%`, top: `${y(spent[bill.day])}%` }"
          />
          <!-- Late in the month there is only room on the left, where the line is lower. -->
          <span
            v-if="namedBill"
            class="text-foreground absolute max-w-36 truncate"
            :class="
              namedBill.day > days / 2 ? '-translate-x-full -translate-y-full pr-3' : 'pt-2 pl-3'
            "
            :style="{ left: `${x(namedBill.day)}%`, top: `${y(spent[namedBill.day])}%` }"
          >
            {{ namedBill.name }} {{ money(namedBill.amount) }}
          </span>
          <span
            v-if="day"
            class="ring-card absolute size-3 -translate-1/2 rounded-full bg-current ring-4"
            :class="color"
            :style="{ left: `${x(day)}%`, top: `${y(spent[day])}%` }"
          />
          <template v-if="tooltip">
            <span
              class="bg-foreground/50 absolute inset-y-0 w-px -translate-x-1/2"
              :style="{ left: `${x(tooltip.day)}%` }"
            />
            <span
              class="bg-foreground absolute size-2 -translate-1/2 rounded-full"
              :style="{ left: `${x(tooltip.day)}%`, top: `${y(spent[tooltip.day])}%` }"
            />
          </template>
        </div>
        <ChartTooltip v-if="tooltip" :position="x(tooltip.day)">
          <div class="font-semibold">{{ tooltip.title }}</div>
          <dl class="grid grid-cols-[auto_auto] gap-x-4 tabular-nums">
            <dt>{{ tooltip.totalLabel }}</dt>
            <dd class="text-right">{{ money(spent[tooltip.day]) }}</dd>
            <dt>Planned</dt>
            <dd class="text-right">{{ money(expected[tooltip.day]) }}</dd>
          </dl>
          <ul
            v-if="tooltip.transactions.length"
            class="border-muted-foreground/50 mt-1 border-t pt-1"
          >
            <li
              v-for="item in tooltip.transactions"
              :key="item.id"
              class="flex justify-between gap-4"
            >
              <span class="max-w-40 truncate">{{ item.name }}</span>
              <span class="tabular-nums">{{ formatBalance(cost(item), false, 0) }}</span>
            </li>
            <li v-if="tooltip.more">and {{ tooltip.more }} more</li>
          </ul>
        </ChartTooltip>
        <!-- Placed below the plot, so that its days line up with it. -->
        <div class="absolute inset-x-0 top-full mt-2 tabular-nums" aria-hidden="true">
          <span
            v-for="tick in dayTicks"
            :key="tick"
            class="absolute -translate-x-1/2"
            :class="underway && tick === day && 'text-foreground font-bold'"
            :style="{ left: `${x(tick)}%` }"
          >
            {{ tick }}
          </span>
        </div>
      </div>
    </div>
    <figcaption class="mt-8 flex flex-wrap gap-x-4 gap-y-1">
      <span class="flex items-center gap-1.5">
        <span class="h-0.5 w-4 bg-current" :class="color" />Spent
      </span>
      <span v-if="day < days" class="flex items-center gap-1.5">
        <span class="w-4 border-t-2 border-dotted border-current" :class="color" />Scheduled
      </span>
      <span class="flex items-center gap-1.5">
        <span class="border-muted-foreground w-4 border-t-2 border-dashed" />Planned pace
      </span>
      <span v-if="bills.length" class="flex items-center gap-1.5">
        <span class="size-2 rounded-full border-2 border-current" :class="color" />Bills
      </span>
    </figcaption>
  </figure>
</template>
