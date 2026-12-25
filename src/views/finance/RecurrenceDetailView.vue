<script setup lang="ts">
import { Calendar, CalendarX, Pencil, RefreshCw, StickyNote, Tag, User } from 'lucide-vue-next'
import { DateTime } from 'luxon'
import { computed, ref } from 'vue'

import AutoBreadcrumbs from '@/components/ui/breadcrumb/AutoBreadcrumbs.vue'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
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
import { getRecurringTransaction, useEndRecurringTransaction } from '@/composables/recurrences'
import { getUser } from '@/composables/users'
import { balanceType, formatBalance } from '@/lib/balance'
import { getRecurringTransactionRuleText, isRecurringTransactionActive } from '@/lib/recurrences'
import { cn } from '@/lib/utils'
import { balanceVariants } from '@/lib/variants'

const props = defineProps<{ id: string }>()
const recurrence = getRecurringTransaction(() => props.id)
const { error: loadError, pending } = recurrence
const user = getUser(() => recurrence.value?.paid_by)
const category = getCategory(() => recurrence.value?.category)
const endRecurrence = useEndRecurringTransaction()
const type = computed(() => (recurrence.value ? balanceType(recurrence.value.amount) : 'neutral'))
const date = computed(() =>
  recurrence.value
    ? DateTime.fromSeconds(recurrence.value.timestamp).toFormat('MMM. d, yyyy')
    : undefined
)
const endDate = computed(() =>
  recurrence.value?.endDate !== undefined
    ? DateTime.fromSeconds(recurrence.value.endDate).toFormat('MMM. d, yyyy')
    : undefined
)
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
  <div class="container flex max-w-[800px] flex-col gap-5 py-8">
    <AutoBreadcrumbs
      :page="recurrence?.name || 'Details'"
      :items="{ 'Recurring Transactions': '/finance/recurrences' }"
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
            v-if="category"
            no-color
            :category="category.id"
            :class="cn(balanceVariants({ variant: type }), 'size-10')"
          />
        </div>
        <div>
          {{ pending ? 'Loading...' : recurrence ? formatBalance(recurrence.amount, true) : '' }}
        </div>
      </div>
    </Card>

    <p v-if="loadError" role="alert" class="text-negative-typography">
      {{ loadError.message || 'Unable to load recurring transaction' }}
    </p>
    <p v-else-if="pending" class="text-muted-foreground">Loading recurring transaction...</p>
    <p v-else-if="!recurrence" class="text-muted-foreground">Recurring transaction not found.</p>

    <Card v-if="recurrence" class="relative">
      <CardHeader>
        <CardTitle>{{ recurrence.name }}</CardTitle>
      </CardHeader>
      <CardContent class="space-y-5 text-base">
        <Button variant="warning" class="self-start" as-child>
          <RouterLink :to="{ name: 'recurrence-edit', params: { id: props.id } }">
            <Pencil :size="20" class="mr-2" /> Edit
          </RouterLink>
        </Button>
        <!-- <div class="flex items-center gap-3"><Tag :size="20" />{{ recurrence.name }}</div> -->
        <div class="flex items-center gap-3"><Calendar :size="20" />{{ date }}</div>
        <div v-if="endDate" class="flex items-center gap-3">
          <CalendarX :size="20" />End date: {{ endDate }}
        </div>
        <!-- <div class="flex items-center gap-3"><User :size="20" />{{ user?.name }}</div> -->
        <div class="flex items-center gap-3 first-letter:uppercase">
          <RefreshCw :size="20" />{{ schedule }}
        </div>
        <div class="flex flex-col">
          <div class="flex items-center gap-3">
            <StickyNote filled :size="20" />
            Notes
          </div>
          <div class="text-muted-foreground ml-8 font-serif text-base">
            {{ recurrence.notes || '' }}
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
  </div>
</template>
