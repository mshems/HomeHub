<script setup lang="ts">
import WidgetCard from './WidgetCard.vue'
import { useMediaQuery } from '@vueuse/core'
import { DateTime } from 'luxon'

import BudgetPace from '@/components/finance/BudgetPace.vue'
import TightestBudgets from '@/components/finance/TightestBudgets.vue'
import AddButton from '@/components/layout/AddButton.vue'
import StatusMessage from '@/components/layout/StatusMessage.vue'
import { useMonthBudgetSummary } from '@/composables/budgets'
import { getTransactionsInWindow } from '@/composables/transactions'

const now = DateTime.now()
const { data: transactions, pending } = getTransactionsInWindow(
  now.startOf('month'),
  now.endOf('month')
)
const {
  categories,
  total: budget,
  pending: budgetPending
} = useMonthBudgetSummary(transactions, now)
// Matches Tailwind's `lg`, where the dashboard gives this widget a tall column.
const detailed = useMediaQuery('(min-width: 1024px)')
</script>

<template>
  <WidgetCard title="Finance" :to="{ name: 'finance' }">
    <template #action>
      <AddButton quiet label="Add transaction" :to="{ name: 'transaction-edit' }" />
    </template>
    <StatusMessage v-if="pending || budgetPending" kind="loading">
      Loading finances...
    </StatusMessage>
    <template v-else>
      <RouterLink
        :to="{ name: 'finance' }"
        class="focus-visible:ring-ring block rounded-md focus-visible:ring-2 focus-visible:outline-hidden"
      >
        <BudgetPace :transactions="transactions" :budget="budget" :chart="detailed" />
      </RouterLink>
      <TightestBudgets v-if="detailed" :categories="categories" :month="now" />
    </template>
  </WidgetCard>
</template>
