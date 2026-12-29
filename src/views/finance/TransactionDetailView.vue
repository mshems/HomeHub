<script setup lang="ts">
import { AlertCircle, Check, ChevronRight, Pencil, Repeat2, StickyNote } from 'lucide-vue-next'
import { DateTime } from 'luxon'
import { computed, ref } from 'vue'

import BackLink from '@/components/finance/BackLink.vue'
import BudgetBar from '@/components/finance/BudgetBar.vue'
import DetailAmount from '@/components/finance/DetailAmount.vue'
import DetailHeader from '@/components/finance/DetailHeader.vue'
import PageContainer from '@/components/layout/PageContainer.vue'
import StatusMessage from '@/components/layout/StatusMessage.vue'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardFooter } from '@/components/ui/card'
import DeleteDialog from '@/components/ui/dialog/DeleteDialog.vue'
import CategoryIcon from '@/components/ui/icon/CategoryIcon.vue'
import { useCategoryBudgets } from '@/composables/budgets'
import { transactionsPath, useNavigation } from '@/composables/navigation'
import {
  getRecurringTransaction,
  useConfirmRecurringOccurrence,
  useDeleteRecurringOccurrence,
  useDeleteStandaloneOccurrence,
  useUnconfirmRecurringOccurrence
} from '@/composables/recurrences'
import {
  getTransactionsInWindow,
  useTransactionDetails,
  useTransactions
} from '@/composables/transactions'
import { formatBalance, getTransactionAmount } from '@/lib/balance'
import { getCategoryStats } from '@/lib/budgets'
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
const series = getRecurringTransaction(seriesId)
const schedule = computed(() =>
  series.value ? getRecurringTransactionRuleText(series.value) : undefined
)

// The category's budget in the transaction's month. Income has no limit to budget.
const month = computed(() => dateTime.value ?? DateTime.now())
const { data: transactions, pending: transactionsPending } = getTransactionsInWindow(
  computed(() => month.value.startOf('month')),
  computed(() => month.value.endOf('month'))
)
const { budgets, pending: budgetsPending } = useCategoryBudgets()
const budget = computed(() => {
  const id = category.value?.id
  if (!id || id === 'income' || transactionsPending.value || budgetsPending.value) return undefined
  const amount = getTransactionAmount(budgets.value.find((budget) => budget.id === id)?.amount)
  if (!amount) return undefined
  return { amount, spent: getCategoryStats(transactions.value, id, month.value, 1).spent }
})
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
    <BackLink :to="transactionsPath(dateTime)" label="Transactions" returns />

    <DetailHeader v-if="tx" :title="tx.name" :category-id="category?.id">
      <Button
        variant="warning"
        as-child
        :class="(confirming || unconfirming || deleting) && 'pointer-events-none opacity-30'"
      >
        <RouterLink :to="{ name: 'transaction-edit', query: { id: tx.id } }">
          <Pencil :size="20" class="mr-2" /> Edit
        </RouterLink>
      </Button>
    </DetailHeader>

    <Card v-if="tx">
      <CardContent class="space-y-5 pt-6 text-base">
        <DetailAmount :type="type" :caption="date">
          {{ formatBalance(tx.amount, true) }}
        </DetailAmount>
        <p v-if="error" role="alert" class="text-negative-typography">{{ error }}</p>
        <div v-if="generated && tx.confirmed === false" class="flex flex-wrap gap-2">
          <div
            class="bg-warning/25 text-warning-foreground flex min-h-10 grow-999 items-center gap-3 rounded-md px-3 font-medium"
          >
            <AlertCircle :size="20" aria-hidden="true" />Unconfirmed
          </div>
          <Button
            variant="positive"
            class="grow"
            :disabled="confirming || unconfirming || deleting"
            @click="onConfirm"
          >
            <Check :size="20" class="mr-2" />
            {{ confirming ? 'Confirming...' : 'Confirm' }}
          </Button>
        </div>
        <div v-if="standaloneOccurrence" class="flex flex-wrap gap-2">
          <div
            v-if="tx.confirmed === true"
            class="bg-positive/25 text-positive-typography flex min-h-10 grow-999 items-center gap-3 rounded-md px-3 font-medium"
          >
            <Check :size="20" aria-hidden="true" />Confirmed
          </div>
          <DeleteDialog
            title="Unconfirm Occurrence"
            message="This will delete the standalone transaction, including any edits, and restore the original recurring occurrence."
            action="Unconfirm"
            @delete="onUnconfirm"
          >
            <Button
              variant="outline"
              class="grow"
              :disabled="confirming || unconfirming || deleting"
            >
              {{ unconfirming ? 'Unconfirming...' : 'Unconfirm' }}
            </Button>
          </DeleteDialog>
        </div>
        <RouterLink
          v-if="recurring && seriesId"
          :to="{
            name: 'recurrence-detail',
            params: { id: seriesId },
            query: { m: dateTime?.month, y: dateTime?.year }
          }"
          class="hover:text-accent-typography flex items-center gap-3"
        >
          <Repeat2 :size="20" class="shrink-0" />
          <span class="inline-block first-letter:uppercase">
            {{ schedule ?? 'Recurring Transaction' }}
          </span>
          <ChevronRight :size="16" class="text-muted-foreground ml-auto shrink-0" />
        </RouterLink>
        <div v-else-if="recurring" class="flex items-center gap-3">
          <Repeat2 :size="20" />Recurring Transaction
        </div>
        <RouterLink
          v-if="category"
          :to="{
            name: 'category-detail',
            params: { id: category.id },
            query: { m: dateTime?.month, y: dateTime?.year }
          }"
          class="hover:text-accent-typography block"
        >
          <span class="flex items-center gap-3">
            <CategoryIcon :category="category.id" size="20" />
            <span class="capitalize">{{ category.name }}</span>
            <span v-if="budget" class="text-muted-foreground ml-auto text-sm tabular-nums">
              {{ money(budget.spent) }} of {{ money(budget.amount) }}
            </span>
            <ChevronRight
              :size="16"
              class="text-muted-foreground shrink-0"
              :class="!budget && 'ml-auto'"
            />
          </span>
          <BudgetBar
            v-if="budget"
            :label="category.name"
            :spent="budget.spent"
            :budget="budget.amount"
            class="mt-2 ml-8"
          />
        </RouterLink>
        <div v-if="tx.notes" class="flex flex-col">
          <div class="flex items-center gap-3">
            <StickyNote :size="20" />
            Notes
          </div>
          <div class="text-muted-foreground ml-8 font-serif text-base">
            {{ tx.notes }}
          </div>
        </div>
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

    <StatusMessage v-else-if="!loaded" kind="loading">Loading transaction...</StatusMessage>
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
