<script setup lang="ts">
import { computed } from 'vue'

import TransactionRow from '@/components/finance/lists/TransactionRow.vue'
import TransactionRowSkeleton from '@/components/finance/lists/TransactionRowSkeleton.vue'
import LoadingRegion from '@/components/layout/LoadingRegion.vue'
import StatusMessage from '@/components/layout/StatusMessage.vue'
import WidgetCard from '@/components/layout/WidgetCard.vue'
import { getRecentTransactions } from '@/lib/financeSummary'
import type { ITransaction } from '@/lib/models'

const props = defineProps<{ transactions: ITransaction[]; loading?: boolean }>()

const COUNT = 4
const latest = computed(() => getRecentTransactions(props.transactions, COUNT))
</script>

<template>
  <WidgetCard title="Latest" :to="{ name: 'transactions-list' }">
    <LoadingRegion
      v-if="loading"
      label="Loading transactions..."
      class="grid gap-x-8 gap-y-3 sm:grid-cols-2"
    >
      <TransactionRowSkeleton v-for="row in COUNT" :key="row" />
    </LoadingRegion>
    <ul v-else-if="latest.length" class="grid gap-x-8 gap-y-3 sm:grid-cols-2">
      <li v-for="transaction in latest" :key="transaction.id" class="min-w-0">
        <TransactionRow :transaction="transaction" />
      </li>
    </ul>
    <StatusMessage v-else>No transactions yet</StatusMessage>
  </WidgetCard>
</template>
