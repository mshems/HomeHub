<script setup lang="ts">
import { DateTime } from 'luxon'
import { computed } from 'vue'
import { useRouter } from 'vue-router'

import ConfirmQueue from '@/components/finance/ConfirmQueue.vue'
import MonthHeader from '@/components/finance/MonthHeader.vue'
import MonthSpendingCard from '@/components/finance/MonthSpendingCard.vue'
import RecurringCard from '@/components/finance/RecurringCard.vue'
import YearCashFlowCard from '@/components/finance/YearCashFlowCard.vue'
import AddButton from '@/components/layout/AddButton.vue'
import PageContainer from '@/components/layout/PageContainer.vue'
import PageHeader from '@/components/layout/PageHeader.vue'
import StatusMessage from '@/components/layout/StatusMessage.vue'
import { useMonthBudgetSummary } from '@/composables/budgets'
import { useDateProps } from '@/composables/dateProps'
import { getTransactionsInWindow } from '@/composables/transactions'

const router = useRouter()
const props = defineProps<{ m: number; y: number }>()
const { date } = useDateProps(props)
const now = DateTime.now()

// One window covers the shown year and, early in January, what is still to be confirmed.
const { data: transactions, pending: transactionsPending } = getTransactionsInWindow(
  computed(() => DateTime.min(date.value.startOf('year'), now.minus({ months: 1 }))),
  computed(() => DateTime.max(date.value.endOf('month'), now.endOf('month')))
)

const {
  categories: categoryBudgets,
  total: monthlyBudget,
  pending: budgetsPending
} = useMonthBudgetSummary(transactions, date)
const pending = computed(() => transactionsPending.value || budgetsPending.value)

const show = (value: DateTime) => router.replace({ query: { m: value.month, y: value.year } })
</script>

<template>
  <PageContainer>
    <PageHeader title="Finance">
      <AddButton label="Add transaction" :to="{ name: 'transaction-edit' }" />
    </PageHeader>
    <MonthHeader :date="date" @onChange="show" />
    <StatusMessage v-if="pending" kind="loading">Loading finances...</StatusMessage>
    <template v-else>
      <ConfirmQueue :transactions="transactions" />
      <MonthSpendingCard
        :transactions="transactions"
        :budget="monthlyBudget"
        :categories="categoryBudgets"
        :month="date"
      />
      <YearCashFlowCard :transactions="transactions" :month="date" />
      <RecurringCard />
    </template>
  </PageContainer>
</template>
