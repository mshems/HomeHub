<script setup lang="ts">
import { DateTime } from 'luxon'
import { computed } from 'vue'

import BudgetsCard from '@/components/finance/BudgetsCard.vue'
import LatestCard from '@/components/finance/LatestCard.vue'
import MonthSpendingCard from '@/components/finance/MonthSpendingCard.vue'
import RecurringCard from '@/components/finance/RecurringCard.vue'
import YearCashFlowCard from '@/components/finance/YearCashFlowCard.vue'
import AddButton from '@/components/layout/AddButton.vue'
import PageContainer from '@/components/layout/PageContainer.vue'
import PageHeader from '@/components/layout/PageHeader.vue'
import StatusMessage from '@/components/layout/StatusMessage.vue'
import { useCategoryBudgets } from '@/composables/budgets'
import { getCategoriesList } from '@/composables/categories'
import { getTransactionsInWindow } from '@/composables/transactions'
import { getBudgetSummary } from '@/lib/budgets'

// The Overview is always about today. Other months belong to the pages under it.
const now = DateTime.now()

// One window covers this year and, early in January, what is still to be confirmed.
const { data: transactions, pending: transactionsPending } = getTransactionsInWindow(
  DateTime.min(now.startOf('year'), now.minus({ months: 1 })),
  now.endOf('month')
)

const { budgets, total: monthlyBudget, pending: budgetsPending } = useCategoryBudgets()
const categories = getCategoriesList()
const pending = computed(() => transactionsPending.value || budgetsPending.value)

const summary = computed(() => {
  const monthTx = transactions.value.filter(({ timestamp }) =>
    DateTime.fromSeconds(timestamp).hasSame(now, 'month')
  )
  const { categories: items, unbudgeted } = getBudgetSummary(monthTx, budgets.value)
  return {
    unbudgeted,
    categories: items.map((item) => ({
      ...item,
      label: categories.value.find(({ id }) => id === item.id)?.name ?? item.name ?? item.id
    }))
  }
})
</script>

<template>
  <PageContainer>
    <PageHeader title="Finance">
      <AddButton label="Add transaction" :to="{ name: 'transaction-edit' }" />
    </PageHeader>
    <StatusMessage v-if="pending" kind="loading">Loading finances...</StatusMessage>
    <template v-else>
      <MonthSpendingCard :transactions="transactions" :budget="monthlyBudget" :month="now" />
      <BudgetsCard v-bind="summary" :month="now" />
      <LatestCard :transactions="transactions" />
      <div class="grid gap-4 sm:grid-cols-2">
        <YearCashFlowCard :transactions="transactions" :today="now" />
        <RecurringCard />
      </div>
    </template>
  </PageContainer>
</template>
