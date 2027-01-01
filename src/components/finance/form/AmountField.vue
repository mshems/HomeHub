<script setup lang="ts">
import { computed } from 'vue'

import { Button } from '@/components/ui/button'
import MoneyInput from '@/components/ui/money-input/MoneyInput.vue'

/** A transaction's amount, large, with whether it is money out or in. */
defineProps<{ credit: boolean }>()
const emit = defineEmits<{ credit: [value: boolean] }>()
const amount = defineModel<number>('amount', { required: true })

// As wide as its text, so that the currency sign stays beside it.
const width = computed(() => {
  const text = amount.value.toLocaleString('en-US', { minimumFractionDigits: 2 })
  const digits = text.replace(/\D/g, '').length
  // Commas and the point are narrower than digits.
  return `calc(${digits + (text.length - digits) * 0.45}ch + 0.25rem)`
})
</script>

<template>
  <div class="space-y-2.5">
    <label
      class="font-title focus-within:ring-ring flex cursor-text items-baseline justify-center rounded-md text-5xl font-semibold tabular-nums focus-within:ring-[3px]"
      :class="credit ? 'text-positive-typography' : 'text-negative-typography'"
    >
      <span class="sr-only">Amount</span>
      <span aria-hidden="true">$</span>
      <MoneyInput
        id="amount"
        v-model:amount="amount"
        grouped
        class="h-16 max-w-[calc(100%-1ch)] border-0 bg-transparent p-0 text-left text-5xl font-semibold shadow-none focus-visible:ring-0 md:text-5xl"
        :style="{ width }"
      />
    </label>
    <div role="group" aria-label="Type" class="flex justify-center gap-2">
      <Button
        type="button"
        class="h-11 w-30"
        :variant="credit ? 'secondary' : 'negative'"
        :aria-pressed="!credit"
        @click="emit('credit', false)"
      >
        Expense
      </Button>
      <Button
        type="button"
        class="h-11 w-30"
        :variant="credit ? 'positive' : 'secondary'"
        :aria-pressed="credit"
        @click="emit('credit', true)"
      >
        Income
      </Button>
    </div>
  </div>
</template>
