<script setup lang="ts">
import { DateTime } from 'luxon'
import { computed } from 'vue'

import FinanceListItem from '@/components/finance/lists/FinanceListItem.vue'
import type { IRecurringTransaction } from '@/lib/models'
import { getNextOccurrenceTimestamp, isRecurrenceReadable } from '@/lib/recurrences'

const props = defineProps<{
  transaction: IRecurringTransaction
}>()
const next = computed(() => getNextOccurrenceTimestamp(props.transaction))
const readable = computed(() => isRecurrenceReadable(props.transaction))
const ended = computed(
  () =>
    props.transaction.endDate !== undefined &&
    props.transaction.endDate <= DateTime.now().toSeconds()
)
</script>

<template>
  <FinanceListItem :transaction="transaction">
    <span v-if="!readable" class="text-negative-typography">Unreadable schedule</span>
    <span v-else-if="next !== undefined"
      >Next {{ DateTime.fromSeconds(next).toLocaleString() }}</span
    >
    <span v-else-if="!ended">No upcoming date</span>
    <span
      v-if="transaction.endDate !== undefined"
      :class="{ 'ml-2': next !== undefined || !ended }"
    >
      {{ ended ? 'Ended' : 'Ends' }}
      {{ DateTime.fromSeconds(transaction.endDate).toLocaleString() }}
    </span>
  </FinanceListItem>
</template>
