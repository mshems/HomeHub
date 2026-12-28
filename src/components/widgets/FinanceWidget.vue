<script setup lang="ts">
import WidgetCard from './WidgetCard.vue'
import { DateTime } from 'luxon'

import BudgetPace from '@/components/finance/BudgetPace.vue'
import AddButton from '@/components/layout/AddButton.vue'
import StatusMessage from '@/components/layout/StatusMessage.vue'
import { useMonthlyBudget } from '@/composables/budgets'
import { getTransactionsInWindow } from '@/composables/transactions'

const now = DateTime.now()
const { data: transactions, pending } = getTransactionsInWindow(
  now.startOf('month'),
  now.endOf('month')
)
const { amount: budget, pending: budgetPending } = useMonthlyBudget()
</script>

<template>
  <WidgetCard title="Finance" :to="{ name: 'finance' }">
    <template #action>
      <AddButton label="Add transaction" :to="{ name: 'transaction-edit' }" />
    </template>
    <StatusMessage v-if="pending || budgetPending" kind="loading">
      Loading finances...
    </StatusMessage>
    <RouterLink
      v-else
      :to="{ name: 'finance' }"
      class="focus-visible:ring-ring block rounded-md focus-visible:ring-2 focus-visible:outline-hidden"
    >
      <BudgetPace :transactions="transactions" :budget="budget" :chart="false" />
    </RouterLink>
  </WidgetCard>
</template>
