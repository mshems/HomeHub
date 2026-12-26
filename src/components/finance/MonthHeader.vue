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

const title = computed(() =>
  props.date.year === DateTime.now().year
    ? props.date.toFormat('LLLL')
    : props.date.toFormat('LLLL yyyy')
)
</script>

<template>
  <PageHeader :title="title">
    <PeriodNav :date="date" unit="month" @change="(value) => emit('onChange', value)" />
  </PageHeader>
</template>
