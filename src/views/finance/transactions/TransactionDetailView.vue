<script setup lang="ts">
import { AlertCircle, Calendar, Check, Pencil, Repeat2, StickyNote } from 'lucide-vue-next'
import { DateTime } from 'luxon'
import { computed, ref } from 'vue'

import BackLink from '@/components/finance/BackLink.vue'
import BudgetBar from '@/components/finance/budgets/BudgetBar.vue'
import DetailAmount from '@/components/finance/details/DetailAmount.vue'
import DetailHeader from '@/components/finance/details/DetailHeader.vue'
import DetailRow from '@/components/finance/details/DetailRow.vue'
import DetailSkeleton from '@/components/finance/details/DetailSkeleton.vue'
import PageContainer from '@/components/layout/PageContainer.vue'
import StatusMessage from '@/components/layout/StatusMessage.vue'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardFooter } from '@/components/ui/card'
import DeleteDialog from '@/components/ui/dialog/DeleteDialog.vue'
import CategoryIcon from '@/components/ui/icon/CategoryIcon.vue'
import { useCategoryBudgets } from '@/composables/budgets'
import { transactionsPath, useNavigation } from '@/composables/navigation'
import {
  useRecurringTransaction,
  useConfirmRecurringOccurrence,
  useDeleteRecurringOccurrence,
  useDeleteStandaloneOccurrence,
  useUnconfirmRecurringOccurrence
} from '@/composables/recurrences'
import {
  useTransactionsInWindow,
  useTransactionDetails,
  useTransactions
} from '@/composables/transactions'
import { formatBalance, getTransactionAmount } from '@/lib/balance'
import { getCategoryStats, isSpendingCategory } from '@/lib/budgets'
import {
  getOccurrenceReferences,
  getRecurringTransactionRuleText,
  parseRecurringTransactionId
} from '@/lib/recurrences'

const { exit, swap } = useNavigation()
const props = defineProps({
  id: {
    type: [String],
    required: true
  }
})
const {
  data: tx,
  date,
  dateTime,
  category,
  type,
  generated,
  recurring,
  promise
} = useTransactionDetails(props.id)
const loaded = ref(false)
const onLoaded = () => {
  loaded.value = true
}
promise.then(onLoaded, onLoaded)
// The recurrence this occurrence came from. Ambiguous legacy IDs get no link.
const seriesId = computed(() => {
  if (!tx.value) return undefined
  const occurrence = parseRecurringTransactionId(tx.value.id)
  if (occurrence) return occurrence.recurrenceId
  const references = getOccurrenceReferences(tx.value)
  return references.length === 1 ? references[0].recurrenceId : undefined
})
const series = useRecurringTransaction(seriesId)
const { pending: seriesPending } = series
const schedule = computed(() =>
  series.value ? getRecurringTransactionRuleText(series.value) : undefined
)

// The category's budget in the transaction's month. Only spending has a limit to budget.
const month = computed(() => dateTime.value ?? DateTime.now())
const { data: transactions, pending: transactionsPending } = useTransactionsInWindow(
  computed(() => month.value.startOf('month')),
  computed(() => month.value.endOf('month'))
)
const { budgets, pending: budgetsPending } = useCategoryBudgets()
const budget = computed(() => {
  const id = category.value?.id
  if (!id || !isSpendingCategory(id) || transactionsPending.value || budgetsPending.value) {
    return undefined
  }
  const amount = getTransactionAmount(budgets.value.find((budget) => budget.id === id)?.amount)
  if (!amount) return undefined
  return { amount, spent: getCategoryStats(transactions.value, id, month.value, 1).spent }
})
// Its category, schedule and budget are waited for as well, so that the rows do not come one by one.
const { pending: categoryPending } = category
const pending = computed(
  () =>
    !loaded.value ||
    (!!tx.value &&
      (categoryPending.value ||
        seriesPending.value ||
        transactionsPending.value ||
        budgetsPending.value))
)
// What this transaction adds to that spending; money spent is negative.
const share = computed(() => -(getTransactionAmount(tx.value?.amount) ?? 0))
const money = (amount: number) => formatBalance(amount, true, 0)

const { remove } = useTransactions()
const confirmRecurringOccurrence = useConfirmRecurringOccurrence()
const deleteRecurringOccurrence = useDeleteRecurringOccurrence()
const deleteStandaloneOccurrence = useDeleteStandaloneOccurrence()
const unconfirmRecurringOccurrence = useUnconfirmRecurringOccurrence()
const standaloneOccurrence = computed(() => recurring.value && !generated.value)
const confirming = ref(false)
const deleting = ref(false)
const unconfirming = ref(false)
const error = ref('')

const onConfirm = async () => {
  if (!tx.value || confirming.value) return
  confirming.value = true
  error.value = ''
  try {
    const transactionId = await confirmRecurringOccurrence(tx.value.id)
    await swap({ name: 'transaction-detail', params: { id: transactionId } })
  } catch (reason) {
    error.value = reason instanceof Error ? reason.message : 'Unable to confirm occurrence'
  } finally {
    confirming.value = false
  }
}

const onUnconfirm = async () => {
  if (!tx.value || unconfirming.value) return
  unconfirming.value = true
  error.value = ''
  try {
    const transactionId = await unconfirmRecurringOccurrence(tx.value.id)
    await swap({ name: 'transaction-detail', params: { id: transactionId } })
  } catch (reason) {
    error.value = reason instanceof Error ? reason.message : 'Unable to unconfirm occurrence'
  } finally {
    unconfirming.value = false
  }
}

const onDelete = async () => {
  if (!tx.value || deleting.value) return
  deleting.value = true
  error.value = ''
  // Read before deleting, which clears the record.
  const list = transactionsPath(dateTime.value)
  try {
    if (generated.value) await deleteRecurringOccurrence(tx.value.id)
    else if (standaloneOccurrence.value) await deleteStandaloneOccurrence(tx.value)
    else await remove(tx.value.id)
    await exit(list, { consume: true })
  } catch (reason) {
    error.value = reason instanceof Error ? reason.message : 'Unable to delete transaction'
  } finally {
    deleting.value = false
  }
}
</script>
<template>
  <PageContainer>
    <div>
      <BackLink :to="transactionsPath(dateTime)" label="Transactions" returns class="pb-4" />
      <DetailHeader
        v-if="tx || pending"
        :title="tx?.name ?? ''"
        :category-id="tx?.category"
        :loading="!tx"
      />
    </div>

    <DetailSkeleton v-if="pending" label="Loading transaction..." :rows="1" />

    <Card v-else-if="tx">
      <CardContent class="space-y-5 pt-6 text-base">
        <DetailAmount :type="type" :caption="date">
          {{ formatBalance(tx.amount, true) }}
        </DetailAmount>
        <p v-if="error" role="alert" class="text-negative-typography">{{ error }}</p>
        <div class="flex flex-wrap gap-2">
          <Button
            variant="warning"
            as-child
            :class="(confirming || unconfirming || deleting) && 'pointer-events-none opacity-30'"
          >
            <RouterLink :to="{ name: 'transaction-edit', query: { id: tx.id } }">
              <Pencil :size="20" class="mr-2" aria-hidden="true" /> Edit
            </RouterLink>
          </Button>
          <Button
            v-if="generated && tx.confirmed === false"
            variant="positive"
            :disabled="confirming || unconfirming || deleting"
            @click="onConfirm"
          >
            <Check :size="20" class="mr-2" aria-hidden="true" />
            {{ confirming ? 'Confirming...' : 'Confirm' }}
          </Button>
          <DeleteDialog
            v-if="standaloneOccurrence"
            title="Unconfirm Occurrence"
            message="This will delete the standalone transaction, including any edits, and restore the original recurring occurrence."
            action="Unconfirm"
            @delete="onUnconfirm"
          >
            <Button variant="outline" :disabled="confirming || unconfirming || deleting">
              {{ unconfirming ? 'Unconfirming...' : 'Unconfirm' }}
            </Button>
          </DeleteDialog>
        </div>
        <DetailRow
          v-if="generated && tx.confirmed === false"
          :icon="AlertCircle"
          icon-class="text-warning-typography"
        >
          Unconfirmed
        </DetailRow>
        <DetailRow v-if="tx.confirmed === true" :icon="Check" icon-class="text-positive-typography">
          Confirmed
        </DetailRow>
        <DetailRow
          v-if="recurring && seriesId"
          :icon="Calendar"
          :to="{ name: 'recurrence-detail', params: { id: seriesId } }"
        >
          <span class="inline-block first-letter:uppercase">
            {{ schedule ?? 'Recurring Transaction' }}
          </span>
        </DetailRow>
        <DetailRow v-else-if="recurring" :icon="Repeat2">Recurring Transaction</DetailRow>
        <DetailRow
          v-if="category"
          :to="{
            name: 'category-detail',
            params: { id: category.id },
            query: { m: dateTime?.month, y: dateTime?.year }
          }"
          chevron-last
        >
          <template #icon><CategoryIcon :category="category.id" size="20" /></template>
          <span class="capitalize">{{ category.name }}</span>
          <template v-if="budget" #value>
            <span class="text-muted-foreground text-sm tabular-nums">
              {{ money(budget.spent) }} of {{ money(budget.amount) }}
            </span>
          </template>
          <template v-if="budget" #below>
            <BudgetBar
              :category="category.id"
              :label="category.name"
              :spent="budget.spent"
              :budget="budget.amount"
              :highlight="share"
              class="mt-2"
            />
          </template>
        </DetailRow>
        <DetailRow v-if="tx.notes" :icon="StickyNote">
          Notes
          <template #below>
            <p class="text-muted-foreground font-serif text-base">{{ tx.notes }}</p>
          </template>
        </DetailRow>
      </CardContent>
      <CardFooter class="flex justify-center">
        <DeleteDialog
          :title="recurring ? 'Delete Occurrence' : 'Delete Transaction'"
          :message="
            recurring
              ? 'This will delete only this occurrence. Other occurrences will stay unchanged. This cannot be undone.'
              : 'Are you sure you want to delete this transaction? This cannot be undone.'
          "
          action="Delete"
          @delete="onDelete"
        >
          <Button variant="ghostdestructive" :disabled="confirming || unconfirming || deleting">
            {{ recurring ? 'Delete Occurrence' : 'Delete Transaction' }}
          </Button>
        </DeleteDialog>
      </CardFooter>
    </Card>

    <StatusMessage v-else-if="!deleting">
      Transaction not found.
      <template #action>
        <Button variant="secondary" as-child>
          <RouterLink :to="{ name: 'transactions-list' }">View transactions</RouterLink>
        </Button>
      </template>
    </StatusMessage>
  </PageContainer>
</template>
