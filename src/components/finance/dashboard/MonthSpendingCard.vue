<script setup lang="ts">
import type { DateTime } from 'luxon'

import BudgetPace from '@/components/finance/budgets/BudgetPace.vue'
import WidgetCard from '@/components/layout/WidgetCard.vue'
import type { ITransaction } from '@/lib/models'

defineProps<{
  transactions: ITransaction[]
  budget: number
  month: DateTime
  loading?: boolean
}>()
</script>

<template>
  <WidgetCard
    :title="month.toFormat('LLLL')"
    :to="{ name: 'transactions-list', query: { m: month.month, y: month.year } }"
  >
    <BudgetPace :transactions="transactions" :budget="budget" :month="month" :loading="loading" />
  </WidgetCard>
</template>
