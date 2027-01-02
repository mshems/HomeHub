<script setup lang="ts">
import { Wallet, Repeat2 } from 'lucide-vue-next'
import { DateTime } from 'luxon'
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'

import BackLink from '@/components/finance/BackLink.vue'
import AmountField from '@/components/finance/form/AmountField.vue'
import CategorySelect from '@/components/finance/form/CategorySelect.vue'
import NameInput from '@/components/finance/form/NameInput.vue'
import RecurrenceFields from '@/components/finance/form/RecurrenceFields.vue'
import RepeatSection from '@/components/finance/form/RepeatSection.vue'
import TransactionFormCard from '@/components/finance/form/TransactionFormCard.vue'
import FormField from '@/components/form/FormField.vue'
import PageContainer from '@/components/layout/PageContainer.vue'
import DatePicker from '@/components/ui/date-picker/DatePicker.vue'
import UnsavedChangesDialog from '@/components/ui/dialog/UnsavedChangesDialog.vue'
import Textarea from '@/components/ui/textarea/Textarea.vue'
import { useCategoriesList } from '@/composables/categories'
import { useCredit } from '@/composables/credit'
import { transactionsPath, useNavigation, useUnsavedChanges } from '@/composables/navigation'
import {
  useRecurringTransaction,
  useCreateRecurringTransaction,
  useSaveRecurringOccurrence,
  useUpdateRecurringTransaction
} from '@/composables/recurrences'
import { useTransactionSuggestions } from '@/composables/suggestions'
import { useTransactionDetails, useTransactions } from '@/composables/transactions'
import { getTransactionAmount } from '@/lib/balance'
import type { ITransaction } from '@/lib/models'
import {
  buildRecurringTransaction,
  getRecurrenceEditorState,
  getRecurringTransactionEdit,
  isRecurringOccurrence,
  parseRecurringTransactionId,
  type RecurrenceSettings
} from '@/lib/recurrences'

const route = useRoute()

const id = typeof route.query.id === 'string' && route.query.id ? route.query.id : undefined
const recurrenceId =
  typeof route.params.id === 'string' && route.params.id ? route.params.id : undefined
const editingRecurrence = !!recurrenceId
const updating = !!id || editingRecurrence
const startsRecurring = !updating && route.query.recurring === '1'
const heading = editingRecurrence
  ? 'Edit Recurring Transaction'
  : updating
    ? 'Edit Transaction'
    : startsRecurring
      ? 'New Recurring Transaction'
      : 'New Transaction'
const pending = ref(false)
const loading = ref(updating)
const error = ref('')
const categories = useCategoriesList()

const DEFAULT_CATEGORY = 'other'
const data = ref<Omit<ITransaction, 'id' | 'amount'> & { amount: number }>({
  name: '',
  amount: 0,
  category: DEFAULT_CATEGORY,
  notes: '',
  // Not shown in the form: what is already saved keeps its payer.
  paid_by: 'joint-account',
  timestamp: DateTime.now().toSeconds()
})
const name = computed({
  get: () => data.value.name,
  set: (value) => (data.value.name = value)
})
const category = computed({
  get: () => data.value.category,
  set: (value) => (data.value.category = value)
})
const { credit, setCredit } = useCredit(category, DEFAULT_CATEGORY)
// What is already saved keeps its category, even if its name changes.
const suggestions = updating
  ? undefined
  : useTransactionSuggestions({
      name,
      category,
      credit,
      categories,
      defaultCategory: DEFAULT_CATEGORY
    })
const nameSuggestions = computed(() => suggestions?.names.value ?? [])
const categorySuggested = computed(() => !!suggestions?.isSuggested.value)
const chooseCategory = (value: string) => {
  if (suggestions) suggestions.chooseCategory(value)
  else category.value = value
}

const details = id ? useTransactionDetails(id) : undefined
const recurrenceDetails = recurrenceId ? useRecurringTransaction(recurrenceId) : undefined
// Decided by the route, not live data: if the occurrence is confirmed elsewhere while this form is
// open, saving through the occurrence still writes the parent reference.
const generated = !!id && !!parseRecurringTransactionId(id)
const occurrence = computed(
  () => generated || (!!details?.data.value && isRecurringOccurrence(details.data.value))
)
const saveRecurringOccurrence = useSaveRecurringOccurrence()
const createRecurringTransaction = useCreateRecurringTransaction()
const updateRecurringTransaction = useUpdateRecurringTransaction()
const { create, update } = useTransactions()
const recurrenceEnabled = ref(editingRecurrence || route.query.recurring === '1')
const recurrence = ref<RecurrenceSettings>({
  frequency: 'MONTHLY',
  interval: '1',
  weekdays: [],
  monthlyDay: 'date',
  end: 'never',
  until: '',
  count: ''
})
const customRecurrence = ref(false)
const customRule = ref('')
const startDate = computed(() =>
  DateTime.fromSeconds(data.value.timestamp).startOf('day').toSeconds()
)
const formState = () =>
  JSON.stringify([
    data.value,
    credit.value,
    recurrenceEnabled.value,
    recurrence.value,
    customRecurrence.value,
    customRule.value
  ])
const loadedState = ref(formState())
const onLoaded = () => {
  loadedState.value = formState()
  loading.value = false
}
const {
  open: confirmingLeave,
  answer: answerLeave,
  release
} = useUnsavedChanges(() => !loading.value && formState() !== loadedState.value)
const { exit } = useNavigation()

if (details) {
  details.promise
    .then((transaction) => {
      if (!transaction) throw new Error('Transaction not found')
      const amount = getTransactionAmount(transaction.amount)
      if (amount === undefined) throw new Error('Transaction amount is unavailable')
      credit.value = amount > 0
      data.value = {
        name: transaction.name,
        amount: Math.abs(amount),
        category: transaction.category,
        notes: transaction.notes ?? '',
        paid_by: transaction.paid_by ?? 'joint-account',
        timestamp: transaction.timestamp,
        ...(transaction.confirmed !== undefined ? { confirmed: transaction.confirmed } : {}),
        // Saving replaces the whole record, so the parent reference must be carried over.
        ...(transaction.recurrenceId !== undefined && transaction.occurrenceTimestamp !== undefined
          ? {
              recurrenceId: transaction.recurrenceId,
              occurrenceTimestamp: transaction.occurrenceTimestamp
            }
          : {})
      }
    })
    .catch((reason) => {
      error.value = reason instanceof Error ? reason.message : 'Unable to load transaction'
    })
    .finally(onLoaded)
}

if (recurrenceDetails) {
  recurrenceDetails.promise.value
    .then((transaction) => {
      if (!transaction) throw new Error('Recurring transaction not found')
      const amount = getTransactionAmount(transaction.amount)
      if (amount === undefined) throw new Error('Transaction amount is unavailable')
      credit.value = amount > 0
      data.value = {
        name: transaction.name,
        amount: Math.abs(amount),
        category: transaction.category,
        notes: transaction.notes ?? '',
        paid_by: transaction.paid_by ?? 'joint-account',
        timestamp: transaction.timestamp
      }
      const editor = getRecurrenceEditorState(transaction)
      recurrence.value = editor.settings
      customRecurrence.value = editor.custom
      customRule.value = transaction.rrule
    })
    .catch((reason) => {
      error.value =
        reason instanceof Error ? reason.message : 'Unable to load recurring transaction'
    })
    .finally(onLoaded)
}

const payload = computed(() => {
  const pl = { ...data.value }
  pl.amount = credit.value ? pl.amount : -pl.amount
  return pl
})

const onBack = () => {
  if (recurrenceId) {
    exit({ name: 'recurrence-detail', params: { id: recurrenceId } })
  } else if (id) {
    exit({ name: 'transaction-detail', params: { id } })
  } else {
    exit(recurrenceEnabled.value ? { name: 'recurrences' } : transactionsPath())
  }
}

// Writes the form, then reports how to leave it.
const save = async () => {
  if (recurrenceId && recurrenceDetails?.value) {
    const transaction = getRecurringTransactionEdit(
      recurrenceDetails.value,
      payload.value,
      recurrence.value,
      customRecurrence.value ? customRule.value : undefined
    )
    await updateRecurringTransaction(recurrenceId, transaction)
    return () =>
      exit({ name: 'recurrence-detail', params: { id: recurrenceId } }, { consume: true })
  }
  if (recurrenceEnabled.value && !occurrence.value) {
    const createdId = await createRecurringTransaction(
      buildRecurringTransaction(
        payload.value,
        recurrence.value,
        customRecurrence.value ? customRule.value : undefined
      ),
      id
    )
    // Converting a transaction removes it, so its detail page is swapped for the recurrence.
    return () =>
      id
        ? exit(
            { name: 'recurrence-detail', params: { id: createdId } },
            { consume: true, replacing: { name: 'transaction-detail', params: { id } } }
          )
        : exit({ name: 'recurrences' }, { consume: true })
  }
  if (!id) {
    const date = DateTime.fromSeconds(payload.value.timestamp)
    await create(payload.value)
    return () => exit(transactionsPath(date), { consume: true })
  }
  let transactionId: string
  if (generated) {
    transactionId = await saveRecurringOccurrence(id, payload.value)
  } else {
    transactionId = details?.data.value?.id ?? id
    await update(transactionId, payload.value)
  }
  return () =>
    exit(
      { name: 'transaction-detail', params: { id: transactionId } },
      { consume: true, replacing: { name: 'transaction-detail', params: { id } } }
    )
}

const onSave = async () => {
  if (pending.value || loading.value) return
  pending.value = true
  error.value = ''
  try {
    const leave = await save()
    release()
    await leave()
  } catch (reason) {
    error.value = reason instanceof Error ? reason.message : 'Unable to save transaction'
  } finally {
    pending.value = false
  }
}

// Where the back link leads if the form was opened directly.
const parent = computed(() => {
  if (recurrenceId) {
    return {
      label: 'Series',
      to: { name: 'recurrence-detail', params: { id: recurrenceId } }
    }
  }
  if (id) return { label: 'Transaction', to: { name: 'transaction-detail', params: { id } } }
  return startsRecurring
    ? { label: 'Recurring', to: { name: 'recurrences' } }
    : { label: 'Transactions', to: transactionsPath() }
})
</script>

<template>
  <PageContainer>
    <BackLink :to="parent.to" :label="parent.label" returns replace />
    <UnsavedChangesDialog :open="confirmingLeave" @answer="answerLeave" />
    <TransactionFormCard
      :title="heading"
      :icon="editingRecurrence || startsRecurring ? Repeat2 : Wallet"
      :error="error"
      :loading="loading && 'Loading transaction...'"
      :skeleton="['h-28', 'h-11', 'h-11', 'h-10', 'h-16', 'h-12']"
      :saving="pending"
      :disabled="updating && !details?.data.value && !recurrenceDetails"
      @submit="onSave"
      @cancel="onBack"
    >
      <template v-if="generated" #description>
        <p class="text-muted-foreground text-sm">
          This occurrence will be saved as a standalone transaction.
        </p>
      </template>
      <div class="grid gap-5 md:grid-cols-2 md:gap-x-7">
        <div class="min-w-0 space-y-5">
          <AmountField v-model:amount="data.amount" :credit="credit" @credit="setCredit" />
          <FormField label="Label" for="name">
            <NameInput id="name" v-model="name" :suggestions="nameSuggestions" required />
          </FormField>
          <FormField label="Category" for="category">
            <CategorySelect
              id="category"
              :model-value="category"
              :categories="categories"
              @update:model-value="chooseCategory"
            />
            <p v-if="categorySuggested" class="text-muted-foreground text-sm">
              Suggested from the label
            </p>
          </FormField>
        </div>
        <div class="min-w-0 space-y-5">
          <FormField label="Date" for="transaction-date">
            <DatePicker id="transaction-date" v-model:timestamp="data.timestamp" />
          </FormField>
          <FormField label="Notes" for="notes">
            <Textarea id="notes" v-model="data.notes" />
          </FormField>
          <RepeatSection v-if="!occurrence" v-model="recurrenceEnabled" :always="editingRecurrence">
            <p v-if="editingRecurrence" class="text-muted-foreground text-sm">
              Changes apply to all generated occurrences, without adding any before today.
              Standalone transactions are not affected.
            </p>
            <p v-else-if="updating" class="text-muted-foreground text-sm">
              Saving will convert this transaction into a recurring transaction.
            </p>
            <RecurrenceFields
              v-model="recurrence"
              v-model:custom="customRecurrence"
              v-model:rule="customRule"
              :startDate="startDate"
            />
          </RepeatSection>
        </div>
      </div>
    </TransactionFormCard>
  </PageContainer>
</template>
