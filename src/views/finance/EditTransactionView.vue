<script setup lang="ts">
import { TagIcon, Wallet, LoaderCircle, Repeat2 } from 'lucide-vue-next'
import { DateTime } from 'luxon'
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import PageContainer from '@/components/layout/PageContainer.vue'
import StatusMessage from '@/components/layout/StatusMessage.vue'
import AutoBreadcrumbs from '@/components/ui/breadcrumb/AutoBreadcrumbs.vue'
import Button from '@/components/ui/button/Button.vue'
import { Card, CardHeader, CardContent } from '@/components/ui/card/'
import DatePicker from '@/components/ui/date-picker/DatePicker.vue'
import UnsavedChangesDialog from '@/components/ui/dialog/UnsavedChangesDialog.vue'
import CategoryIcon from '@/components/ui/icon/CategoryIcon.vue'
import { Input, InputWithIcon } from '@/components/ui/input'
import Label from '@/components/ui/label/Label.vue'
import MoneyInput from '@/components/ui/money-input/MoneyInput.vue'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import Textarea from '@/components/ui/textarea/Textarea.vue'
import { getCategoriesList } from '@/composables/categories'
import { transactionsPath, useNavigation, useUnsavedChanges } from '@/composables/navigation'
import {
  getRecurringTransaction,
  useCreateRecurringTransaction,
  useSaveRecurringOccurrence,
  useUpdateRecurringTransaction
} from '@/composables/recurrences'
import { useTransactionDetails, useTransactions } from '@/composables/transactions'
import { getUsersList } from '@/composables/users'
import { getTransactionAmount } from '@/lib/balance'
import type { ITransaction } from '@/lib/models'
import {
  buildRecurringTransaction,
  getRecurrenceEditorState,
  getRecurringTransactionEdit,
  isRecurringOccurrence,
  parseRecurringTransactionId,
  recurrenceWeekdays,
  type RecurrenceSettings,
  type RecurrenceWeekday
} from '@/lib/recurrences'

const route = useRoute()
const router = useRouter()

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
const categories = getCategoriesList()
const categoryData = computed(() => Object.fromEntries(categories.value.map((c) => [c.id, c])))

const users = getUsersList()
const userData = computed(() => Object.fromEntries(users.value.map((u) => [u.id, u])))

const credit = ref(false)
const data = ref<Omit<ITransaction, 'id' | 'amount'> & { amount: number }>({
  name: '',
  amount: 0,
  category: 'other',
  notes: '',
  paid_by: 'joint-account',
  timestamp: DateTime.now().toSeconds()
})

const details = id ? useTransactionDetails(id) : undefined
const recurrenceDetails = recurrenceId ? getRecurringTransaction(recurrenceId) : undefined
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
const toggleWeekday = (day: RecurrenceWeekday) => {
  const days = recurrence.value.weekdays
  recurrence.value.weekdays = days.includes(day)
    ? days.filter((value) => value !== day)
    : [...days, day]
}
const startDate = computed(() =>
  DateTime.fromSeconds(data.value.timestamp).startOf('day').toSeconds()
)
const recurrenceUntil = computed({
  get: () =>
    recurrence.value.until ? DateTime.fromISO(recurrence.value.until).toSeconds() : undefined,
  set: (timestamp: number | undefined) => {
    recurrence.value.until =
      timestamp !== undefined ? (DateTime.fromSeconds(timestamp).toISODate() ?? '') : ''
  }
})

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
      buildRecurringTransaction(payload.value, recurrence.value),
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

const breadcrumbs = computed(() => {
  if (recurrenceId) {
    return {
      Recurring: '/finance/recurrences',
      [recurrenceDetails?.value?.name || 'Details']: router.resolve({
        name: 'recurrence-detail',
        params: { id: recurrenceId }
      }).href
    }
  }
  if (!id) {
    return startsRecurring
      ? { Recurring: '/finance/recurrences' }
      : { Transactions: transactionsPath() }
  }
  const date = details?.dateTime.value ?? DateTime.fromSeconds(data.value.timestamp)
  return {
    Transactions: transactionsPath(date),
    [details?.data.value?.name || 'Details']: router.resolve({
      name: 'transaction-detail',
      params: { id }
    }).href
  }
})
</script>

<template>
  <PageContainer>
    <AutoBreadcrumbs :page="updating ? 'Edit' : 'New'" :items="breadcrumbs" replace />
    <UnsavedChangesDialog :open="confirmingLeave" @answer="answerLeave" />
    <Card>
      <CardHeader>
        <h1 class="font-title flex items-center gap-3 text-2xl font-semibold">
          <Repeat2 v-if="editingRecurrence || startsRecurring" class="h-8 w-8" />
          <Wallet v-else class="h-8 w-8" />
          {{ heading }}
        </h1>
        <p v-if="generated" class="text-muted-foreground text-sm">
          This occurrence will be saved as a standalone transaction.
        </p>
      </CardHeader>
      <CardContent>
        <p v-if="error" role="alert" class="text-negative-typography mb-3">{{ error }}</p>
        <StatusMessage v-if="loading" kind="loading">Loading transaction...</StatusMessage>
        <form v-else @submit.prevent="onSave" class="space-y-5">
          <div class="flex flex-col space-y-2">
            <Label for="amount">Amount</Label>
            <div className="flex items-center  sm:gap-3 sm:flex-nowrap flex-wrap">
              <MoneyInput
                v-model:amount="data.amount"
                :class="`mb-3 shrink sm:mb-0 ${credit ? 'text-positive-typography' : 'text-negative-typography'}`"
              />
              <div class="flex w-full gap-3 sm:w-auto">
                <Button
                  class="w-1/2 sm:w-auto"
                  type="button"
                  :variant="credit ? 'secondary' : 'negative'"
                  @click="credit = false"
                >
                  Expense
                </Button>
                <Button
                  class="w-1/2 sm:w-auto"
                  type="button"
                  :variant="credit ? 'positive' : 'secondary'"
                  @click="
                    () => {
                      credit = true
                      data.category = 'income'
                    }
                  "
                >
                  Income
                </Button>
              </div>
            </div>
          </div>
          <div class="flex flex-col space-y-2">
            <Label for="name">Label</Label>
            <InputWithIcon id="name" v-model="data.name" required>
              <TagIcon class="h-4 w-4" />
            </InputWithIcon>
          </div>
          <div class="flex flex-col space-y-2">
            <Label for="category">Category</Label>
            <Select id="category" v-model="data.category" required>
              <SelectTrigger>
                <template v-if="data.category">
                  <div class="flex items-center gap-5">
                    <CategoryIcon :category="data.category" class="size-5" />
                    <span class="capitalize">{{ categoryData[data.category]?.name }}</span>
                  </div>
                </template>
                <span class="text-muted-foreground" v-else>Select a category</span>
              </SelectTrigger>
              <SelectContent position="popper">
                <SelectItem v-for="c in categories" :key="c.id" :value="c.id">
                  <div class="flex items-center gap-5">
                    <CategoryIcon :category="c.id" class="size-5" />
                    <span class="capitalize">{{ c.name }}</span>
                  </div>
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div class="flex flex-col space-y-2">
            <Label for="transaction-date">Date</Label>
            <DatePicker id="transaction-date" v-model:timestamp="data.timestamp" />
          </div>

          <div class="flex flex-col space-y-2">
            <Label for="paid_by">User</Label>
            <Select id="paid_by" v-model="data.paid_by">
              <SelectTrigger>
                <template v-if="data.paid_by">
                  <div class="flex items-center gap-5">
                    {{
                      userData[data.paid_by]?.name ??
                      (data.paid_by === 'joint-account' ? 'Joint account' : 'Select a User')
                    }}
                  </div>
                </template>
                <span class="text-muted-foreground" v-else>Select a User</span>
              </SelectTrigger>
              <SelectContent position="popper">
                <SelectItem v-for="u in users" :key="u.id" :value="u.id">
                  <div class="flex items-center gap-5">
                    <span>{{ u.name }}</span>
                  </div>
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div class="flex flex-col space-y-2">
            <Label for="notes">Notes</Label>
            <Textarea id="notes" v-model="data.notes" type="text" />
          </div>

          <div v-if="!occurrence" class="bg-muted space-y-4 rounded-md p-4">
            <label v-if="!editingRecurrence" class="flex items-center gap-2 font-medium">
              <input v-model="recurrenceEnabled" type="checkbox" class="accent-primary size-4" />
              Repeat this transaction
            </label>
            <template v-if="recurrenceEnabled">
              <p v-if="editingRecurrence" class="text-muted-foreground text-sm">
                Changes apply to all generated occurrences. Standalone transactions are not
                affected.
              </p>
              <p v-else-if="updating" class="text-muted-foreground text-sm">
                Saving will convert this transaction into a recurring transaction.
              </p>
              <label v-if="editingRecurrence" class="flex items-center gap-2 font-medium">
                <input v-model="customRecurrence" type="checkbox" class="accent-primary size-4" />
                Use a custom RRULE
              </label>
              <div v-if="customRecurrence" class="flex flex-col space-y-2">
                <Label for="recurrence-rule">RRULE</Label>
                <Textarea id="recurrence-rule" v-model="customRule" required />
              </div>
              <div v-if="!customRecurrence" class="grid gap-3 sm:grid-cols-2">
                <div class="flex flex-col space-y-2">
                  <Label for="recurrence-frequency">Frequency</Label>
                  <Select v-model="recurrence.frequency">
                    <SelectTrigger id="recurrence-frequency">
                      <SelectValue placeholder="Select frequency" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="DAILY">Daily</SelectItem>
                      <SelectItem value="WEEKLY">Weekly</SelectItem>
                      <SelectItem value="MONTHLY">Monthly</SelectItem>
                      <SelectItem value="YEARLY">Yearly</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div class="flex flex-col space-y-2">
                  <Label for="recurrence-interval">Repeat every</Label>
                  <Input
                    id="recurrence-interval"
                    v-model="recurrence.interval"
                    type="number"
                    min="1"
                    step="1"
                    required
                  />
                </div>
              </div>
              <div v-if="!customRecurrence && recurrence.frequency === 'WEEKLY'" class="space-y-2">
                <Label>On days</Label>
                <div class="mt-2 flex flex-wrap gap-2">
                  <Button
                    v-for="day in recurrenceWeekdays"
                    :key="day.value"
                    type="button"
                    size="sm"
                    :variant="recurrence.weekdays.includes(day.value) ? 'accent' : 'secondary'"
                    :aria-pressed="recurrence.weekdays.includes(day.value)"
                    @click="toggleWeekday(day.value)"
                  >
                    {{ day.label }}
                  </Button>
                </div>
                <p class="text-muted-foreground text-sm">
                  Leave unselected to repeat on the start date's weekday.
                </p>
              </div>
              <div
                v-if="!customRecurrence && recurrence.frequency === 'MONTHLY'"
                class="flex flex-col space-y-2"
              >
                <Label for="recurrence-monthly-day">Repeat on</Label>
                <Select v-model="recurrence.monthlyDay">
                  <SelectTrigger id="recurrence-monthly-day">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="date">Same day of the month</SelectItem>
                    <SelectItem value="last">Last day of the month</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div v-if="!customRecurrence" class="flex flex-col space-y-2">
                <Label for="recurrence-end">Ends</Label>
                <Select v-model="recurrence.end">
                  <SelectTrigger id="recurrence-end">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="never">Never</SelectItem>
                    <SelectItem value="date">On a date</SelectItem>
                    <SelectItem value="count">After a number of occurrences</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div
                v-if="!customRecurrence && recurrence.end === 'date'"
                class="flex flex-col space-y-2"
              >
                <Label for="recurrence-until">End date</Label>
                <DatePicker
                  id="recurrence-until"
                  v-model:timestamp="recurrenceUntil"
                  :min="startDate"
                />
              </div>
              <div
                v-if="!customRecurrence && recurrence.end === 'count'"
                class="flex flex-col space-y-2"
              >
                <Label for="recurrence-count">Number of occurrences</Label>
                <Input
                  id="recurrence-count"
                  v-model="recurrence.count"
                  type="number"
                  min="1"
                  step="1"
                  required
                />
              </div>
            </template>
          </div>

          <div class="flex justify-between gap-3 pt-5">
            <Button type="button" variant="ghost" @click="onBack">Cancel</Button>
            <Button
              :disabled="
                pending || loading || (updating && !details?.data.value && !recurrenceDetails)
              "
              type="submit"
              variant="primary"
            >
              <template v-if="pending">
                <LoaderCircle class="mr-2 h-4 w-4 animate-spin" />
              </template>
              Save
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  </PageContainer>
</template>
