<script setup lang="ts">
import { DateTime } from 'luxon'
import { computed } from 'vue'

import ConfirmQueue from '@/components/finance/ConfirmQueue.vue'
import MonthSpendingCard from '@/components/finance/MonthSpendingCard.vue'
import RecurringCard from '@/components/finance/RecurringCard.vue'
import YearCashFlowCard from '@/components/finance/YearCashFlowCard.vue'
import AddButton from '@/components/layout/AddButton.vue'
import PageContainer from '@/components/layout/PageContainer.vue'
import PageHeader from '@/components/layout/PageHeader.vue'
import StatusMessage from '@/components/layout/StatusMessage.vue'
import { getBudgetsList, useMonthlyBudget } from '@/composables/budgets'
import { getCategoriesList } from '@/composables/categories'
import { getTransactionsInWindow } from '@/composables/transactions'
import { getBudgetSummary } from '@/lib/budgets'

const now = DateTime.now()

// One window covers the year and, early in January, what is still to be confirmed.
const { data: transactions, pending: transactionsPending } = getTransactionsInWindow(
  DateTime.min(now.startOf('year'), now.minus({ months: 1 })),
  now.endOf('month')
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
</script>

<template>
  <PageContainer>
    <PageHeader title="Finance">
      <AddButton label="Add transaction" :to="{ name: 'transaction-edit' }" />
    </PageHeader>
    <StatusMessage v-if="pending" kind="loading">Loading finances...</StatusMessage>
    <template v-else>
      <ConfirmQueue :transactions="transactions" />
      <MonthSpendingCard
        :transactions="transactions"
        :budget="monthlyBudget"
        :categories="categoryBudgets"
      />
      <YearCashFlowCard :transactions="transactions" />
      <RecurringCard />
    </template>
  </PageContainer>
</template>
