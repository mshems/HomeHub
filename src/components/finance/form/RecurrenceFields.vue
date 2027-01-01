<script setup lang="ts">
import { Minus, Plus } from 'lucide-vue-next'
import { DateTime } from 'luxon'
import { computed } from 'vue'

import FormField from '@/components/form/FormField.vue'
import SegmentedControl from '@/components/form/SegmentedControl.vue'
import { Button } from '@/components/ui/button'
import DatePicker from '@/components/ui/date-picker/DatePicker.vue'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  describeRecurrence,
  recurrenceWeekdays,
  type RecurrenceSettings,
  type RecurrenceWeekday
} from '@/lib/recurrences'

/** How a transaction repeats: a schedule, or a rule written by hand. */
defineProps<{ startDate: number }>()
const recurrence = defineModel<RecurrenceSettings>({ required: true })
const custom = defineModel<boolean>('custom', { required: true })
const rule = defineModel<string>('rule', { required: true })

// A rule written by hand is offered as one more frequency.
const frequency = computed({
  get: () => (custom.value ? 'CUSTOM' : recurrence.value.frequency),
  set: (value: RecurrenceSettings['frequency'] | 'CUSTOM') => {
    custom.value = value === 'CUSTOM'
    if (value !== 'CUSTOM') recurrence.value.frequency = value
  }
})

const frequencies = [
  { value: 'DAILY', label: 'Day' },
  { value: 'WEEKLY', label: 'Week' },
  { value: 'MONTHLY', label: 'Month' },
  { value: 'YEARLY', label: 'Year' },
  { value: 'CUSTOM', label: 'Custom' }
] as const
const monthlyDays = [
  { value: 'date', label: 'Same date' },
  { value: 'last', label: 'Last day' }
] as const
const ends = [
  { value: 'never', label: 'Never' },
  { value: 'date', label: 'On a date' },
  { value: 'count', label: 'After a few' }
] as const

const changeInterval = (step: 1 | -1) => {
  const interval = Number.parseInt(recurrence.value.interval) || 1
  recurrence.value.interval = String(Math.max(1, interval + step))
}
const toggleWeekday = (day: RecurrenceWeekday) => {
  const days = recurrence.value.weekdays
  recurrence.value.weekdays = days.includes(day)
    ? days.filter((value) => value !== day)
    : [...days, day]
}
const recurrenceUntil = computed({
  get: () =>
    recurrence.value.until ? DateTime.fromISO(recurrence.value.until).toSeconds() : undefined,
  set: (timestamp: number | undefined) => {
    recurrence.value.until =
      timestamp !== undefined ? (DateTime.fromSeconds(timestamp).toISODate() ?? '') : ''
  }
})
</script>

<template>
  <p v-if="!custom" class="font-medium" aria-live="polite">
    Repeats {{ describeRecurrence(recurrence) }}
  </p>
  <div v-if="!custom" class="flex items-center gap-2">
    <Label for="recurrence-interval" class="flex-1">Every</Label>
    <Button
      type="button"
      variant="outline"
      size="icon"
      class="size-11"
      aria-label="Shorter interval"
      :disabled="Number(recurrence.interval) <= 1"
      @click="changeInterval(-1)"
    >
      <Minus :size="18" />
    </Button>
    <!-- A number input would hand back a number, and the setting is text. -->
    <Input
      id="recurrence-interval"
      v-model="recurrence.interval"
      inputmode="numeric"
      pattern="[1-9][0-9]*"
      title="A whole number, 1 or more"
      class="w-12 border-0 bg-transparent px-0 text-center font-medium shadow-none"
      required
    />
    <Button
      type="button"
      variant="outline"
      size="icon"
      class="size-11"
      aria-label="Longer interval"
      @click="changeInterval(1)"
    >
      <Plus :size="18" />
    </Button>
  </div>
  <SegmentedControl v-model="frequency" :options="frequencies" label="Frequency" fill />
  <FormField v-if="custom" label="RRULE" for="recurrence-rule">
    <Textarea id="recurrence-rule" v-model="rule" required />
  </FormField>
  <template v-else>
    <div v-if="recurrence.frequency === 'WEEKLY'" class="space-y-2">
      <Label>On days</Label>
      <div class="mt-2 grid grid-cols-7 gap-1">
        <Button
          v-for="day in recurrenceWeekdays"
          :key="day.value"
          type="button"
          class="h-11 px-0"
          :variant="recurrence.weekdays.includes(day.value) ? 'accent' : 'outline'"
          :aria-pressed="recurrence.weekdays.includes(day.value)"
          @click="toggleWeekday(day.value)"
        >
          {{ day.label }}
        </Button>
      </div>
      <p class="text-muted-foreground text-sm">
        Leave unselected to repeat on the start date's weekday.
      </p>
    </div>
    <SegmentedControl
      v-if="recurrence.frequency === 'MONTHLY'"
      v-model="recurrence.monthlyDay"
      :options="monthlyDays"
      label="Day of the month"
      fill
    />
    <FormField label="Ends">
      <SegmentedControl v-model="recurrence.end" :options="ends" label="Ends" fill />
    </FormField>
    <FormField v-if="recurrence.end === 'date'" label="End date" for="recurrence-until">
      <DatePicker id="recurrence-until" v-model:timestamp="recurrenceUntil" :min="startDate" />
    </FormField>
    <FormField
      v-if="recurrence.end === 'count'"
      label="Number of occurrences"
      for="recurrence-count"
    >
      <Input
        id="recurrence-count"
        v-model="recurrence.count"
        inputmode="numeric"
        pattern="[1-9][0-9]*"
        title="A whole number, 1 or more"
        required
      />
    </FormField>
  </template>
</template>
