<script setup lang="ts">
import { Check } from 'lucide-vue-next'
import { DateTime } from 'luxon'
import { computed, ref } from 'vue'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import CategoryIcon from '@/components/ui/icon/CategoryIcon.vue'
import { useConfirmRecurringOccurrence } from '@/composables/recurrences'
import { formatBalance } from '@/lib/balance'
import type { ITransaction } from '@/lib/models'
import { isUnconfirmedRecurringOccurrence } from '@/lib/recurrences'

const DAYS = 30
const SHOWN = 5

const props = defineProps<{ transactions: ITransaction[] }>()

// Due in the last month, oldest first.
const due = computed(() => {
  const now = DateTime.now()
  const since = now.minus({ days: DAYS }).startOf('day').toSeconds()
  return props.transactions
    .filter(
      (transaction) =>
        transaction.timestamp >= since &&
        transaction.timestamp <= now.toSeconds() &&
        isUnconfirmedRecurringOccurrence(transaction)
    )
    .sort((a, b) => a.timestamp - b.timestamp)
})

const confirm = useConfirmRecurringOccurrence()
const confirming = ref<string>()
const error = ref('')

const onConfirm = async (id: string) => {
  if (confirming.value) return
  confirming.value = id
  error.value = ''
  try {
    await confirm(id)
  } catch (reason) {
    error.value = reason instanceof Error ? reason.message : 'Unable to confirm occurrence'
  } finally {
    confirming.value = undefined
  }
}
</script>

<template>
  <Card v-if="due.length" class="border-warning-typography/40 border">
    <CardHeader class="pb-3">
      <CardTitle>{{ due.length }} to confirm</CardTitle>
    </CardHeader>
    <CardContent class="font-title flex flex-col gap-1">
      <p v-if="error" role="alert" class="text-negative-typography text-sm">{{ error }}</p>
      <div
        v-for="transaction in due.slice(0, SHOWN)"
        :key="transaction.id"
        class="flex items-center gap-3"
      >
        <RouterLink
          :to="{ name: 'transaction-detail', params: { id: transaction.id } }"
          class="hover:bg-foreground/5 focus-visible:ring-ring flex min-w-0 grow items-center gap-3 rounded-md py-1.5 focus-visible:ring-2 focus-visible:outline-hidden"
        >
          <CategoryIcon :category="transaction.category" class="size-5 shrink-0" />
          <span class="min-w-0 grow">
            <span class="block truncate text-sm font-medium">{{ transaction.name }}</span>
            <span class="text-muted-foreground block text-xs">
              {{ DateTime.fromSeconds(transaction.timestamp).toFormat('LLL d') }}
            </span>
          </span>
          <span class="text-sm font-medium tabular-nums">
            {{ formatBalance(transaction.amount, true) }}
          </span>
        </RouterLink>
        <Button
          variant="positive"
          size="sm"
          :disabled="!!confirming"
          :aria-label="`Confirm ${transaction.name}`"
          @click="onConfirm(transaction.id)"
        >
          <Check class="size-4 sm:mr-1" />
          <span class="hidden sm:inline">
            {{ confirming === transaction.id ? 'Confirming...' : 'Confirm' }}
          </span>
        </Button>
      </div>
      <p v-if="due.length > SHOWN" class="text-muted-foreground text-sm">
        {{ due.length - SHOWN }} more after these
      </p>
    </CardContent>
  </Card>
</template>
