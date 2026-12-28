<script setup lang="ts">
import CategoryIconLink from './CategoryIconLink.vue'
import TransactionListItem from './TransactionListItem.vue'
import { DateTime } from 'luxon'

import StatusMessage from '@/components/layout/StatusMessage.vue'
import { type ITransaction } from '@/lib/models'

const monthOf = ({ timestamp }: ITransaction) => {
  const { month, year } = DateTime.fromSeconds(timestamp)
  return { m: month, y: year }
}

defineProps<{
  transactions: ITransaction[]
  loading?: boolean
}>()
</script>

<template>
  <div class="flex flex-col gap-1">
    <div v-for="t of transactions" :key="t.id" class="relative">
      <RouterLink
        :to="{ name: 'transaction-detail', params: { id: t.id } }"
        class="focus-visible:ring-ring block rounded-lg focus-visible:ring-2 focus-visible:outline-hidden"
      >
        <TransactionListItem :transaction="t" />
      </RouterLink>
      <CategoryIconLink :category="t.category" :query="monthOf(t)" />
    </div>
    <StatusMessage v-if="loading" kind="loading">Loading transactions...</StatusMessage>
    <StatusMessage v-else-if="transactions.length === 0">No transactions found</StatusMessage>
  </div>
</template>
