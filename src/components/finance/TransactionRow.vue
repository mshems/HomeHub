<script setup lang="ts">
import { DateTime } from 'luxon'

import CategoryTile from '@/components/ui/icon/CategoryTile.vue'
import { getUser } from '@/composables/users'
import { balanceType, formatBalance } from '@/lib/balance'
import type { ITransaction } from '@/lib/models'

/** A transaction as a plain row, for use inside a card. */
const props = defineProps<{ transaction: ITransaction; note?: string }>()

const user = getUser(() => props.transaction.paid_by)
</script>

<template>
  <RouterLink
    :to="{ name: 'transaction-detail', params: { id: transaction.id } }"
    class="hover:text-accent-typography focus-visible:ring-ring flex min-h-12 items-center gap-3 rounded-md focus-visible:ring-2 focus-visible:outline-hidden"
  >
    <CategoryTile :category="transaction.category" />
    <span class="min-w-0 grow">
      <span class="block truncate">{{ transaction.name }}</span>
      <span class="text-muted-foreground block font-serif text-sm">
        {{ note ?? DateTime.fromSeconds(transaction.timestamp).toFormat('ccc, LLL d') }}
      </span>
    </span>
    <span class="shrink-0 text-right">
      <span
        class="block font-medium tabular-nums"
        :class="balanceType(transaction.amount) === 'credit' && 'text-positive-typography'"
      >
        {{ formatBalance(transaction.amount, true) }}
      </span>
      <span class="text-muted-foreground block font-serif text-sm">{{ user?.name }}</span>
    </span>
  </RouterLink>
</template>
