<script setup lang="ts">
import { DateTime } from 'luxon'
import { computed } from 'vue'

import ActivityList from '@/components/finance/ActivityList.vue'
import MonthSpendingCard from '@/components/finance/MonthSpendingCard.vue'
import YearCashFlowCard from '@/components/finance/YearCashFlowCard.vue'
import AddButton from '@/components/layout/AddButton.vue'
import PageContainer from '@/components/layout/PageContainer.vue'
import PageHeader from '@/components/layout/PageHeader.vue'
import StatusMessage from '@/components/layout/StatusMessage.vue'
import WidgetCard from '@/components/widgets/WidgetCard.vue'
import { getBudgetsList, useMonthlyBudget } from '@/composables/budgets'
import { getCategoriesList } from '@/composables/categories'
import { getTransactionsInWindow } from '@/composables/transactions'
import { formatBalance } from '@/lib/balance'
import { getBudgetSummary } from '@/lib/budgets'
import { getCashFlow, getRecentTransactions, getUpcomingTransactions } from '@/lib/financeSummary'

const UPCOMING_DAYS = 30

const now = DateTime.now()

// One window covers the year, recent activity early in January, and what is coming up.
const { data: transactions, pending: transactionsPending } = getTransactionsInWindow(
  DateTime.min(now.startOf('year'), now.minus({ months: 1 })),
  DateTime.max(now.endOf('month'), now.plus({ days: UPCOMING_DAYS }).endOf('day'))
)

const { amount: monthlyBudget, pending: monthlyPending } = useMonthlyBudget()
const budgets = getBudgetsList()
const categories = getCategoriesList()
const pending = computed(
  () => transactionsPending.value || monthlyPending.value || budgets.pending.value
)

const categoryBudgets = computed(() => {
  const monthTx = transactions.value.filter(({ timestamp }) =>
    DateTime.fromSeconds(timestamp).hasSame(now, 'month')
  )
  return getBudgetSummary(monthTx, budgets.value).categories.map((item) => ({
    ...item,
    label: categories.value.find(({ id }) => id === item.id)?.name ?? item.name ?? item.id
  }))
})

const recent = computed(() => getRecentTransactions(transactions.value, 5))
const upcoming = computed(() => getUpcomingTransactions(transactions.value, UPCOMING_DAYS))
const upcomingSpend = computed(() => getCashFlow(upcoming.value).spent)
</script>

<template>
  <PageContainer>
    <PageHeader title="Finance">
      <AddButton label="Add transaction" :to="{ name: 'transaction-edit' }" />
    </PageHeader>
    <StatusMessage v-if="pending" kind="loading">Loading finances...</StatusMessage>
    <template v-else>
      <MonthSpendingCard
        :transactions="transactions"
        :budget="monthlyBudget"
        :categories="categoryBudgets"
      />
      <YearCashFlowCard :transactions="transactions" />
    </template>
  </PageContainer>
</template>
