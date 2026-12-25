<script setup lang="ts">
import { type MaskInputOptions } from 'maska'
import { vMaska } from 'maska/vue'
import { computed, reactive } from 'vue'

import { Input } from '@/components/ui/input'
import { getTransactionAmount, parseMoneyInput } from '@/lib/balance'

const emit = defineEmits(['update:amount'])
const props = defineProps<{
  amount: number | undefined
}>()

const inner = computed({
  get: () => {
    return getTransactionAmount(props.amount)?.toFixed(2) ?? ''
  },
  set: (value: string) => {
    const amount = parseMoneyInput(value)
    if (amount !== undefined) emit('update:amount', amount)
  }
})

const options = reactive<MaskInputOptions>({
  tokens: {
    '9': {
      pattern: /\d/,
      repeated: true
    }
  },
  mask: '9.##',
  eager: true,
  reversed: true
})
</script>

<template>
  <Input
    class="text-right"
    v-maska="options"
    placeholder="0.00"
    v-model="inner"
    inputmode="numeric"
    @focus="(e: any) => e.target.select()"
  />
</template>
