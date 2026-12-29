<script setup lang="ts">
import { DateTime } from 'luxon'
import { computed } from 'vue'

import AddTransactionButton from '@/components/finance/AddTransactionButton.vue'
import BudgetsCard from '@/components/finance/dashboard/BudgetsCard.vue'
import LatestCard from '@/components/finance/dashboard/LatestCard.vue'
import MonthSpendingCard from '@/components/finance/dashboard/MonthSpendingCard.vue'
import RecurringCard from '@/components/finance/dashboard/RecurringCard.vue'
import TrendsCard from '@/components/finance/dashboard/TrendsCard.vue'
import PageContainer from '@/components/layout/PageContainer.vue'
import PageHeader from '@/components/layout/PageHeader.vue'
import { useCategoryBudgets } from '@/composables/budgets'
import { useCategoriesList } from '@/composables/categories'
import { useTransactionsInWindow } from '@/composables/transactions'
import { getBudgetSummary } from '@/lib/budgets'

// The Overview is always about today. Other months belong to the pages under it.
const now = DateTime.now()

// Months in the trends chart, ending with this one. A year of them also covers this year so far.
const TREND_MONTHS = 12
const { data: transactions, pending: transactionsPending } = useTransactionsInWindow(
  now.startOf('month').minus({ months: TREND_MONTHS - 1 }),
  now.endOf('month')
)

const { budgets, total: monthlyBudget, pending: budgetsPending } = useCategoryBudgets()
const categories = useCategoriesList()
const { pending: categoriesPending } = categories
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
      <AddTransactionButton />
    </PageHeader>
    <MonthSpendingCard
      :transactions="transactions"
      :budget="monthlyBudget"
      :month="now"
      :loading="pending"
    />
    <BudgetsCard v-bind="summary" :month="now" :loading="pending" />
    <LatestCard :transactions="transactions" :loading="pending" />
    <TrendsCard
      :transactions="transactions"
      :categories="categories"
      :months="TREND_MONTHS"
      :today="now"
      :loading="pending || categoriesPending"
    />
    <RecurringCard />
  </PageContainer>
</template>
