<script setup lang="ts">
import { Heart } from 'lucide-vue-next'

import { Button } from '@/components/ui/button'
import { useRecipes } from '@/composables/recipes'
import type { IRecipe } from '@/lib/models'

const props = defineProps<{ recipe: IRecipe }>()

const { setFavorite } = useRecipes()
const toggle = () =>
  setFavorite(props.recipe.id, !props.recipe.favorite).catch((error) =>
    console.error('Failed to update favorite:', error)
  )
</script>

<template>
  <Button
    variant="ghost"
    size="icon"
    :aria-label="`Favorite ${recipe.title}`"
    :aria-pressed="!!recipe.favorite"
    @click="toggle"
  >
    <Heart
      :size="20"
      :class="recipe.favorite && 'fill-destructive-typography text-destructive-typography'"
    />
  </Button>
</template>
