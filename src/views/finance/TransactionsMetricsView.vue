<script setup lang="ts">
import { DateTime } from 'luxon'
import { computed } from 'vue'

import FinanceHeader from '@/components/finance/FinanceHeader.vue'
import MetricsPanel from '@/components/finance/metrics/MetricsPanel.vue'
import AddButton from '@/components/layout/AddButton.vue'
import PageContainer from '@/components/layout/PageContainer.vue'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { useSettingsStore } from '@/stores/settings'

const settings = useSettingsStore()
const windowSize = computed({
  get: () => String(settings.metrics.windowSize),
  set: (v: string) => settings.setMetricsWindow(Number(v))
})
// Trends always run up to the current month.
const now = DateTime.now()
const windowSizeOptions = [
  { label: '6 months', value: '6' },
  { label: '12 months', value: '12' },
  { label: '18 months', value: '18' },
  { label: '24 months', value: '24' },
  { label: '36 months', value: '36' }
]
</script>

<template>
  <PageContainer>
    <FinanceHeader title="Trends">
      <AddButton label="Add transaction" :to="{ name: 'transaction-edit' }" />
    </FinanceHeader>

    <Card>
      <CardHeader class="flex flex-row items-center justify-between pb-2">
        <CardTitle>By month</CardTitle>
        <Select v-model="windowSize">
          <SelectTrigger class="w-auto" aria-label="Trend window">
            <SelectValue placeholder="Window" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem v-for="opt in windowSizeOptions" :key="opt.value" :value="opt.value">
              {{ opt.label }}
            </SelectItem>
          </SelectContent>
        </Select>
      </CardHeader>
      <CardContent class="space-y-3 pt-3">
        <MetricsPanel :m="now.month" :y="now.year" :window-size="Number(windowSize)" />
      </CardContent>
    </Card>
  </PageContainer>
</template>
