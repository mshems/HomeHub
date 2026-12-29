<script setup lang="ts">
import { AlertCircle, Check, Repeat2 } from 'lucide-vue-next'
import { DateTime } from 'luxon'
import { computed } from 'vue'

import FinanceListItem from '@/components/finance/lists/FinanceListItem.vue'
import type { ITransaction } from '@/lib/models'
import { isRecurringOccurrence, isUnconfirmedRecurringOccurrence } from '@/lib/recurrences'

const props = defineProps<{
  transaction: ITransaction
}>()
const pending = computed(() => isUnconfirmedRecurringOccurrence(props.transaction))
</script>

<template>
  <FinanceListItem :transaction="transaction" :variant="pending ? 'pending' : 'default'">
    {{ DateTime.fromSeconds(transaction.timestamp).toLocaleString() }}
    <template v-if="isRecurringOccurrence(transaction)">
      <Repeat2 class="ml-2" :size="14" aria-label="Recurring transaction" role="img" />
      <AlertCircle
        v-if="transaction.confirmed === false"
        class="text-warning-typography/70 ml-2"
        :size="14"
        aria-label="Unconfirmed occurrence"
        role="img"
      />
      <Check
        v-if="transaction.confirmed === true"
        class="text-positive-typography ml-2"
        :size="14"
        aria-label="Confirmed occurrence"
        role="img"
      />
    </template>
  </FinanceListItem>
</template>
