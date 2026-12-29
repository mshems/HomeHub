<script setup lang="ts">
import { computed } from 'vue'

import { formatBalance } from '@/lib/balance'

const props = defineProps<{
  /** Describes the budget line; its amount by default. */
  label?: string
  spent: number[]
  expected: number[]
  budget: number
  day: number
  color: string
}>()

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

const money = (amount: number) => formatBalance(amount, true, 0)
</script>

<template>
  <figure>
    <div
      class="relative h-36 sm:h-44"
      role="img"
      :aria-label="`${money(spent[day])} spent by day ${day}; ${money(expected[day])} expected`"
    >
      <svg
        class="absolute inset-0 size-full overflow-visible"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        fill="none"
        vector-effect="non-scaling-stroke"
      >
        <path :d="area" :class="color" fill="currentColor" opacity="0.15" />
        <line
          x1="0"
          x2="100"
          :y1="y(budget)"
          :y2="y(budget)"
          class="stroke-foreground/25"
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
        class="text-muted-foreground absolute left-0 -translate-y-full pb-0.5 font-sans text-xs"
        :style="{ top: `${y(budget)}%` }"
      >
        {{ label ?? `Budget ${money(budget)}` }}
      </span>
      <span
        class="ring-card absolute size-3 -translate-1/2 rounded-full bg-current font-sans ring-4"
        :class="color"
        :style="{ left: `${x(day)}%`, top: `${y(spent[day])}%` }"
      />
    </div>
    <figcaption
      class="text-muted-foreground mt-2 flex flex-wrap justify-between gap-x-3 font-sans text-xs"
    >
      <span class="flex items-center gap-3">
        <span class="flex items-center gap-1.5">
          <span class="h-0.5 w-4 bg-current" :class="color" />Spent
        </span>
        <span class="flex items-center gap-1.5">
          <span class="border-muted-foreground w-4 border-t-2 border-dashed" />Expected pace
        </span>
      </span>
      <span>Day {{ day }} of {{ days }}</span>
    </figcaption>
  </figure>
</template>
