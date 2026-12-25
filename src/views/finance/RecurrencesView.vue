<script setup lang="ts">
import { CircleAlert, LoaderCircle, Plus } from 'lucide-vue-next'
import { computed, unref } from 'vue'

import RecurrenceFilters from '@/components/finance/tx/RecurrenceFilters.vue'
import RecurrenceListItem from '@/components/finance/tx/RecurrenceListItem.vue'
import { Button } from '@/components/ui/button'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { getCategoriesList } from '@/composables/categories'
import { useFilters } from '@/composables/filters'
import { getRecurringTransactionList } from '@/composables/recurrences'
import { filterRecurringTransactions } from '@/lib/recurrences'

const recurrences = getRecurringTransactionList()
const { error, pending } = recurrences
const categories = getCategoriesList()
const filterContext = useFilters({ byRecurrenceStatus: { status: 'active' } })
const displayedRecurrences = computed(() =>
  filterRecurringTransactions(
    recurrences.value,
    unref(filterContext.filters.value.byRecurrenceStatus?.status) ?? 'active',
    undefined,
    unref(filterContext.filters.value.byCategory?.categories)
  )
)
</script>

<template>
  <div ref="containerEl" class="container flex max-w-[800px] flex-col gap-3 py-8">
    <div ref="contentEl" class="flex flex-col gap-3 overflow-hidden">
      <Button variant="accent" class="self-start" as-child>
        <RouterLink :to="{ name: 'transaction-edit', query: { recurring: '1' } }">
          <Plus class="mr-2 size-4" /> New Recurrence
        </RouterLink>
      </Button>
      <Card>
        <CardHeader class="font-title pb-4 text-xl font-semibold">
          <CardTitle>Recurring Transactions</CardTitle>
        </CardHeader>
        <CardContent class="flex flex-col gap-2 px-2">
          <RecurrenceFilters
            :filterContext="filterContext"
            :recurrences="recurrences"
            :categories="categories"
          />
          <p v-if="error" role="alert" class="text-negative-typography px-3 py-5">
            {{ error.message || 'Unable to load recurring transactions' }}
          </p>
          <div
            v-else-if="pending"
            class="text-muted-foreground mx-auto flex w-fit items-center justify-center rounded-md px-3 py-5"
          >
            <LoaderCircle :size="24" class="text-muted-foreground mr-2 animate-spin" />
            Loading recurring transactions...
          </div>
          <div
            v-else-if="!displayedRecurrences.length"
            class="text-muted-foreground mx-auto flex w-fit items-center justify-center rounded-md px-3 py-5"
          >
            <CircleAlert :size="18" class="text-warning-typography mr-2" />
            No recurring transactions found
          </div>
          <RouterLink
            v-for="recurrence in displayedRecurrences"
            :key="recurrence.id"
            :to="{ name: 'recurrence-detail', params: { id: recurrence.id } }"
            class="block"
          >
            <RecurrenceListItem :transaction="recurrence" />
          </RouterLink>
        </CardContent>
      </Card>
    </div>
  </div>
</template>
