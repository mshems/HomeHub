<script setup lang="ts">
import { DateTime } from 'luxon'
import { computed } from 'vue'

import WidgetCard from '@/components/widgets/WidgetCard.vue'
import { useMonthQuery } from '@/composables/monthQuery'
import { getRecurringTransactionList } from '@/composables/recurrences'
import { formatBalance } from '@/lib/balance'
import { getMonthlyCommitment, getUpcomingTransactions } from '@/lib/financeSummary'
import { expandRecurringTransactions } from '@/lib/recurrences'

const DAYS = 30

const monthQuery = useMonthQuery()

const recurrences = getRecurringTransactionList()
const committed = computed(() => getMonthlyCommitment(recurrences.value))
const next = computed(() => {
  const now = DateTime.now()
  const scheduled = expandRecurringTransactions(recurrences.value, now, now.plus({ days: DAYS }))
  return getUpcomingTransactions(scheduled, DAYS)[0]
})
</script>

<template>
  <WidgetCard title="Recurring" :to="{ name: 'recurrences', query: monthQuery }">
    <p class="font-title text-muted-foreground flex flex-wrap justify-between gap-x-4 text-sm">
      <span>
        <span class="text-foreground font-semibold tabular-nums">
          {{ formatBalance(committed.spent, true, 0) }}
        </span>
        a month
      </span>
      <span v-if="next">
        Next: {{ next.name }}, {{ DateTime.fromSeconds(next.timestamp).toFormat('LLL d') }}
      </span>
    </p>
  </WidgetCard>
</template>
