<script setup lang="ts">
import { AlertCircle } from 'lucide-vue-next'
import { DateTime } from 'luxon'

import StatusMessage from '@/components/layout/StatusMessage.vue'
import CategoryIcon from '@/components/ui/icon/CategoryIcon.vue'
import { balanceType, formatBalance } from '@/lib/balance'
import type { ITransaction } from '@/lib/models'
import { isUnconfirmedRecurringOccurrence } from '@/lib/recurrences'
import { balanceTextVariants } from '@/lib/variants'

defineProps<{ transactions: ITransaction[]; upcoming?: boolean }>()

const day = (timestamp: number) => DateTime.fromSeconds(timestamp).toFormat('LLL d')
</script>

<template>
  <StatusMessage v-if="!transactions.length">No transactions</StatusMessage>
  <ul v-else class="font-title divide-border/60 -my-2 divide-y">
    <li v-for="transaction in transactions" :key="transaction.id">
      <RouterLink
        :to="{ name: 'transaction-detail', params: { id: transaction.id } }"
        class="hover:bg-foreground/5 focus-visible:ring-ring -mx-2 flex items-center gap-3 rounded-md px-2 py-2.5 focus-visible:ring-2 focus-visible:outline-hidden"
      >
        <CategoryIcon :category="transaction.category" class="size-5 shrink-0" />
        <span class="min-w-0 grow">
          <span class="block truncate text-sm font-medium">{{ transaction.name }}</span>
          <span class="text-muted-foreground flex items-center gap-1.5 text-xs">
            {{ day(transaction.timestamp) }}
            <!-- Everything upcoming is unconfirmed, so only flag past occurrences. -->
            <AlertCircle
              v-if="!upcoming && isUnconfirmedRecurringOccurrence(transaction)"
              class="text-warning-typography size-3"
              aria-label="Unconfirmed occurrence"
              role="img"
            />
          </span>
        </span>
        <span
          class="text-sm font-medium tabular-nums"
          :class="
            balanceType(transaction.amount) === 'credit' &&
            balanceTextVariants({ variant: 'credit' })
          "
        >
          {{ formatBalance(transaction.amount, true) }}
        </span>
      </RouterLink>
    </li>
  </ul>
</template>
