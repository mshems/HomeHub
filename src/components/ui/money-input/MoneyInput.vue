<script setup lang="ts">
import { type MaskInputOptions } from 'maska'
import { vMaska } from 'maska/vue'
import { computed, reactive } from 'vue'

import { Input } from '@/components/ui/input'
import { getTransactionAmount, parseMoneyInput } from '@/lib/balance'

const emit = defineEmits(['update:amount'])
const props = defineProps<{
  amount: number | undefined
  /** Shows commas between thousands. */
  grouped?: boolean
}>()

const inner = computed({
  get: () => {
    const fixed = getTransactionAmount(props.amount)?.toFixed(2) ?? ''
    return props.grouped ? fixed.replace(/\B(?=(\d{3})+\.)/g, ',') : fixed
  },
  set: (value: string) => {
    const amount = parseMoneyInput(value.replace(/,/g, ''))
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
  mask: props.grouped ? '9,99#.##' : '9.##',
  // With exactly three digits, the mask would put a comma before them.
  postProcess: (value) => value.replace(/^,/, ''),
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
