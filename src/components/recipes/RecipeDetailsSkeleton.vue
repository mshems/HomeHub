<script setup lang="ts">
import RecipeTextSkeleton from './RecipeTextSkeleton.vue'

import LoadingRegion from '@/components/layout/LoadingRegion.vue'
import { Card } from '@/components/ui/card'
import { Skeleton, SkeletonText } from '@/components/ui/skeleton'
</script>

<!-- Laid out like RecipeDetails, for a recipe with an image and separate ingredients and steps. -->
<template>
  <LoadingRegion label="Loading recipe..." class="flex flex-col gap-4">
    <Card class="overflow-hidden md:flex">
      <Skeleton
        class="h-64 w-full rounded-none md:aspect-square md:h-auto md:w-1/2 md:self-start"
      />
      <div class="flex min-w-0 flex-1 flex-col gap-4 p-5 sm:p-6">
        <div class="pt-1 text-3xl leading-tight"><SkeletonText class="w-56" /></div>
        <div class="flex gap-2">
          <Skeleton class="h-5.5 w-14 rounded-sm" />
          <Skeleton class="h-5.5 w-18 rounded-sm" />
        </div>
        <div class="flex flex-wrap gap-2">
          <Skeleton class="h-10 w-24" />
          <Skeleton class="h-10 w-44" />
          <Skeleton class="h-10 w-24" />
        </div>
      </div>
    </Card>
    <div class="grid items-start gap-4 md:grid-cols-[2fr_3fr]">
      <Card class="min-w-0 p-5 sm:p-6"><RecipeTextSkeleton :lines="6" /></Card>
      <Card class="min-w-0 p-5 sm:p-6"><RecipeTextSkeleton :lines="6" /></Card>
    </div>
  </LoadingRegion>
</template>
