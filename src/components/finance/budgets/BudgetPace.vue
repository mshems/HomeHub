<script setup lang="ts">
import { DateTime } from 'luxon'
import { computed } from 'vue'

import SpendingPaceChart from '@/components/finance/charts/SpendingPaceChart.vue'
import LoadingRegion from '@/components/layout/LoadingRegion.vue'
import { Skeleton, SkeletonText } from '@/components/ui/skeleton'
import { formatBalance } from '@/lib/balance'
import { getSpendingPace } from '@/lib/financeSummary'
import type { ITransaction } from '@/lib/models'
import { balanceTextVariants, balanceVariants } from '@/lib/variants'

const props = withDefaults(
  defineProps<{
    /** Those of other months are ignored, except that the figures compare with the month before. */
    transactions: ITransaction[]
    budget: number
    /** Any time in the month to describe; defaults to the current one. */
    month?: DateTime
    today?: DateTime
    /** Adds the chart, the figures below it and what is left per day. */
    chart?: boolean
    loading?: boolean
  }>(),
  { month: undefined, today: () => DateTime.now(), chart: true }
)

const month = computed(() => props.month ?? props.today)
const current = computed(() => month.value.hasSame(props.today, 'month'))
// How far into the month we are: all of a past one, none of a future one.
const day = computed(() => {
  if (current.value) return props.today.day
  return month.value < props.today ? month.value.daysInMonth! : 0
})
const pace = computed(() => getSpendingPace(props.transactions, props.budget, month.value))
// Includes what is scheduled for later in the month.
const total = computed(() => Math.max(0, pace.value.spent[pace.value.spent.length - 1]))
const remaining = computed(() => props.budget - total.value)
const ahead = computed(() => pace.value.spent[day.value] - pace.value.expected[day.value])

const variant = computed(() => {
  if (remaining.value < 0) return 'debit'
  return current.value && ahead.value > 0 ? 'warning' : 'credit'
})

// What can be spent each day, today included, until the month ends.
const allowance = computed(() => {
  if (!props.chart || !current.value || remaining.value <= 0) return undefined
  const end = props.today.endOf('month')
  const days = end.day - props.today.day + 1
  const amount = money(remaining.value / days)
  if (days === 1) return `${amount} for today, the last day of the month`
  return `About ${amount} a day through ${end.toFormat(days < 7 ? 'cccc' : 'LLL d')}`
})

const figures = computed(() => {
  if (!props.chart) return []
  const { spent, byDay } = pace.value
  const list = [
    {
      label: current.value ? 'Spent so far' : 'Spent',
      amount: Math.max(0, spent[day.value]),
      note: `of ${money(props.budget)} budget`
    }
  ]

  if (day.value < spent.length - 1) {
    const upcoming = byDay.flatMap((items, index) =>
      index > day.value ? items.map(({ name }) => ({ name, index })) : []
    )
    const [next] = upcoming
    const date = next && month.value.set({ day: next.index }).toFormat('LLL d')
    let note = 'Nothing else due'
    if (upcoming.length === 1) note = `${next.name}, ${date}`
    else if (next) note = `${upcoming.length} transactions, next ${date}`
    list.push({
      label: 'Still scheduled',
      amount: Math.max(0, spent[spent.length - 1] - spent[day.value]),
      note
    })
  }

  // Compared as of the same day, or the whole of both months once this one is over.
  const before = month.value.startOf('month').minus({ months: 1 })
  const previous = getSpendingPace(props.transactions, props.budget, before)
  if (day.value && previous.byDay.some((items) => items.length)) {
    const last = previous.spent.length - 1
    const until = current.value ? Math.min(day.value, last) : last
    const difference = Math.round(spent[day.value] - previous.spent[until])
    const than = current.value ? 'this month' : `in ${month.value.toFormat('LLLL')}`
    list.push({
      label: current.value
        ? `Spent by ${before.set({ day: until }).toFormat('LLL d')}`
        : `Spent in ${before.toFormat('LLLL')}`,
      amount: Math.max(0, previous.spent[until]),
      note: difference
        ? `${money(difference)} ${difference > 0 ? 'more' : 'less'} ${than}`
        : `About the same ${than}`
    })
  }
  return list
})

const money = (amount: number) => formatBalance(amount, true, 0)
</script>

<template>
  <LoadingRegion v-if="loading" label="Loading spending...">
    <div class="flex flex-wrap items-end justify-between gap-3">
      <div class="font-title text-4xl sm:text-5xl">
        <SkeletonText class="w-56" />
        <span v-if="chart && current" class="mt-2 block font-sans text-sm">
          <SkeletonText class="w-44" />
        </span>
      </div>
      <Skeleton v-if="current" class="h-7 w-32 rounded-sm" />
    </div>
    <template v-if="chart">
      <Skeleton class="mt-5 h-44 sm:h-52" />
      <div class="mt-8 text-xs"><SkeletonText class="w-40" /></div>
      <div class="mt-4 grid grid-cols-2 gap-x-6 gap-y-4 border-t pt-4 sm:grid-cols-3">
        <div v-for="figure in 3" :key="figure" class="text-sm">
          <div><SkeletonText class="w-20" /></div>
          <div class="font-title text-lg"><SkeletonText class="w-16" /></div>
          <div><SkeletonText class="w-24" /></div>
        </div>
      </div>
    </template>
  </LoadingRegion>
  <div v-else>
    <div class="font-title flex flex-wrap items-end justify-between gap-3">
      <p class="text-4xl font-semibold tabular-nums sm:text-5xl">
        {{ money(remaining) }}
        <span class="text-muted-foreground text-base font-medium sm:text-lg">
          {{ remaining < 0 ? 'over budget' : current ? 'left to spend' : 'under budget' }}
        </span>
        <span
          v-if="allowance"
          class="text-muted-foreground mt-2 block font-sans text-sm font-normal"
        >
          {{ allowance }}
        </span>
      </p>
      <p
        v-if="current"
        class="rounded-sm px-3 py-1 text-sm font-medium"
        :class="balanceVariants({ variant })"
      >
        {{ money(ahead) }} {{ ahead > 0 ? 'ahead of' : 'under' }} pace
      </p>
    </div>

    <SpendingPaceChart
      v-if="chart"
      class="mt-5"
      :spent="pace.spent"
      :expected="pace.expected"
      :by-day="pace.byDay"
      :month="month"
      :budget="budget"
      :day="day"
      :color="balanceTextVariants({ variant })"
    />
    <dl
      v-if="figures.length"
      class="mt-4 grid grid-cols-2 gap-x-6 gap-y-4 border-t pt-4 sm:grid-cols-3"
    >
      <div v-for="figure in figures" :key="figure.label" class="min-w-0 text-sm">
        <dt class="text-muted-foreground">{{ figure.label }}</dt>
        <dd class="font-title text-lg font-semibold tabular-nums">{{ money(figure.amount) }}</dd>
        <dd class="text-muted-foreground tabular-nums">{{ figure.note }}</dd>
      </div>
    </dl>
  </div>
</template>
