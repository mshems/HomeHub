<script setup lang="ts">
import { DateTime } from 'luxon'
import { computed } from 'vue'

import FormField from '@/components/form/FormField.vue'
import { Button } from '@/components/ui/button'
import DatePicker from '@/components/ui/date-picker/DatePicker.vue'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import {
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
  <div class="grid gap-3" :class="!custom && 'sm:grid-cols-2'">
    <FormField label="Frequency" for="recurrence-frequency">
      <Select v-model="frequency">
        <SelectTrigger id="recurrence-frequency">
          <SelectValue placeholder="Select frequency" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="DAILY">Daily</SelectItem>
          <SelectItem value="WEEKLY">Weekly</SelectItem>
          <SelectItem value="MONTHLY">Monthly</SelectItem>
          <SelectItem value="YEARLY">Yearly</SelectItem>
          <SelectItem value="CUSTOM">Custom</SelectItem>
        </SelectContent>
      </Select>
    </FormField>
    <FormField v-if="!custom" label="Repeat every" for="recurrence-interval">
      <Input
        id="recurrence-interval"
        v-model="recurrence.interval"
        type="number"
        min="1"
        step="1"
        required
      />
    </FormField>
  </div>
  <FormField v-if="custom" label="RRULE" for="recurrence-rule">
    <Textarea id="recurrence-rule" v-model="rule" required />
  </FormField>
  <template v-else>
    <div v-if="recurrence.frequency === 'WEEKLY'" class="space-y-2">
      <Label>On days</Label>
      <div class="mt-2 flex flex-wrap gap-2">
        <Button
          v-for="day in recurrenceWeekdays"
          :key="day.value"
          type="button"
          size="sm"
          :variant="recurrence.weekdays.includes(day.value) ? 'accent' : 'secondary'"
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
    <FormField
      v-if="recurrence.frequency === 'MONTHLY'"
      label="Repeat on"
      for="recurrence-monthly-day"
    >
      <Select v-model="recurrence.monthlyDay">
        <SelectTrigger id="recurrence-monthly-day">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="date">Same day of the month</SelectItem>
          <SelectItem value="last">Last day of the month</SelectItem>
        </SelectContent>
      </Select>
    </FormField>
    <FormField label="Ends" for="recurrence-end">
      <Select v-model="recurrence.end">
        <SelectTrigger id="recurrence-end">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="never">Never</SelectItem>
          <SelectItem value="date">On a date</SelectItem>
          <SelectItem value="count">After a number of occurrences</SelectItem>
        </SelectContent>
      </Select>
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
        type="number"
        min="1"
        step="1"
        required
      />
    </FormField>
  </template>
</template>
