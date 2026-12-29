<script setup lang="ts">
import { SkeletonText } from '@/components/ui/skeleton'

defineProps<{ lines: number }>()

const widths = ['w-4/5', 'w-3/5', 'w-11/12', 'w-2/3']
</script>

<!-- A heading and the lines under it. -->
<template>
  <div>
    <div class="pb-2 text-2xl"><SkeletonText class="w-36" /></div>
    <div v-for="line in lines" :key="line" class="py-1 leading-7">
      <SkeletonText :class="widths[line % widths.length]" />
    </div>
  </div>
</template>
