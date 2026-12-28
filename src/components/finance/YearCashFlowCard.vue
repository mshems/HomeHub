<script setup lang="ts">
import { DateTime } from 'luxon'
import { computed } from 'vue'

import WidgetCard from '@/components/widgets/WidgetCard.vue'
import { formatBalance } from '@/lib/balance'
import { getPeriodTotals } from '@/lib/financeSummary'
import type { ITransaction } from '@/lib/models'
import { balanceChartVariants, balanceTextVariants } from '@/lib/variants'

const props = withDefaults(
  defineProps<{ transactions: ITransaction[]; today?: DateTime; month?: DateTime }>(),
  { today: () => DateTime.now(), month: undefined }
)

// The month being looked at, whose year is shown.
const selected = computed(() => props.month ?? props.today)
const currentYear = computed(() => selected.value.year === props.today.year)
// A past year is complete, and a future one has not started.
const until = computed(() => (currentYear.value ? props.today : selected.value.endOf('year')))

const months = computed(() =>
  Array.from({ length: 12 }, (_, index) => {
    const date = selected.value.startOf('year').plus({ months: index })
    const { income, spent } =
      date <= props.today
        ? getPeriodTotals(props.transactions, date, date.endOf('month'))
        : { income: 0, spent: 0 }
    return { date, income, spent: Math.max(0, -spent) }
  })
)
const maximum = computed(() =>
  Math.max(1, ...months.value.flatMap(({ income, spent }) => [income, spent]))
)

const totals = computed(() =>
  getPeriodTotals(props.transactions, selected.value.startOf('year'), until.value.endOf('month'))
)
const savedShare = computed(() =>
  totals.value.income > 0 ? Math.round((totals.value.net / totals.value.income) * 100) : undefined
)

const money = (amount: number) => formatBalance(amount, true, 0)
const height = (amount: number) => `${(amount / maximum.value) * 100}%`
</script>

<template>
  <WidgetCard
    :title="currentYear ? `${selected.year} year to date` : `${selected.year}`"
    :to="{ name: 'transaction-metrics', query: { m: selected.month, y: selected.year } }"
  >
    <dl class="font-title grid grid-cols-3 gap-3">
      <div>
        <dt class="text-muted-foreground flex items-center gap-1.5 font-sans text-sm">
          <span class="size-2 rounded-full" :class="balanceChartVariants({ variant: 'credit' })" />
          Income
        </dt>
        <dd class="text-xl font-semibold tabular-nums sm:text-2xl">{{ money(totals.income) }}</dd>
      </div>
      <div>
        <dt class="text-muted-foreground flex items-center gap-1.5 font-sans text-sm">
          <span class="size-2 rounded-full" :class="balanceChartVariants({ variant: 'debit' })" />
          Spent
        </dt>
        <dd class="text-xl font-semibold tabular-nums sm:text-2xl">{{ money(-totals.spent) }}</dd>
      </div>
      <div>
        <dt class="text-muted-foreground font-sans text-sm">
          {{ totals.net < 0 ? 'Shortfall' : 'Saved' }}
          <template v-if="savedShare !== undefined && savedShare > 0">· {{ savedShare }}%</template>
        </dt>
        <dd
          class="text-xl font-semibold tabular-nums sm:text-2xl"
          :class="balanceTextVariants({ variant: totals.net < 0 ? 'debit' : 'credit' })"
        >
          {{ money(totals.net) }}
        </dd>
      </div>
    </dl>

    <ol class="font-title mt-3 flex gap-1">
      <li v-for="month in months" :key="month.date.month" class="min-w-0 flex-1">
        <RouterLink
          :to="{ name: 'transactions-list', query: { m: month.date.month, y: month.date.year } }"
          class="hover:bg-foreground/5 focus-visible:ring-ring block rounded-md py-1 focus-visible:ring-2 focus-visible:outline-hidden"
          :title="`${month.date.monthLong}: ${money(month.income)} in, ${money(month.spent)} out`"
          :aria-label="`${month.date.monthLong}: ${money(month.income)} income, ${money(month.spent)} spent`"
        >
          <span class="border-foreground/15 flex h-28 items-end justify-center gap-px border-b">
            <span
              class="w-2/5 max-w-3 rounded-t-xs"
              :class="balanceChartVariants({ variant: 'credit' })"
              :style="{ height: height(month.income) }"
            />
            <span
              class="w-2/5 max-w-3 rounded-t-xs"
              :class="balanceChartVariants({ variant: 'debit' })"
              :style="{ height: height(month.spent) }"
            />
          </span>
          <span
            class="mt-1 block text-center font-sans text-xs"
            :class="month.date.month === selected.month ? 'font-semibold' : 'text-muted-foreground'"
          >
            <span class="sm:hidden">{{ month.date.monthShort![0] }}</span>
            <span class="hidden sm:inline">{{ month.date.monthShort }}</span>
          </span>
        </RouterLink>
      </li>
    </ol>
  </WidgetCard>
</template>
