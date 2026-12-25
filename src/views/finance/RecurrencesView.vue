<script setup lang="ts">
import RecurrenceListItem from '@/components/finance/tx/RecurrenceListItem.vue'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { getRecurringTransactionList } from '@/composables/transactions'

const recurrences = getRecurringTransactionList()
</script>

<template>
  <div ref="containerEl" class="container flex max-w-[800px] flex-col gap-3 py-8">
    <div ref="contentEl" class="flex flex-col gap-3 overflow-hidden">
      <!-- Recurrences -->
      <!-- {{ recurrences }} -->
      <Card>
        <CardHeader class="font-title pb-2 text-xl font-semibold">
          <CardTitle>Recurring Transactions</CardTitle>
        </CardHeader>
        <CardContent class="flex flex-col gap-2 px-2">
          <RecurrenceListItem
            v-for="recurrence in recurrences"
            :key="recurrence.id"
            :transaction="recurrence"
          />
        </CardContent>
      </Card>
    </div>
  </div>
</template>
