<script setup lang="ts">
import { ChevronLeft, ChevronRight, Undo2 } from 'lucide-vue-next'
import { DateTime } from 'luxon'
import { computed } from 'vue'

import { Button } from '@/components/ui/button'

const emit = defineEmits<{
  onChange: [date: DateTime]
}>()
const props = defineProps<{
  date: DateTime
}>()

const label = computed(() =>
  props.date.toFormat(props.date.year === DateTime.now().year ? 'LLLL' : 'LLLL yyyy')
)
const current = computed(() => props.date.hasSame(DateTime.now(), 'month'))
const step = (months: number) => emit('onChange', props.date.plus({ months }))
</script>

<template>
  <div class="bg-card flex items-center rounded-lg p-1">
    <Button
      variant="ghost"
      size="icon"
      class="size-9"
      aria-label="Previous month"
      @click="step(-1)"
    >
      <ChevronLeft />
    </Button>
    <h2 class="font-title min-w-40 grow text-center text-sm font-semibold">
      <!-- The name doubles as the way back to the current month. -->
      <button
        type="button"
        class="focus-visible:ring-ring enabled:hover:bg-foreground/5 inline-flex h-9 w-full items-center justify-center gap-2 rounded-md focus-visible:ring-2 focus-visible:outline-hidden"
        :disabled="current"
        :title="current ? undefined : 'Go to this month'"
        @click="emit('onChange', DateTime.now().startOf('month'))"
      >
        {{ label }}
        <Undo2 v-if="!current" class="text-muted-foreground size-4" aria-label="Go to this month" />
      </button>
    </h2>
    <Button variant="ghost" size="icon" class="size-9" aria-label="Next month" @click="step(1)">
      <ChevronRight />
    </Button>
  </div>
</template>
