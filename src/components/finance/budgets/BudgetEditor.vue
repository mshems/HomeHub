<script setup lang="ts">
import { Pencil, PiggyBank } from 'lucide-vue-next'
import { ref } from 'vue'

import BudgetBar from '@/components/finance/budgets/BudgetBar.vue'
import DetailRow from '@/components/finance/details/DetailRow.vue'
import StatusMessage from '@/components/layout/StatusMessage.vue'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import MoneyInput from '@/components/ui/money-input/MoneyInput.vue'
import { useSaveBudgets } from '@/composables/budgets'
import { formatBalance } from '@/lib/balance'
import { getBudgetUpdates } from '@/lib/budgets'

const props = defineProps<{
  id: string
  name: string
  spent: number
  budget?: number
  /** The most this budget can be without the categories exceeding `total`. */
  available: number
  /** The overall spending budget. */
  total: number
  /** Set when the budget is what the others leave over, so it cannot be edited. */
  derived?: boolean
}>()

const saveBudgets = useSaveBudgets()
const editing = ref(false)
const saving = ref(false)
const error = ref('')
const draft = ref<number>()

const edit = () => {
  draft.value = props.budget
  error.value = ''
  editing.value = true
}

const onSave = async () => {
  // A budget that is already too high can still be lowered. Compared in cents.
  const limit = Math.max(props.available, props.budget ?? 0)
  if (Math.round((draft.value ?? 0) * 100) > Math.round(limit * 100)) {
    error.value = `Only ${formatBalance(props.available, true)} of the spending budget is available`
    return
  }
  saving.value = true
  error.value = ''
  try {
    const category = { id: props.id, label: props.name }
    await saveBudgets(
      getBudgetUpdates(
        [{ ...category, budget: props.budget }],
        [{ ...category, budget: draft.value }]
      )
    )
    editing.value = false
  } catch (e) {
    error.value = e instanceof Error ? e.message : 'Unable to save the budget'
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <div class="flex flex-wrap gap-2">
    <Button v-if="!editing && !derived" variant="warning" @click="edit">
      <Pencil :size="20" class="mr-2" aria-hidden="true" />
      {{ budget === undefined ? 'Set budget' : 'Edit budget' }}
    </Button>
    <slot name="actions" />
  </div>

  <form v-if="editing" class="flex flex-col gap-3" @submit.prevent="onSave">
    <Label for="category-budget">Monthly limit (0 for none)</Label>
    <MoneyInput id="category-budget" v-model:amount="draft" />
    <p class="text-muted-foreground font-serif text-sm">
      Up to {{ formatBalance(available, true) }} available
    </p>
    <StatusMessage v-if="error" kind="error">{{ error }}</StatusMessage>
    <div class="flex justify-end gap-3">
      <Button type="button" variant="ghost" :disabled="saving" @click="editing = false">
        Cancel
      </Button>
      <Button type="submit" :disabled="saving">{{ saving ? 'Saving...' : 'Save' }}</Button>
    </div>
  </form>
  <DetailRow v-else-if="budget === undefined" :icon="PiggyBank">No budget set</DetailRow>
  <DetailRow v-else :icon="PiggyBank">
    Monthly budget
    <template #value>
      <span class="font-medium tabular-nums">{{ formatBalance(budget, true, 0) }}</span>
    </template>
    <template #below>
      <BudgetBar :category="id" :label="name" :spent="spent" :budget="budget" class="mt-2" />
      <p v-if="derived" class="text-muted-foreground mt-2 font-serif text-sm">
        What the other categories leave of the {{ formatBalance(total, true, 0) }} spending budget.
      </p>
    </template>
  </DetailRow>
</template>
