<script setup lang="ts">
import LoadingRegion from '@/components/layout/LoadingRegion.vue'
import { Skeleton, SkeletonText } from '@/components/ui/skeleton'

/** One class per field, with the height of its control. */
defineProps<{
  label: string
  fields: string[]
  /** For a form whose buttons are not below its fields. */
  hideButtons?: boolean
}>()
</script>

<template>
  <LoadingRegion :label="label" class="space-y-5">
    <div v-for="(field, index) in fields" :key="index" class="flex flex-col space-y-2">
      <span class="text-sm leading-none"><SkeletonText class="w-20" /></span>
      <Skeleton :class="field" />
    </div>
    <div v-if="!hideButtons" class="flex justify-between gap-3 pt-5">
      <Skeleton class="h-10 w-20" />
      <Skeleton class="h-10 w-20" />
    </div>
  </LoadingRegion>
</template>
