<script setup lang="ts">
import { AlertCircle, Check, Repeat2, StickyNote } from 'lucide-vue-next'
import { DateTime } from 'luxon'
import { computed } from 'vue'

import Card from '@/components/ui/card/Card.vue'
import CardContent from '@/components/ui/card/CardContent.vue'
import CategoryTile from '@/components/ui/icon/CategoryTile.vue'
import { getCategory } from '@/composables/categories'
import { getUser } from '@/composables/users'
import { balanceType, formatBalance } from '@/lib/balance'
import type { ITransaction } from '@/lib/models'
import { isRecurringOccurrence, isUnconfirmedRecurringOccurrence } from '@/lib/recurrences'

const props = defineProps<{
  transaction: ITransaction
}>()
const user = getUser(props.transaction.paid_by)
const category = getCategory(props.transaction.category)
// Spending is the norm, so only income stands out.
const income = computed(() => balanceType(props.transaction.amount) === 'credit')
const date = computed(() => {
  const date = DateTime.fromSeconds(props.transaction.timestamp)
  return date.toFormat(date.hasSame(DateTime.now(), 'year') ? 'LLL d' : 'LLL d, yyyy')
})
const pending = computed(() => isUnconfirmedRecurringOccurrence(props.transaction))
</script>

<template>
  <Card :hoverable="true" :variant="pending ? 'pending' : 'default'">
    <CardContent class="flex flex-row items-center justify-between gap-2 p-3 font-sans">
      <div class="flex min-w-0 flex-row items-center gap-3">
        <template v-if="category">
          <CategoryTile :category="category.id" />
        </template>
        <div class="min-w-0">
          <div class="font-medium">
            {{ transaction.name }}
          </div>
          <div class="text-muted-foreground flex items-center font-sans text-sm">
            <span class="truncate">{{ [date, user?.name].filter(Boolean).join(' · ') }}</span>
            <template v-if="isRecurringOccurrence(transaction)">
              <Repeat2
                class="ml-1.5 shrink-0"
                :size="14"
                aria-label="Recurring transaction"
                role="img"
              />
              <Check
                v-if="transaction.confirmed === true"
                class="text-positive-typography ml-1.5 shrink-0"
                :size="14"
                aria-label="Confirmed occurrence"
                role="img"
              />
            </template>
            <StickyNote v-if="transaction.notes" class="ml-1.5 shrink-0" :size="14" />
          </div>
        </div>
      </div>
      <div class="shrink-0 text-right">
        <div class="font-medium tabular-nums" :class="income && 'text-positive-typography'">
          {{ income ? '+' : '' }}{{ formatBalance(transaction.amount, true) }}
        </div>
        <div
          v-if="pending"
          class="text-warning-typography flex items-center justify-end gap-1 text-xs font-medium"
        >
          <AlertCircle :size="14" aria-hidden="true" />
          Unconfirmed
        </div>
      </div>
    </CardContent>
  </Card>
</template>
