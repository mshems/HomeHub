<script setup lang="ts">
import { Card } from '@/components/ui/card'
import { Skeleton, SkeletonText } from '@/components/ui/skeleton'

/** `overview` leaves out the button, as MealPrepMeal does. */
defineProps<{ overview?: boolean }>()
</script>

<!-- Laid out like MealPrepMeal. -->
<template>
  <Card class="w-full sm:w-64">
    <Skeleton class="h-24 rounded-t-md rounded-b-none" />
    <div class="px-3 py-3"><SkeletonText class="w-32" /></div>
    <div class="px-3 pb-5"><Skeleton v-if="!overview" class="h-8 w-32" /></div>
  </Card>
</template>
