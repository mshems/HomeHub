<script setup lang="ts">
import { DateTime } from 'luxon'

import AddTransactionButton from '@/components/finance/AddTransactionButton.vue'
import BudgetPace from '@/components/finance/budgets/BudgetPace.vue'
import WidgetCard from '@/components/layout/WidgetCard.vue'
import { useMonthlyBudget } from '@/composables/budgets'
import { useTransactionsInWindow } from '@/composables/transactions'

const now = DateTime.now()
const { data: transactions, pending } = useTransactionsInWindow(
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
