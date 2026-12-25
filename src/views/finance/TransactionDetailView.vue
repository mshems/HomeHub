<script setup lang="ts">
import { Calendar, Check, Pencil, RefreshCw, StickyNote, X } from 'lucide-vue-next'
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'

import AutoBreadcrumbs from '@/components/ui/breadcrumb/AutoBreadcrumbs.vue'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import DeleteDialog from '@/components/ui/dialog/DeleteDialog.vue'
import CategoryIcon from '@/components/ui/icon/CategoryIcon.vue'
import { transactionsPath, useNavigation } from '@/composables/navigation'
import {
  useConfirmRecurringOccurrence,
  useDeleteRecurringOccurrence,
  useDeleteStandaloneOccurrence,
  useUnconfirmRecurringOccurrence
} from '@/composables/recurrences'
import { useTransactionDetails, useTransactions } from '@/composables/transactions'
import { formatBalance } from '@/lib/balance'
import { cn } from '@/lib/utils'
import { balanceVariants } from '@/lib/variants'

const router = useRouter()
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
  <div class="container flex max-w-[800px] flex-col gap-5 py-8">
    <AutoBreadcrumbs
      :page="tx?.name || 'Details'"
      :items="{ Transactions: transactionsPath(dateTime) }"
      no-dashboard
    />

    <Card
      :class="
        cn(balanceVariants({ variant: type }), 'font-title rounded-lg p-8 text-4xl font-semibold')
      "
    >
      <div class="flex items-center justify-between">
        <div>
          <CategoryIcon
            no-color
            :category="category?.id || ''"
            :class="cn(balanceVariants({ variant: type }), 'size-10')"
          />
        </div>
        <div>
          {{ tx ? formatBalance(tx.amount, true) : '' }}
        </div>
      </div>
    </Card>

    <Card v-if="tx" class="relative">
      <CardHeader>
        <CardTitle>{{ tx.name }}</CardTitle>
      </CardHeader>
      <CardContent class="space-y-5 text-base">
        <p v-if="error" role="alert" class="text-negative-typography">{{ error }}</p>
        <div class="flex flex-wrap gap-2">
          <Button
            variant="warning"
            :disabled="confirming || unconfirming || deleting"
            @click="router.push({ name: 'transaction-edit', query: { id: tx?.id } })"
          >
            <Pencil :size="20" class="mr-2" /> Edit
          </Button>
          <Button
            v-if="generated && tx.confirmed === false"
            variant="positive"
            :disabled="confirming || unconfirming || deleting"
            @click="onConfirm"
          >
            <Check :size="20" class="mr-2" />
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
              <X :size="20" class="mr-2" />
              {{ unconfirming ? 'Unconfirming...' : 'Unconfirm' }}
            </Button>
          </DeleteDialog>
        </div>
        <div v-if="recurring" class="flex items-center gap-3">
          <RefreshCw :size="20" />Recurring Transaction
        </div>
        <div v-if="tx.confirmed === true" class="flex items-center gap-3">
          <Check :size="20" class="text-positive-typography" />Confirmed
        </div>
        <div v-if="tx.confirmed === false" class="flex items-center gap-3">
          <X :size="20" class="text-negative-typography" />Unconfirmed
        </div>
        <!-- <div class="flex items-center gap-3"><Tag :size="20" />{{ tx.name }}</div> -->
        <div class="flex items-center gap-3 capitalize">
          <RefreshCw v-if="!category" :size="20" />
          <CategoryIcon v-else :category="category?.id || ''" size="20" />{{ category?.name || '' }}
        </div>
        <div class="flex items-center gap-3"><Calendar :size="20" /> {{ date }}</div>
        <div class="flex flex-col">
          <div class="flex items-center gap-3">
            <StickyNote filled :size="20" />
            Notes
          </div>
          <div class="text-muted-foreground ml-8 font-serif text-base">
            {{ tx.notes || '' }}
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

    <p v-else-if="loaded && !deleting" class="text-muted-foreground">
      Transaction not found.
      <RouterLink :to="{ name: 'transactions-list' }" class="underline">
        View transactions
      </RouterLink>
    </p>
  </div>
</template>
