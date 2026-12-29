<script setup lang="ts">
import { DateTime } from 'luxon'

import CategoryTile from '@/components/ui/icon/CategoryTile.vue'
import { SkeletonText } from '@/components/ui/skeleton'
import { useUser } from '@/composables/users'
import { balanceType, formatBalance } from '@/lib/balance'
import type { ITransaction } from '@/lib/models'

/** A transaction as a plain row, for use inside a card. */
const props = defineProps<{ transaction: ITransaction; note?: string }>()

const user = useUser(() => props.transaction.paid_by)
const { pending } = user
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
      <span class="text-muted-foreground block font-serif text-sm">
        <SkeletonText v-if="pending" class="w-10" />
        <template v-else>{{ user?.name }}</template>
      </span>
    </span>
  </RouterLink>
</template>
