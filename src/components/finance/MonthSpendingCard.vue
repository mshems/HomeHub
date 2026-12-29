<script setup lang="ts">
import type { DateTime } from 'luxon'

import BudgetPace from '@/components/finance/BudgetPace.vue'
import WidgetCard from '@/components/widgets/WidgetCard.vue'
import type { ITransaction } from '@/lib/models'

defineProps<{ transactions: ITransaction[]; budget: number; month: DateTime }>()
</script>

<template>
  <WidgetCard
    :title="month.toFormat('LLLL')"
    :to="{ name: 'transactions-list', query: { m: month.month, y: month.year } }"
  >
    <BudgetPace :transactions="transactions" :budget="budget" :month="month" everyday />
  </WidgetCard>
</template>
