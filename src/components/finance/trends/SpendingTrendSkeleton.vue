<script setup lang="ts">
import LoadingRegion from '@/components/layout/LoadingRegion.vue'
import { Card, CardContent, CardTitle } from '@/components/ui/card'
import { Skeleton, SkeletonText } from '@/components/ui/skeleton'

defineProps<{ months: number }>()

// Percentages, repeated for as many months as are shown.
const heights = [55, 70, 48, 82, 64, 75, 58]
</script>

<!-- Laid out like SpendingTrendCard. -->
<template>
  <Card>
    <CardContent class="p-4 sm:p-6">
      <LoadingRegion label="Loading trends...">
        <div class="flex flex-wrap items-center justify-between gap-x-3 gap-y-4">
          <CardTitle>Monthly Trends</CardTitle>
          <Skeleton class="h-9 w-56" />
        </div>
        <div class="mt-6 ml-11 flex h-56 items-end sm:h-72">
          <!-- One more than the finished months, for the current one. -->
          <span
            v-for="month in months + 1"
            :key="month"
            class="flex h-full min-w-0 flex-1 items-end justify-center"
          >
            <Skeleton
              class="w-3/5 max-w-8 rounded-b-none"
              :style="{ height: `${heights[month % heights.length]}%` }"
            />
          </span>
        </div>
        <div class="mt-1.5 ml-11 h-8" />
        <div class="mt-4 flex items-center gap-2 py-1 text-sm">
          <Skeleton class="size-6 shrink-0 rounded-md sm:size-7" />
          <span class="grow"><SkeletonText class="w-28" /></span>
          <SkeletonText class="w-14" />
        </div>
        <div class="mt-1 grid grid-cols-2 gap-x-5 gap-y-1 text-sm sm:grid-cols-3 sm:gap-x-8">
          <div v-for="item in 6" :key="item" class="flex items-center gap-2 py-1">
            <Skeleton class="size-6 shrink-0 rounded-md sm:size-7" />
            <span class="grow"><SkeletonText class="w-20" /></span>
            <SkeletonText class="w-10" />
          </div>
        </div>
        <div class="mt-1 flex items-center gap-2 py-1 text-sm">
          <Skeleton class="size-6 shrink-0 rounded-md sm:size-7" />
          <span class="grow"><SkeletonText class="w-16" /></span>
          <SkeletonText class="w-12" />
        </div>
      </LoadingRegion>
    </CardContent>
  </Card>
</template>
