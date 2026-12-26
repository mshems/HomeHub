<script setup lang="ts">
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-vue-next'
import { DateTime } from 'luxon'
import { computed } from 'vue'

import { Button } from '@/components/ui/button'

const props = defineProps<{
  date: DateTime
  unit: 'month' | 'week'
}>()
const emit = defineEmits<{ change: [date: DateTime] }>()

const current = computed(() => props.date.hasSame(DateTime.now(), props.unit))
const step = (amount: number) => emit('change', props.date.plus({ [props.unit]: amount }))
</script>

<template>
  <div class="flex items-center min-[360px]:gap-1">
    <Button variant="ghost" size="icon" :aria-label="`Previous ${unit}`" @click="step(-1)">
      <ChevronLeft />
    </Button>
    <Button
      variant="ghost"
      size="sm"
      :disabled="current"
      :aria-label="`This ${unit}`"
      @click="emit('change', DateTime.now().startOf(unit))"
    >
      <Calendar />
    </Button>
    <Button variant="ghost" size="icon" :aria-label="`Next ${unit}`" @click="step(1)">
      <ChevronRight />
    </Button>
  </div>
</template>
