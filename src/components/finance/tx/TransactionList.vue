<script setup lang="ts">
import TransactionListItem from './TransactionListItem.vue'

import StatusMessage from '@/components/layout/StatusMessage.vue'
import { type ITransaction } from '@/lib/models'

defineProps<{
  transactions: ITransaction[]
  loading?: boolean
}>()
</script>

<template>
  <div class="flex flex-col gap-1">
    <RouterLink
      v-for="t of transactions"
      :key="t.id"
      :to="{ name: 'transaction-detail', params: { id: t.id } }"
      class="focus-visible:ring-ring block rounded-lg focus-visible:ring-2 focus-visible:outline-hidden"
    >
      <TransactionListItem :transaction="t" />
    </RouterLink>
    <StatusMessage v-if="loading" kind="loading">Loading transactions...</StatusMessage>
    <StatusMessage v-else-if="transactions.length === 0">No transactions found</StatusMessage>
  </div>
</template>
