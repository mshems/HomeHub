<script setup lang="ts">
import { Check, ChevronRight } from 'lucide-vue-next'
import { DateTime } from 'luxon'

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { formatBalance } from '@/lib/balance'
import type { ITransaction } from '@/lib/models'

defineProps<{ payments: ITransaction[] }>()

const formatDate = (timestamp: number) => {
  const date = DateTime.fromSeconds(timestamp)
  return date.toFormat(date.hasSame(DateTime.now(), 'year') ? 'MMM d' : 'MMM d, yyyy')
}
</script>

<template>
  <Card>
    <CardHeader class="pb-2">
      <CardTitle>Recent payments</CardTitle>
    </CardHeader>
    <CardContent>
      <ul class="divide-border divide-y">
        <li v-for="payment in payments" :key="payment.id">
          <RouterLink
            :to="{ name: 'transaction-detail', params: { id: payment.id } }"
            class="hover:text-accent-typography flex min-h-12 items-center gap-3"
          >
            {{ formatDate(payment.timestamp) }}
            <span
              v-if="payment.confirmed"
              class="text-positive-typography flex items-center gap-1 text-sm"
            >
              <Check :size="14" aria-hidden="true" />Confirmed
            </span>
            <span
              v-else
              class="bg-warning/25 text-warning-foreground rounded-md px-2 py-0.5 text-sm"
            >
              Unconfirmed
            </span>
            <span class="ml-auto tabular-nums">{{ formatBalance(payment.amount, true) }}</span>
            <ChevronRight :size="16" class="text-muted-foreground" />
          </RouterLink>
        </li>
      </ul>
    </CardContent>
  </Card>
</template>
