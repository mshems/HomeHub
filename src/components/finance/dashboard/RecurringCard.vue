<script setup lang="ts">
import { DateTime } from 'luxon'
import { computed } from 'vue'

import TransactionRow from '@/components/finance/lists/TransactionRow.vue'
import TransactionRowSkeleton from '@/components/finance/lists/TransactionRowSkeleton.vue'
import LoadingRegion from '@/components/layout/LoadingRegion.vue'
import WidgetCard from '@/components/layout/WidgetCard.vue'
import { SkeletonText } from '@/components/ui/skeleton'
import { useRecurringTransactionsList } from '@/composables/recurrences'
import { formatBalance } from '@/lib/balance'
import { getMonthlyCommitment, getUpcomingTransactions } from '@/lib/financeSummary'
import { expandRecurringTransactions, isRecurrenceReadable } from '@/lib/recurrences'

const DAYS = 30

const recurrences = useRecurringTransactionsList()
const { pending } = recurrences
const committed = computed(() => getMonthlyCommitment(recurrences.value))
const unreadable = computed(
  () => recurrences.value.filter((recurrence) => !isRecurrenceReadable(recurrence)).length
)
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
        <SkeletonText v-if="pending" class="w-24" />
        <template v-else>{{ formatBalance(committed.spent, true, 0) }} a month</template>
      </span>
    </template>
    <LoadingRegion v-if="pending" label="Loading recurring transactions...">
      <TransactionRowSkeleton />
    </LoadingRegion>
    <TransactionRow
      v-else-if="next"
      :key="next.id"
      :transaction="next"
      :note="`Next on ${DateTime.fromSeconds(next.timestamp).toFormat('ccc, LLL d')}`"
    />
    <p v-else class="text-muted-foreground text-sm">Nothing due in the next {{ DAYS }} days</p>
    <p v-if="unreadable" role="alert" class="text-negative-typography text-sm">
      {{ unreadable }} recurring {{ unreadable === 1 ? 'transaction has' : 'transactions have' }} an
      unreadable schedule and {{ unreadable === 1 ? 'is' : 'are' }} left out of these totals.
    </p>
  </WidgetCard>
</template>
