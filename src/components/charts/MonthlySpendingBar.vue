<script setup lang="ts">
import { Card } from '../ui/card'
import type { Ref } from 'vue'

import { useFilters } from '@/composables/filters'
import { useFilteredTransactions } from '@/composables/transactions'
import type { ITransaction } from '@/lib/models'

const props = defineProps<{
  transactions: Ref<ITransaction[]>
}>()
const { total } = useFilteredTransactions(
  props.transactions,
  useFilters({ byCredit: { credit: false } }).filters
)
</script>
<template>
  <Card>Spending: {{ total }}/8540</Card>
</template>
