<script setup lang="ts">
import FinanceListSkeleton from '@/components/finance/lists/FinanceListSkeleton.vue'
import LoadingRegion from '@/components/layout/LoadingRegion.vue'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton, SkeletonText } from '@/components/ui/skeleton'
</script>

<!-- The cards of a category's page. -->
<template>
  <LoadingRegion label="Loading category..." class="flex flex-col gap-4">
    <Card>
      <CardContent class="space-y-5 pt-6 text-base">
        <div>
          <div class="pb-2 font-serif text-sm"><SkeletonText class="w-32" /></div>
          <div class="flex items-end justify-between gap-4">
            <div class="text-3xl"><SkeletonText class="w-40" /></div>
            <div class="text-xl"><SkeletonText class="w-20" /></div>
          </div>
          <Skeleton class="mt-3 h-4 rounded-full" />
          <div class="mt-2 flex justify-between gap-4 text-sm">
            <SkeletonText class="w-16" />
            <SkeletonText class="w-20" />
          </div>
        </div>
        <div class="flex flex-wrap gap-2">
          <Skeleton class="h-10 w-32" />
          <Skeleton class="h-10 w-40" />
        </div>
        <div v-for="row in 2" :key="row" class="flex items-center gap-3">
          <Skeleton class="size-5 shrink-0" />
          <span class="grow"><SkeletonText class="w-40" /></span>
        </div>
      </CardContent>
    </Card>
    <Card>
      <CardHeader class="flex-row flex-wrap items-center justify-between gap-3 pb-4">
        <CardTitle><SkeletonText class="w-44" /></CardTitle>
        <Skeleton class="h-9 w-64" />
      </CardHeader>
      <CardContent class="space-y-5 text-base">
        <Skeleton class="h-[200px]" />
        <div v-for="row in 3" :key="row" class="flex items-center gap-3">
          <Skeleton class="size-5 shrink-0" />
          <span class="grow"><SkeletonText class="w-40" /></span>
          <SkeletonText class="w-14" />
        </div>
      </CardContent>
    </Card>
    <Card>
      <CardHeader class="pb-4">
        <CardTitle><SkeletonText class="w-20" /></CardTitle>
      </CardHeader>
      <CardContent class="p-2 pt-0">
        <FinanceListSkeleton label="Loading transactions..." :count="10" />
      </CardContent>
    </Card>
  </LoadingRegion>
</template>
