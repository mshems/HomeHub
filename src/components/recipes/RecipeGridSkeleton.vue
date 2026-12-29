<script setup lang="ts">
import LoadingRegion from '@/components/layout/LoadingRegion.vue'
import { Card, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton, SkeletonText } from '@/components/ui/skeleton'
</script>

<!-- The recipe list's grid, of cards laid out like RecipeCard. -->
<template>
  <LoadingRegion
    label="Loading recipes..."
    class="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4"
  >
    <Card v-for="card in 8" :key="card" class="flex flex-col">
      <Skeleton class="h-48 rounded-t-md rounded-b-none" />
      <CardHeader>
        <CardTitle><SkeletonText class="w-40" /></CardTitle>
      </CardHeader>
      <CardFooter class="gap-2">
        <Skeleton class="h-5.5 w-14 rounded-sm" />
        <Skeleton class="h-5.5 w-18 rounded-sm" />
      </CardFooter>
    </Card>
  </LoadingRegion>
</template>
