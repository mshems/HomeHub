<script setup lang="ts">
import WidgetCard from './WidgetCard.vue'
import { DateTime } from 'luxon'

import AddTransactionButton from '@/components/finance/AddTransactionButton.vue'
import BudgetPace from '@/components/finance/BudgetPace.vue'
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
      <AddTransactionButton />
    </template>
    <RouterLink
      :to="{ name: 'finance' }"
      class="focus-visible:ring-ring block rounded-md focus-visible:ring-2 focus-visible:outline-hidden"
    >
      <BudgetPace
        :transactions="transactions"
        :budget="budget"
        :chart="false"
        :loading="pending || budgetPending"
      />
    </RouterLink>
  </WidgetCard>
</template>
