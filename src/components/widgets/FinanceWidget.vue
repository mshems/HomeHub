<script setup lang="ts">
import BalanceMiniCard from '../finance/BalanceMiniCard.vue'
import { Button } from '../ui/button'
import WidgetCard from './WidgetCard.vue'
import { ChartLine, Repeat2, Wallet } from 'lucide-vue-next'
import { DateTime } from 'luxon'

import AddButton from '@/components/layout/AddButton.vue'
import { useFilters } from '@/composables/filters'
import { getTransactionsInWindow, useFilteredTransactions } from '@/composables/transactions'

const now = DateTime.now()
const last6Months = now.minus({ months: 6 })
const { data: transactions } = getTransactionsInWindow(
  DateTime.min(now.startOf('year'), last6Months),
  now.endOf('month')
)
const { total: YTD } = useFilteredTransactions(
  transactions,
  useFilters({
    byYear: { year: now.year }
  }).filters
)

const { total: Last12Mo } = useFilteredTransactions(
  transactions,
  useFilters({
    byDateRange: {
      start: last6Months,
      end: now
    }
  }).filters
)

const { total: monthly } = useFilteredTransactions(
  transactions,
  useFilters({
    byMonth: { month: now.month, year: now.year }
  }).filters
)
</script>

<template>
  <WidgetCard title="Finance" :to="{ name: 'transactions-list' }">
    <template #action>
      <AddButton label="Add transaction" :to="{ name: 'transaction-edit' }" />
    </template>
    <div class="flex flex-row flex-wrap gap-3">
      <BalanceMiniCard :balance="YTD">
        <span class="font-medium">YTD</span>
      </BalanceMiniCard>
      <BalanceMiniCard :balance="Last12Mo">
        <span class="font-medium">Last 6 Months</span>
      </BalanceMiniCard>
      <BalanceMiniCard :balance="monthly">
        <span class="font-medium">{{ now.monthLong }}</span>
      </BalanceMiniCard>
    </div>
    <div class="flex flex-row flex-wrap gap-3">
      <Button variant="secondary" as-child>
        <RouterLink :to="{ name: 'transactions' }">
          <Wallet class="mr-2 size-5" /> Transactions
        </RouterLink>
      </Button>
      <Button variant="secondary" as-child>
        <RouterLink :to="{ name: 'transaction-metrics' }">
          <ChartLine class="mr-2 size-5" /> Metrics
        </RouterLink>
      </Button>
      <Button variant="secondary" as-child>
        <RouterLink :to="{ name: 'recurrences' }">
          <Repeat2 class="mr-2 size-5" /> Recurring
        </RouterLink>
      </Button>
    </div>
  </WidgetCard>
</template>
