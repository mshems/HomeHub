<script setup lang="ts">
import ListItemLink from './ListItemLink.vue'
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
    <ListItemLink
      v-for="t of transactions"
      :key="t.id"
      :to="{ name: 'transaction-detail', params: { id: t.id } }"
      :category="t.category"
      :category-query="monthOf(t)"
    >
      <TransactionListItem :transaction="t" />
    </ListItemLink>
    <StatusMessage v-if="loading" kind="loading">Loading transactions...</StatusMessage>
    <StatusMessage v-else-if="transactions.length === 0">No transactions found</StatusMessage>
  </div>
</template>
