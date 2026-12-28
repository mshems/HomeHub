<script setup lang="ts">
import { Button } from '../ui/button'
import { ChefHat, ChevronRight, Link, X } from 'lucide-vue-next'
import { computed } from 'vue'
import { RouterLink } from 'vue-router'

import MealIcon from '@/components/ui/icon/MealIcon.vue'
import { getRecipe } from '@/composables/recipes'
import type { IMeal } from '@/lib/models'

const emit = defineEmits(['remove'])
const props = defineProps<{ meal: IMeal; removable?: boolean; overview?: boolean }>()
let recipe: any = undefined
if (props.meal.recipe) {
  recipe = getRecipe(props.meal.recipe.id)
}

const picture = computed(() => {
  const { meal, overview } = props
  if (overview || !(meal.recipe || meal.link)) return { is: 'div', attrs: {} }
  return meal.recipe
    ? {
        is: RouterLink,
        attrs: {
          to: { name: 'recipe-detail', params: { id: meal.recipe.id } },
          'aria-label': `View recipe for ${meal.label}`
        }
      }
    : {
        is: 'a',
        attrs: {
          href: meal.link,
          target: '_blank',
          rel: 'noopener',
          'aria-label': `Open ${meal.label}`
        }
      }
})
// Elsewhere the row opens the editor, which following a link should not.
const onPictureClick = (event: MouseEvent) => {
  if (picture.value.is !== 'div') event.stopPropagation()
}
</script>

<template>
  <div
    class="hover:bg-foreground/5 relative flex w-full items-center gap-2 rounded-lg transition-colors sm:gap-3"
  >
    <!-- In the dashboard overview the whole row links to the recipe or source. -->
    <template v-if="overview">
      <RouterLink
        v-if="meal.recipe"
        :to="{ name: 'recipe-detail', params: { id: meal.recipe.id } }"
        class="focus-visible:ring-ring absolute inset-0 z-20 rounded-lg focus-visible:ring-2"
        :aria-label="meal.recipe.title"
      />
      <a
        v-else-if="meal.link"
        :href="meal.link"
        target="_blank"
        rel="noopener"
        class="focus-visible:ring-ring absolute inset-0 z-20 rounded-lg focus-visible:ring-2"
        :aria-label="`Open ${meal.label}`"
      />
    </template>

    <!-- On phones the picture is the way to the recipe or source, as the button does not fit. -->
    <component
      :is="picture.is"
      v-bind="picture.attrs"
      class="bg-accent text-accent-foreground focus-visible:ring-ring grid size-12 shrink-0 place-items-center overflow-hidden rounded-lg focus-visible:ring-2 focus-visible:outline-hidden sm:size-14"
      @click="onPictureClick"
    >
      <img
        v-if="recipe && recipe.image"
        :src="recipe.image"
        alt=""
        class="size-full object-cover"
      />
      <MealIcon v-else :meal="meal.meal" class="size-6" />
    </component>

    <div class="min-w-0 grow">
      <div class="text-muted-foreground text-sm capitalize">{{ meal.meal }}</div>
      <div class="leading-snug font-medium break-words">
        {{ recipe ? recipe.title : meal.label }}
      </div>
      <div v-if="meal.notes" class="text-muted-foreground text-sm break-words">
        {{ meal.notes }}
      </div>
    </div>

    <template v-if="overview">
      <ChevronRight v-if="meal.recipe" class="text-muted-foreground size-5 shrink-0" />
      <Link v-else-if="meal.link" class="text-muted-foreground size-5 shrink-0" />
    </template>
    <div v-else class="flex shrink-0">
      <Button
        v-if="recipe"
        size="icon"
        variant="ghostaccent"
        class="hidden sm:inline-flex"
        as-child
      >
        <RouterLink
          :to="{ name: 'recipe-detail', params: { id: meal.recipe!.id } }"
          aria-label="View recipe"
          title="View recipe"
          @click.stop
        >
          <ChefHat class="size-5" />
        </RouterLink>
      </Button>
      <Button
        v-else-if="meal.link"
        size="icon"
        variant="ghostaccent"
        class="hidden sm:inline-flex"
        as="a"
        :href="meal.link"
        target="_blank"
        rel="noopener"
        aria-label="View link"
        title="View link"
        @click.stop
      >
        <Link class="size-5" />
      </Button>
      <Button
        v-if="removable"
        size="icon"
        variant="ghost"
        class="text-muted-foreground w-8 sm:w-10"
        aria-label="Remove meal"
        title="Remove meal"
        @click.stop="() => emit('remove')"
      >
        <X class="size-5" />
      </Button>
    </div>
  </div>
</template>
