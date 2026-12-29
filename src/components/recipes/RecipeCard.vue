<script setup lang="ts">
import TagList from './TagList.vue'
import { Soup } from 'lucide-vue-next'

import { Card, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card'
import { type IRecipe } from '@/lib/models'

defineProps<{ recipe: IRecipe; maxTags?: number; match?: string }>()
</script>

<template>
  <Card class="group flex h-full flex-col">
    <template v-if="recipe.image">
      <!-- `loading` comes first, as some browsers start loading as soon as there is a source. -->
      <img
        loading="lazy"
        :src="recipe.image"
        alt=""
        class="bg-muted h-48 w-full rounded-t-md object-cover"
      />
    </template>
    <template v-else>
      <div class="bg-accent/40 flex h-48 items-center justify-center rounded-t-md">
        <Soup class="text-accent-foreground/60 size-12" />
      </div>
    </template>
    <CardHeader>
      <CardTitle>{{ recipe.title }}</CardTitle>
      <CardDescription v-if="match" class="line-clamp-2">“{{ match }}”</CardDescription>
    </CardHeader>
    <CardFooter class="mt-auto w-full">
      <TagList :tags="recipe.tags" :max="maxTags ?? 3" class="w-full" />
    </CardFooter>
  </Card>
</template>
