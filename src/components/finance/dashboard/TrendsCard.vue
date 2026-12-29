<script setup lang="ts">
import { DateTime } from 'luxon'
import { computed } from 'vue'
import { useRouter } from 'vue-router'

import MonthlySpendingChart from '@/components/finance/charts/MonthlySpendingChart.vue'
import WidgetCard from '@/components/layout/WidgetCard.vue'
import { Skeleton, SkeletonText } from '@/components/ui/skeleton'
import { formatBalance } from '@/lib/balance'
import { getPeriodTotals } from '@/lib/financeSummary'
import type { ICategory, ITransaction } from '@/lib/models'
import { getSpendingTrend } from '@/lib/trends'
import { balanceTextVariants } from '@/lib/variants'

const props = withDefaults(
  defineProps<{
    transactions: ITransaction[]
    categories: ICategory[]
    /** Months to show, ending with the current one. */
    months: number
    today?: DateTime
    loading?: boolean
  }>(),
  { today: () => DateTime.now() }
)

const router = useRouter()
const openMonth = ({ month, year }: DateTime) =>
  router.push({ name: 'transactions-list', query: { m: month, y: year } })

const monthlyTotals = computed(() => {
  const { months, totals } = getSpendingTrend(
    props.transactions,
    props.categories,
    props.months - 1,
    props.today
  )
  return months.map((start, index) => ({ start, total: totals[index] }))
})
const totals = computed(() =>
  getPeriodTotals(props.transactions, props.today.startOf('year'), props.today.endOf('month'))
)
const savedShare = computed(() =>
  totals.value.income > 0 ? Math.round((totals.value.net / totals.value.income) * 100) : undefined
)

const money = (amount: number) => formatBalance(amount, true, 0)
</script>

<template>
  <WidgetCard title="Trends" :to="{ name: 'transaction-metrics' }">
    <Skeleton v-if="loading" class="h-[200px]" />
    <MonthlySpendingChart
      v-else
      class="text-chart-accent"
      :months="monthlyTotals"
      selectable
      role="img"
      :aria-label="`Spending in each of the last ${months} months`"
      @select="openMonth"
    />
    <p class="text-sm font-semibold">Year to date</p>
    <dl :aria-busy="loading" class="flex flex-wrap justify-between gap-3">
      <div>
        <dt class="text-muted-foreground text-sm">Income</dt>
        <dd class="font-title text-lg font-semibold tabular-nums">
          <SkeletonText v-if="loading" class="w-20" />
          <template v-else>{{ money(totals.income) }}</template>
        </dd>
      </div>
      <div>
        <dt class="text-muted-foreground text-sm">Spent</dt>
        <dd class="font-title text-lg font-semibold tabular-nums">
          <SkeletonText v-if="loading" class="w-20" />
          <template v-else>{{ money(totals.spent) }}</template>
        </dd>
      </div>
      <div>
        <dt class="text-muted-foreground text-sm">
          {{ !loading && totals.net < 0 ? 'Shortfall' : 'Saved' }}
          <template v-if="!loading && savedShare !== undefined && savedShare > 0"
            >· {{ savedShare }}%</template
          >
        </dt>
        <dd
          class="font-title text-lg font-semibold tabular-nums"
          :class="balanceTextVariants({ variant: totals.net < 0 ? 'debit' : 'credit' })"
        >
          <SkeletonText v-if="loading" class="w-20" />
          <template v-else>{{ money(totals.net) }}</template>
        </dd>
      </div>
    </dl>
  </WidgetCard>
</template>
