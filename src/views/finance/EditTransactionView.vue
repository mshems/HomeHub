<script setup lang="ts">
import { TagIcon, Wallet, LoaderCircle } from 'lucide-vue-next'
import { DateTime } from 'luxon'
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import AutoBreadcrumbs from '@/components/ui/breadcrumb/AutoBreadcrumbs.vue'
import Button from '@/components/ui/button/Button.vue'
import { Card, CardHeader, CardContent } from '@/components/ui/card/'
import DatePicker from '@/components/ui/date-picker/DatePicker.vue'
import CategoryIcon from '@/components/ui/icon/CategoryIcon.vue'
import { InputWithIcon } from '@/components/ui/input'
import Label from '@/components/ui/label/Label.vue'
import MoneyInput from '@/components/ui/money-input/MoneyInput.vue'
import { Select, SelectContent, SelectItem, SelectTrigger } from '@/components/ui/select'
import Textarea from '@/components/ui/textarea/Textarea.vue'
import { getCategoriesList } from '@/composables/categories'
import {
  useSaveRecurringOccurrence,
  useTransactionDetails,
  useTransactions
} from '@/composables/transactions'
import { getUsersList } from '@/composables/users'
import type { ITransaction } from '@/lib/models'
import { parseRecurringTransactionId } from '@/lib/recurrences'

const route = useRoute()
const router = useRouter()

const id = typeof route.query.id === 'string' ? route.query.id : undefined
const updating = !!id
const pending = ref(false)
const loading = ref(updating)
const error = ref('')
const categories = getCategoriesList()
const categoryData = computed(() => Object.fromEntries(categories.value.map((c) => [c.id, c])))

const users = getUsersList()
const userData = computed(() => Object.fromEntries(users.value.map((u) => [u.id, u])))

const credit = ref(false)
const data = ref<Omit<ITransaction, 'id'>>({
  name: '',
  amount: 0,
  category: 'other',
  notes: '',
  paid_by: 'joint-account',
  timestamp: DateTime.now().toSeconds()
})

const details = id ? useTransactionDetails(id) : undefined
const recurring = computed(
  () => !!id && !!parseRecurringTransactionId(details?.data.value?.id ?? id)
)
const saveRecurringOccurrence = useSaveRecurringOccurrence()
const { create, update } = useTransactions()

if (details) {
  details.promise
    .then((transaction) => {
      if (!transaction) throw new Error('Transaction not found')
      credit.value = transaction.amount > 0
      data.value = {
        name: transaction.name,
        amount: Math.abs(transaction.amount),
        category: transaction.category,
        notes: transaction.notes ?? '',
        paid_by: transaction.paid_by ?? 'joint-account',
        timestamp: transaction.timestamp
      }
    })
    .catch((reason) => {
      error.value = reason instanceof Error ? reason.message : 'Unable to load transaction'
    })
    .finally(() => {
      loading.value = false
    })
}

const payload = computed(() => {
  const pl = { ...data.value }
  pl.amount = credit.value ? pl.amount : -pl.amount
  return pl
})

const onBack = () => {
  if (id) {
    router.push({ name: 'transaction-detail', params: { id } })
  } else {
    router.push('/finance/transactions')
  }
}

const onSave = async () => {
  if (pending.value || loading.value) return
  pending.value = true
  error.value = ''
  try {
    if (!id) {
      await create(payload.value)
      await router.push('/finance/transactions')
    } else if (recurring.value) {
      const transactionId = await saveRecurringOccurrence(id, payload.value)
      await router.push({ name: 'transaction-detail', params: { id: transactionId } })
    } else {
      const transactionId = details?.data.value?.id ?? id
      await update(transactionId, payload.value)
      await router.push({ name: 'transaction-detail', params: { id: transactionId } })
    }
  } catch (reason) {
    error.value = reason instanceof Error ? reason.message : 'Unable to save transaction'
  } finally {
    pending.value = false
  }
}

const breadcrumbs = computed(() => {
  if (!id) return { Transactions: '/finance/transactions' }
  const date = details?.dateTime.value ?? DateTime.fromSeconds(data.value.timestamp)
  return {
    Transactions: `/finance/transactions?m=${date.month}&y=${date.year}`,
    [details?.data.value?.name || 'Details']: router.resolve({
      name: 'transaction-detail',
      params: { id }
    }).href
  }
})
</script>

<template>
  <div class="container flex max-w-[800px] flex-col gap-5 py-8">
    <AutoBreadcrumbs :page="updating ? 'Edit' : 'New'" :items="breadcrumbs" no-dashboard />
    <Card>
      <CardHeader>
        <h2 class="font-title flex items-center gap-3 text-2xl font-semibold">
          <Wallet class="h-8 w-8" />
          {{ updating ? 'Edit' : 'New' }} Transaction
        </h2>
        <p v-if="recurring" class="text-muted-foreground text-sm">
          This occurrence will be saved as a standalone transaction.
        </p>
      </CardHeader>
      <CardContent>
        <p v-if="error" role="alert" class="text-negative-typography mb-3">{{ error }}</p>
        <p v-if="loading" class="text-muted-foreground mb-3">Loading transaction...</p>
        <form @submit.prevent="onSave" class="space-y-5">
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
            <Label>Date</Label>
            <DatePicker v-model:timestamp="data.timestamp" />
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

          <div class="flex justify-between gap-3 pt-5">
            <Button type="button" variant="ghost" @click="onBack">Cancel</Button>
            <Button
              :disabled="pending || loading || (updating && !details?.data.value)"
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
  </div>
</template>
