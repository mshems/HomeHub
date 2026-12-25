<script setup lang="ts">
import { CalendarDate, type DateValue } from '@internationalized/date'
import { vOnClickOutside } from '@vueuse/components'
import { CalendarIcon } from 'lucide-vue-next'
import { DateTime } from 'luxon'
import { computed, ref } from 'vue'

import Button from '@/components/ui/button/Button.vue'
import { Calendar } from '@/components/ui/calendar'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { cn } from '@/lib/utils'

const emit = defineEmits(['update:timestamp'])
const props = defineProps<{
  id?: string
  timestamp: number | undefined
  min?: number
}>()

const toCalendarDate = (timestamp: number) => {
  const date = DateTime.fromSeconds(timestamp)
  return new CalendarDate(date.year, date.month, date.day)
}

const minimumDate = computed(() =>
  props.min !== undefined ? toCalendarDate(props.min) : undefined
)

const toDT = (dv: DateValue) => {
  const now = DateTime.now()
  const dt = DateTime.fromObject({
    year: dv.year,
    month: dv.month,
    day: dv.day,
    hour: now.hour,
    minute: now.minute
  })
  dt.setZone(now.zoneName)
  return dt
}

const inner = computed({
  get() {
    return props.timestamp !== undefined ? toCalendarDate(props.timestamp) : undefined
  },
  set(val) {
    if (val) {
      const dt = toDT(val)
      emit('update:timestamp', dt.toSeconds())
    }
  }
})

const calendarOpen = ref(false)
</script>

<template>
  <Popover :open="calendarOpen">
    <PopoverTrigger as-child>
      <Button
        :id="id"
        type="button"
        @click="calendarOpen = !calendarOpen"
        variant="outline"
        :class="
          cn(
            'bg-input hover:bg-input hover:text-foreground w-full justify-start pl-3 text-left text-base font-normal',
            !inner && 'text-muted-foreground'
          )
        "
      >
        <CalendarIcon class="mr-5 size-5" />
        {{ inner ? toDT(inner).toFormat('MMM. d, yyyy') : 'Pick a date' }}
      </Button>
    </PopoverTrigger>
    <PopoverContent class="w-auto p-0">
      <Calendar
        v-model="inner"
        :min-value="minimumDate"
        @update:model-value="() => (calendarOpen = false)"
        initial-focus
        @keydown.escape="calendarOpen = false"
        v-on-click-outside="() => (calendarOpen = false)"
      />
    </PopoverContent>
  </Popover>
</template>
