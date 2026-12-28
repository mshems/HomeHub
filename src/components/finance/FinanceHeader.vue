<script setup lang="ts">
import BackLink from '@/components/finance/BackLink.vue'
import PageHeader from '@/components/layout/PageHeader.vue'

/** Header of every page directly under the finance Overview. */
defineProps<{ title: string }>()
</script>

<template>
  <div>
    <BackLink :to="{ name: 'finance' }" label="Finance" class="pb-4" />
    <PageHeader :title="title">
      <slot />
    </PageHeader>
  </div>
</template>
