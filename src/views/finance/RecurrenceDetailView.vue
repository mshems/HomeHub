<script setup lang="ts">
import {
  Calendar,
  CalendarClock,
  CalendarX,
  ChevronRight,
  Pencil,
  Receipt,
  StickyNote
} from 'lucide-vue-next'
import { DateTime } from 'luxon'
import { computed, ref } from 'vue'

import BackLink from '@/components/finance/BackLink.vue'
import DetailAmount from '@/components/finance/DetailAmount.vue'
import DetailHeader from '@/components/finance/DetailHeader.vue'
import RecurrencePayments from '@/components/finance/RecurrencePayments.vue'
import PageContainer from '@/components/layout/PageContainer.vue'
import StatusMessage from '@/components/layout/StatusMessage.vue'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardFooter } from '@/components/ui/card'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger
} from '@/components/ui/dialog'
import CategoryIcon from '@/components/ui/icon/CategoryIcon.vue'
import { getCategory } from '@/composables/categories'
import { useMonthQuery } from '@/composables/monthQuery'
import { getRecurringTransaction, useEndRecurringTransaction } from '@/composables/recurrences'
import { getTransactionsList } from '@/composables/transactions'
import { balanceType, formatBalance, getTransactionAmount } from '@/lib/balance'
import { getRecurrencePayments, getYearlyAmount } from '@/lib/financeSummary'
import {
  getNextOccurrenceTimestamp,
  getRecurringTransactionRuleText,
  isRecurringTransactionActive
} from '@/lib/recurrences'

const props = defineProps<{ id: string }>()
const monthQuery = useMonthQuery()
const recurrence = getRecurringTransaction(() => props.id)
const { error: loadError, pending } = recurrence
const category = getCategory(() => recurrence.value?.category)
const endRecurrence = useEndRecurringTransaction()
const type = computed(() => (recurrence.value ? balanceType(recurrence.value.amount) : 'neutral'))
// A date with its label, which depends on whether it has passed.
const describeDate = (timestamp: number | undefined, past: string, future: string) => {
  if (timestamp === undefined) return undefined
  const date = DateTime.fromSeconds(timestamp)
  return `${date <= DateTime.now() ? past : future} ${date.toFormat('MMM d, yyyy')}`
}
const startDate = computed(() => describeDate(recurrence.value?.timestamp, 'Started', 'Starts'))
const endDate = computed(() => describeDate(recurrence.value?.endDate, 'Ended', 'Ends'))
const next = computed(() => {
  const timestamp = recurrence.value && getNextOccurrenceTimestamp(recurrence.value)
  return timestamp ? DateTime.fromSeconds(timestamp) : undefined
})
const yearly = computed(() => (recurrence.value ? getYearlyAmount(recurrence.value) : undefined))

const transactions = getTransactionsList()
const { pending: transactionsPending } = transactions
const payments = computed(() =>
  recurrence.value && !transactionsPending.value
    ? getRecurrencePayments(recurrence.value, transactions.value)
    : []
)
const total = computed(() =>
  payments.value.reduce((sum, { amount }) => sum + (getTransactionAmount(amount) ?? 0), 0)
)
const costs = computed(() => {
  const soFar = payments.value.length ? `${formatBalance(total.value, true, 0)} so far` : undefined
  if (yearly.value === undefined) return { label: soFar }
  return { label: `${formatBalance(yearly.value, true, 0)} a year`, detail: soFar }
})
const canEnd = computed(
  () =>
    recurrence.value &&
    (recurrence.value?.endDate === undefined ||
      recurrence.value.endDate > DateTime.now().toSeconds()) &&
    isRecurringTransactionActive(recurrence.value)
)
const schedule = computed(() =>
  recurrence.value ? getRecurringTransactionRuleText(recurrence.value) : undefined
)
const error = ref('')
const ending = ref(false)
const endDialogOpen = ref(false)

const onEnd = async () => {
  if (ending.value) return
  ending.value = true
  error.value = ''
  try {
    await endRecurrence(props.id)
    endDialogOpen.value = false
  } catch (reason) {
    error.value = reason instanceof Error ? reason.message : 'Unable to end recurring transaction'
  } finally {
    ending.value = false
  }
}
</script>

<template>
  <PageContainer>
    <div>
      <BackLink
        :to="{ name: 'recurrences', query: monthQuery }"
        label="Recurring"
        returns
        class="pb-4"
      />
      <DetailHeader v-if="recurrence" :title="recurrence.name" :category-id="category?.id" series />
    </div>

    <StatusMessage v-if="loadError" kind="error">
      {{ loadError.message || 'Unable to load recurring transaction' }}
    </StatusMessage>
    <StatusMessage v-else-if="pending" kind="loading">
      Loading recurring transaction...
    </StatusMessage>
    <StatusMessage v-else-if="!recurrence">
      Recurring transaction not found.
      <template #action>
        <Button variant="secondary" as-child>
          <RouterLink :to="{ name: 'recurrences' }">View recurring transactions</RouterLink>
        </Button>
      </template>
    </StatusMessage>

    <Card v-if="recurrence">
      <CardContent class="space-y-5 pt-6 text-base">
        <DetailAmount :type="type" :caption="schedule">
          {{ formatBalance(recurrence.amount, true) }}
        </DetailAmount>
        <div class="flex flex-wrap gap-2">
          <Button variant="warning" as-child>
            <RouterLink :to="{ name: 'recurrence-edit', params: { id: props.id } }">
              <Pencil :size="20" class="mr-2" aria-hidden="true" /> Edit
            </RouterLink>
          </Button>
        </div>
        <div v-if="next" class="flex items-center gap-3">
          <CalendarClock :size="20" />Next: {{ next.toFormat('MMM d, yyyy') }}
          <span class="text-muted-foreground ml-auto text-sm">
            {{ next.toRelativeCalendar({ unit: 'days' }) }}
          </span>
        </div>
        <div v-if="costs.label" class="flex items-center gap-3">
          <Receipt :size="20" />{{ costs.label }}
          <span v-if="costs.detail" class="text-muted-foreground ml-auto text-sm">
            {{ costs.detail }}
          </span>
        </div>
        <RouterLink
          v-if="category"
          :to="{ name: 'category-detail', params: { id: category.id }, query: monthQuery }"
          class="hover:text-accent-typography flex items-center gap-3 capitalize"
        >
          <CategoryIcon :category="category.id" size="20" />{{ category.name }}
          <ChevronRight :size="16" class="text-muted-foreground ml-auto" />
        </RouterLink>
        <div class="flex items-center gap-3"><Calendar :size="20" />{{ startDate }}</div>
        <div v-if="endDate" class="flex items-center gap-3">
          <CalendarX :size="20" />{{ endDate }}
        </div>
        <div v-if="recurrence.notes" class="flex flex-col">
          <div class="flex items-center gap-3">
            <StickyNote :size="20" />
            Notes
          </div>
          <div class="text-muted-foreground ml-8 font-serif text-base">
            {{ recurrence.notes }}
          </div>
        </div>
      </CardContent>
      <CardFooter class="flex justify-center">
        <Dialog v-if="canEnd" v-model:open="endDialogOpen">
          <DialogTrigger as-child>
            <Button variant="ghostdestructive">End Recurring Transaction</Button>
          </DialogTrigger>
          <DialogContent class="max-w-[300px] rounded-md border-none sm:max-w-[425px]">
            <DialogHeader>
              <DialogTitle>End Recurring Transaction</DialogTitle>
              <DialogDescription class="font-serif">
                This will end the recurrence now. Past occurrences will stay in your transactions;
                future occurrences will no longer appear.
              </DialogDescription>
            </DialogHeader>
            <p v-if="error" role="alert" class="text-negative-typography">{{ error }}</p>
            <DialogFooter class="gap-3">
              <DialogClose as-child>
                <Button type="button" variant="ghost" :disabled="ending">Cancel</Button>
              </DialogClose>
              <Button type="button" variant="destructive" :disabled="ending" @click="onEnd">
                {{ ending ? 'Ending...' : 'End Recurrence' }}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
        <p v-else class="text-muted-foreground">This recurring transaction has ended.</p>
      </CardFooter>
    </Card>

    <RecurrencePayments v-if="payments.length" :payments="payments.slice(0, 3)" />
  </PageContainer>
</template>
