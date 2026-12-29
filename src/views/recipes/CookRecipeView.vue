<script setup lang="ts">
import { useWakeLock } from '@vueuse/core'
import { Check, RotateCcw, Sun, X } from 'lucide-vue-next'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'

import LoadingRegion from '@/components/layout/LoadingRegion.vue'
import StatusMessage from '@/components/layout/StatusMessage.vue'
import RecipeTextSkeleton from '@/components/recipes/RecipeTextSkeleton.vue'
import { Button } from '@/components/ui/button'
import { SkeletonText } from '@/components/ui/skeleton'
import { useHistoryState, useNavigation } from '@/composables/navigation'
import { getRecipe } from '@/composables/recipes'
import { getRecipeLines } from '@/lib/recipes'

const props = defineProps<{ id: string }>()
const recipe = getRecipe(props.id)
const { pending } = recipe
const { exit } = useNavigation()

const checked = ref<number[]>([])
useHistoryState('checked', checked)
const toggle = (index: number) => {
  checked.value = checked.value.includes(index)
    ? checked.value.filter((other) => other !== index)
    : [...checked.value, index]
}

const lines = computed(() => {
  const parsed = getRecipeLines(recipe.value?.body)
  const current = parsed.findIndex(({ step }, index) => step && !checked.value.includes(index))
  return parsed.map((line, index) => ({
    ...line,
    index,
    done: checked.value.includes(index),
    current: index === current
  }))
})
// Not every browser allows this, and it can be refused, such as on low battery.
const { isActive: awake, request, release } = useWakeLock()
onMounted(() => request('screen').catch(() => {}))
onBeforeUnmount(() => release().catch(() => {}))
</script>

<template>
  <!-- Covers the app's header, so that only the recipe is on screen. -->
  <div class="bg-card fixed inset-0 z-40 overflow-y-auto">
    <div class="mx-auto flex min-h-full max-w-[800px] flex-col">
      <div class="bg-card sticky top-0 z-10 flex items-center gap-2 px-2 py-3 sm:px-6">
        <Button
          variant="ghost"
          size="icon"
          aria-label="Close cooking mode"
          @click="exit(`/recipes/${id}`)"
        >
          <X :size="24" />
        </Button>
        <h1 class="font-title min-w-0 flex-1 truncate text-lg font-semibold">
          <SkeletonText v-if="pending" class="w-40" />
          <template v-else>{{ recipe?.title || 'Recipe' }}</template>
        </h1>
        <span v-if="awake" class="text-muted-foreground flex items-center gap-1.5 pr-2 text-sm">
          <Sun :size="16" /> Screen stays on
        </span>
      </div>

      <LoadingRegion v-if="pending" label="Loading recipe..." class="space-y-8 px-5 pt-3 sm:px-9">
        <RecipeTextSkeleton :lines="6" class="text-lg" />
        <RecipeTextSkeleton :lines="5" class="text-lg" />
      </LoadingRegion>
      <StatusMessage v-else-if="!recipe">Recipe not found.</StatusMessage>
      <StatusMessage v-else-if="!lines.length">This recipe has no text yet.</StatusMessage>
      <div v-else class="flex-1 px-3 pb-6 sm:px-7">
        <template v-for="line in lines" :key="line.index">
          <h2
            v-if="line.kind === 'heading'"
            class="font-title px-2 pt-8 pb-2 text-2xl font-bold break-words first:pt-3"
          >
            {{ line.text }}
          </h2>
          <p v-else-if="line.kind === 'text'" class="px-2 py-2.5 text-lg break-words">
            {{ line.text }}
          </p>
          <button
            v-else
            type="button"
            :aria-pressed="line.done"
            :aria-current="line.current ? 'step' : undefined"
            class="focus-visible:ring-ring flex min-h-12 w-full items-start gap-4 rounded-lg px-2 text-left focus-visible:ring-2 focus-visible:outline-hidden"
            :class="[
              line.done && 'text-muted-foreground line-through',
              line.current ? 'bg-muted my-1 py-4 text-2xl font-medium' : 'py-2.5 text-lg'
            ]"
            @click="toggle(line.index)"
          >
            <span
              class="mt-0.5 flex size-6 shrink-0 items-center justify-center border-2 text-sm font-semibold"
              :class="[
                line.step ? 'rounded-full' : 'rounded-md',
                line.done
                  ? 'bg-accent border-accent text-accent-foreground'
                  : 'border-muted-foreground'
              ]"
            >
              <Check v-if="line.done" :size="16" :stroke-width="3" />
              <template v-else-if="line.step">{{ line.number }}</template>
            </span>
            <span class="min-w-0 break-words">{{ line.text }}</span>
          </button>
        </template>
        <Button
          variant="secondary"
          class="mt-8 h-12 w-full text-base"
          :disabled="!checked.length"
          @click="checked = []"
        >
          <RotateCcw :size="18" class="mr-2" /> Reset
        </Button>
      </div>
    </div>
  </div>
</template>
