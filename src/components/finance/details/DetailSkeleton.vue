<script setup lang="ts">
import LoadingRegion from '@/components/layout/LoadingRegion.vue'
import { Card, CardContent, CardFooter } from '@/components/ui/card'
import { Skeleton, SkeletonText } from '@/components/ui/skeleton'

/** The card of a transaction's or recurrence's page. */
withDefaults(defineProps<{ label: string; rows?: number }>(), { rows: 2 })
</script>

<template>
  <LoadingRegion :label="label">
    <Card>
      <CardContent class="space-y-5 pt-6 text-base">
        <div>
          <div class="pb-2 font-serif text-sm"><SkeletonText class="w-40" /></div>
          <div class="text-3xl"><SkeletonText class="w-32" /></div>
        </div>
        <Skeleton class="h-10 w-24" />
        <div v-for="row in rows" :key="row" class="flex items-center gap-3">
          <Skeleton class="size-5 shrink-0" />
          <span><SkeletonText class="w-40" /></span>
        </div>
      </CardContent>
      <CardFooter class="flex justify-center">
        <Skeleton class="h-10 w-40" />
      </CardFooter>
    </Card>
  </LoadingRegion>
</template>
