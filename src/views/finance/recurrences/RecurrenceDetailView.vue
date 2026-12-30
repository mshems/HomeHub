<script setup lang="ts">
import { Calendar, CalendarClock, CalendarX, Pencil, Receipt, StickyNote } from 'lucide-vue-next'
import { DateTime } from 'luxon'
import { computed, ref } from 'vue'

import BackLink from '@/components/finance/BackLink.vue'
import DetailAmount from '@/components/finance/details/DetailAmount.vue'
import DetailHeader from '@/components/finance/details/DetailHeader.vue'
import DetailRow from '@/components/finance/details/DetailRow.vue'
import DetailSkeleton from '@/components/finance/details/DetailSkeleton.vue'
import RecurrencePayments from '@/components/finance/details/RecurrencePayments.vue'
import PageContainer from '@/components/layout/PageContainer.vue'
import StatusMessage from '@/components/layout/StatusMessage.vue'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardFooter } from '@/components/ui/card'
import { ConfirmDialogContent, Dialog, DialogClose, DialogTrigger } from '@/components/ui/dialog'
import CategoryIcon from '@/components/ui/icon/CategoryIcon.vue'
import { useCategory } from '@/composables/categories'
import { useRecurringTransaction, useEndRecurringTransaction } from '@/composables/recurrences'
import { useRecurrenceTransactions } from '@/composables/transactions'
import { balanceType, formatBalance, getTransactionAmount } from '@/lib/balance'
import { getRecurrencePayments, getYearlyAmount } from '@/lib/financeSummary'
import {
  getNextOccurrenceTimestamp,
  getRecurringTransactionRuleText,
  isRecurrenceReadable,
  isRecurringTransactionActive,
  recurringTransactionId
} from '@/lib/recurrences'

const props = defineProps<{ id: string }>()
const recurrence = useRecurringTransaction(() => props.id)
const { error: loadError, pending: recurrencePending } = recurrence
const category = useCategory(() => recurrence.value?.category)
const { pending: categoryPending } = category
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
// Never one that was confirmed or deleted, so it goes by its generated ID.
const nextLink = computed(() =>
  next.value
    ? {
        name: 'transaction-detail',
        params: { id: recurringTransactionId(props.id, next.value.toSeconds()) }
      }
    : undefined
)
const yearly = computed(() => (recurrence.value ? getYearlyAmount(recurrence.value) : undefined))

const { data: transactions, pending: transactionsPending } = useRecurrenceTransactions(props.id)
// The category and payments are waited for as well, so that the rows do not come one by one.
const pending = computed(
  () =>
    recurrencePending.value ||
    (!!recurrence.value && (categoryPending.value || transactionsPending.value))
)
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
const readable = computed(() => !recurrence.value || isRecurrenceReadable(recurrence.value))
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
      <BackLink :to="{ name: 'recurrences' }" label="Recurring" returns class="pb-4" />
      <DetailHeader
        v-if="recurrence || pending"
        :title="recurrence?.name ?? ''"
        :category-id="recurrence?.category"
        :loading="!recurrence"
        series
      />
    </div>

    <StatusMessage v-if="loadError" kind="error">
      {{ loadError.message || 'Unable to load recurring transaction' }}
    </StatusMessage>
    <DetailSkeleton v-else-if="pending" label="Loading recurring transaction..." :rows="4" />
    <StatusMessage v-else-if="!recurrence">
      Recurring transaction not found.
      <template #action>
        <Button variant="secondary" as-child>
          <RouterLink :to="{ name: 'recurrences' }">View recurring transactions</RouterLink>
        </Button>
      </template>
    </StatusMessage>

    <Card v-if="recurrence && !pending">
      <CardContent class="space-y-5 pt-6 text-base">
        <DetailAmount :type="type" :caption="schedule">
          {{ formatBalance(recurrence.amount, true) }}
        </DetailAmount>
        <p v-if="!readable" role="alert" class="text-negative-typography">
          The schedule of this recurring transaction cannot be read, so it is left out of your
          transactions and totals. Edit it to correct the schedule.
        </p>
        <div class="flex flex-wrap gap-2">
          <Button variant="warning" as-child>
            <RouterLink :to="{ name: 'recurrence-edit', params: { id: props.id } }">
              <Pencil :size="20" class="mr-2" aria-hidden="true" /> Edit
            </RouterLink>
          </Button>
        </div>
        <DetailRow v-if="next" :icon="CalendarClock" :to="nextLink">
          Next: {{ next.toFormat('MMM d, yyyy') }}
          <template #value>
            <span class="text-muted-foreground text-sm">
              {{ next.toRelativeCalendar({ unit: 'days' }) }}
            </span>
          </template>
        </DetailRow>
        <DetailRow v-if="costs.label" :icon="Receipt">
          {{ costs.label }}
          <template v-if="costs.detail" #value>
            <span class="text-muted-foreground text-sm">{{ costs.detail }}</span>
          </template>
        </DetailRow>
        <DetailRow v-if="category" :to="{ name: 'category-detail', params: { id: category.id } }">
          <template #icon><CategoryIcon :category="category.id" size="20" /></template>
          <span class="capitalize">{{ category.name }}</span>
        </DetailRow>
        <DetailRow :icon="Calendar">{{ startDate }}</DetailRow>
        <DetailRow v-if="endDate" :icon="CalendarX">{{ endDate }}</DetailRow>
        <DetailRow v-if="recurrence.notes" :icon="StickyNote">
          Notes
          <template #below>
            <p class="text-muted-foreground font-serif text-base">{{ recurrence.notes }}</p>
          </template>
        </DetailRow>
      </CardContent>
      <CardFooter class="flex justify-center">
        <Dialog v-if="canEnd" v-model:open="endDialogOpen">
          <DialogTrigger as-child>
            <Button variant="ghostdestructive">End Recurring Transaction</Button>
          </DialogTrigger>
          <ConfirmDialogContent
            title="End Recurring Transaction"
            message="This will end the recurrence now. Past occurrences will stay in your transactions; future occurrences will no longer appear."
          >
            <p v-if="error" role="alert" class="text-negative-typography">{{ error }}</p>
            <template #actions>
              <DialogClose as-child>
                <Button type="button" variant="ghost" :disabled="ending">Cancel</Button>
              </DialogClose>
              <Button type="button" variant="destructive" :disabled="ending" @click="onEnd">
                {{ ending ? 'Ending...' : 'End Recurrence' }}
              </Button>
            </template>
          </ConfirmDialogContent>
        </Dialog>
        <p v-else class="text-muted-foreground">This recurring transaction has ended.</p>
      </CardFooter>
    </Card>

    <RecurrencePayments v-if="payments.length && !pending" :payments="payments.slice(0, 3)" />
  </PageContainer>
</template>
