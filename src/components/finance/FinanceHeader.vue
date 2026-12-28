<script setup lang="ts">
import BackLink from '@/components/finance/BackLink.vue'
import PageHeader from '@/components/layout/PageHeader.vue'
import { useMonthQuery } from '@/composables/monthQuery'

/** Header of every page directly under the finance Overview. */
defineProps<{ title: string }>()

const monthQuery = useMonthQuery()
</script>

<template>
  <div>
    <BackLink :to="{ name: 'finance', query: monthQuery }" label="Finance" class="pb-4" />
    <PageHeader :title="title">
      <slot />
    </PageHeader>
  </div>
</template>
