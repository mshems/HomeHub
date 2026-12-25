<script setup lang="ts">
import BalanceMiniCard from '../finance/BalanceMiniCard.vue'
import { Button } from '../ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card'
import { PiggyBank, Plus, RefreshCw, Wallet } from 'lucide-vue-next'
import { DateTime } from 'luxon'
import { useRouter } from 'vue-router'

import { useFilters } from '@/composables/filters'
import { getTransactionsInWindow, useFilteredTransactions } from '@/composables/transactions'

const router = useRouter()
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
  <Card class="w-full" @click="router.push('/finance/transactions')" :hoverable="true">
    <CardHeader>
      <CardTitle> Finance </CardTitle>
    </CardHeader>
    <CardContent class="flex flex-row flex-wrap items-center gap-3">
      <BalanceMiniCard :balance="YTD">
        <span class="font-medium">YTD</span>
      </BalanceMiniCard>
      <BalanceMiniCard :balance="Last12Mo">
        <span class="font-medium">Last 6 Months</span>
      </BalanceMiniCard>
      <BalanceMiniCard :balance="monthly">
        <span class="font-medium">{{ DateTime.now().monthLong }}</span>
      </BalanceMiniCard>
      <!-- <Button variant="secondary" size="lg" @click.stop="router.push('/finance/budgets')">
        <PiggyBank />
      </Button> -->
      <Button variant="secondary" size="lg" @click.stop="router.push('/finance/recurrences')">
        <RefreshCw />
      </Button>
      <Button variant="secondary" size="lg" @click.stop="router.push('/finance/transactions')">
        <Wallet class="mr-2" /> View Transactions
      </Button>
      <Button variant="accent" size="lg" @click.stop="router.push('/finance/transactions/edit')">
        <Plus class="mr-2" /> Add Transaction
      </Button>
      <!-- <Card
        class="bg-accent text-accent-foreground hover:bg-accent-focus"
        @click.stop="router.push('/finance/transactions/edit')"
      >
        <div class="flex flex-row items-center gap-3 px-5 py-3">
          <Plus class="mr-2" /> Add Transaction
        </div>
      </Card> -->
    </CardContent>
  </Card>
</template>
