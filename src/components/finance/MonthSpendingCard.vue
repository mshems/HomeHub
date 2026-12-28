<script setup lang="ts">
import { DateTime } from 'luxon'
import { computed } from 'vue'

import BudgetPace from '@/components/finance/BudgetPace.vue'
import TightestBudgets from '@/components/finance/TightestBudgets.vue'
import WidgetCard from '@/components/widgets/WidgetCard.vue'
import type { ITransaction } from '@/lib/models'

const props = withDefaults(
  defineProps<{
    transactions: ITransaction[]
    budget: number
    categories?: { id: string; label: string; spent: number; budget: number }[]
    today?: DateTime
    /** Any time in the month to describe; defaults to the current one. */
    month?: DateTime
  }>(),
  { categories: () => [], today: () => DateTime.now(), month: undefined }
)

const month = computed(() => props.month ?? props.today)
const query = computed(() => ({ m: month.value.month, y: month.value.year }))
</script>

<template>
  <WidgetCard :title="month.monthLong!" :to="{ name: 'transactions-list', query }">
    <BudgetPace :transactions="transactions" :budget="budget" :today="today" :month="month" />
    <TightestBudgets :categories="categories" :month="month" />
  </WidgetCard>
</template>
