<script setup lang="ts">
import { DateTime } from 'luxon'
import { computed } from 'vue'

import PageHeader from '@/components/layout/PageHeader.vue'
import PeriodNav from '@/components/layout/PeriodNav.vue'

const emit = defineEmits<{
  onChange: [date: DateTime]
}>()
const props = defineProps<{
  date: DateTime
}>()

const thisYear = computed(() => props.date.year === DateTime.now().year)
const title = computed(() => props.date.toFormat(thisYear.value ? 'LLLL' : 'LLLL yyyy'))
// A full month and year would push the controls onto a second line on phones.
const shortTitle = computed(() => (thisYear.value ? undefined : props.date.toFormat('LLL yyyy')))
</script>

<template>
  <PageHeader :title="title" :short-title="shortTitle">
    <PeriodNav :date="date" unit="month" @change="(value) => emit('onChange', value)" />
  </PageHeader>
</template>
