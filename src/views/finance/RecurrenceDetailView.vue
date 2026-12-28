<script setup lang="ts">
import { Calendar, CalendarX, ChevronRight, Pencil, Repeat2, StickyNote } from 'lucide-vue-next'
import { DateTime } from 'luxon'
import { computed, ref } from 'vue'

import AmountHero from '@/components/finance/AmountHero.vue'
import BackLink from '@/components/finance/BackLink.vue'
import PageContainer from '@/components/layout/PageContainer.vue'
import StatusMessage from '@/components/layout/StatusMessage.vue'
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
import { useMonthQuery } from '@/composables/monthQuery'
import { getRecurringTransaction, useEndRecurringTransaction } from '@/composables/recurrences'
import { balanceType, formatBalance } from '@/lib/balance'
import { getRecurringTransactionRuleText, isRecurringTransactionActive } from '@/lib/recurrences'

const props = defineProps<{ id: string }>()
const monthQuery = useMonthQuery()
const recurrence = getRecurringTransaction(() => props.id)
const { error: loadError, pending } = recurrence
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
  <PageContainer>
    <BackLink :to="{ name: 'recurrences', query: monthQuery }" label="Recurring" returns />

    <AmountHero v-if="pending || recurrence" :type="type" :category-id="category?.id">
      {{ pending ? 'Loading...' : recurrence ? formatBalance(recurrence.amount, true) : '' }}
    </AmountHero>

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
      <CardHeader>
        <CardTitle>{{ recurrence.name }}</CardTitle>
      </CardHeader>
      <CardContent class="space-y-5 text-base">
        <div class="flex flex-wrap gap-2">
          <Button variant="warning" as-child>
            <RouterLink :to="{ name: 'recurrence-edit', params: { id: props.id } }">
              <Pencil :size="20" class="mr-2" /> Edit
            </RouterLink>
          </Button>
        </div>
        <RouterLink
          v-if="category"
          :to="{ name: 'category-detail', params: { id: category.id }, query: monthQuery }"
          class="hover:text-accent-typography flex items-center gap-3 capitalize"
        >
          <CategoryIcon :category="category.id" size="20" />{{ category.name }}
          <ChevronRight :size="16" class="text-muted-foreground ml-auto" />
        </RouterLink>
        <div class="flex items-center gap-3"><Calendar :size="20" />{{ date }}</div>
        <div v-if="endDate" class="flex items-center gap-3">
          <CalendarX :size="20" />End date: {{ endDate }}
        </div>
        <div class="flex items-center gap-3">
          <Repeat2 :size="20" />
          <span class="inline-block first-letter:uppercase">{{ schedule }}</span>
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
  </PageContainer>
</template>
