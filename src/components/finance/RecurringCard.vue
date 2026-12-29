<script setup lang="ts">
import { DateTime } from 'luxon'
import { computed } from 'vue'

import TransactionRow from '@/components/finance/TransactionRow.vue'
import WidgetCard from '@/components/widgets/WidgetCard.vue'
import { getRecurringTransactionList } from '@/composables/recurrences'
import { formatBalance } from '@/lib/balance'
import { getMonthlyCommitment, getUpcomingTransactions } from '@/lib/financeSummary'
import { expandRecurringTransactions } from '@/lib/recurrences'

const DAYS = 30

const recurrences = getRecurringTransactionList()
const committed = computed(() => getMonthlyCommitment(recurrences.value))
const next = computed(() => {
  const now = DateTime.now()
  const scheduled = expandRecurringTransactions(recurrences.value, now, now.plus({ days: DAYS }))
  return getUpcomingTransactions(scheduled, DAYS)[0]
})
</script>

<template>
  <WidgetCard title="Recurring" :to="{ name: 'recurrences' }">
    <template #action>
      <span class="text-muted-foreground text-sm tabular-nums">
        {{ formatBalance(committed.spent, true, 0) }} a month
      </span>
    </template>
    <TransactionRow
      v-if="next"
      :key="next.id"
      :transaction="next"
      :note="`Next on ${DateTime.fromSeconds(next.timestamp).toFormat('ccc, LLL d')}`"
    />
    <p v-else class="text-muted-foreground text-sm">Nothing due in the next {{ DAYS }} days</p>
  </WidgetCard>
</template>
