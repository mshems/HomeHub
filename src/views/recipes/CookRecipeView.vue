<script setup lang="ts">
import { useWakeLock } from '@vueuse/core'
import { Check, Sun, X } from 'lucide-vue-next'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'

import StatusMessage from '@/components/layout/StatusMessage.vue'
import { Button } from '@/components/ui/button'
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
const steps = computed(() => lines.value.filter(({ step }) => step))
const current = computed(() => steps.value.findIndex((line) => line.current))

const onNext = () => {
  if (current.value < 0) checked.value = []
  else toggle(steps.value[current.value].index)
}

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
          {{ recipe?.title || 'Recipe' }}
        </h1>
        <span v-if="awake" class="text-muted-foreground flex items-center gap-1.5 pr-2 text-sm">
          <Sun :size="16" /> Screen stays on
        </span>
      </div>

      <StatusMessage v-if="pending" kind="loading">Loading recipe...</StatusMessage>
      <StatusMessage v-else-if="!recipe">Recipe not found.</StatusMessage>
      <StatusMessage v-else-if="!lines.length">This recipe has no text yet.</StatusMessage>
      <div v-else class="flex-1 px-3 pb-6 sm:px-7">
        <template v-for="line in lines" :key="line.index">
          <h2
            v-if="line.kind === 'heading'"
            class="font-title text-muted-foreground px-2 pt-5 pb-1 font-semibold"
          >
            {{ line.text }}
          </h2>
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
              class="mt-0.5 flex size-6 shrink-0 items-center justify-center border-2"
              :class="[
                line.step ? 'rounded-full' : 'rounded-md',
                line.done
                  ? 'bg-accent border-accent text-accent-foreground'
                  : 'border-muted-foreground'
              ]"
            >
              <Check v-if="line.done" :size="16" :stroke-width="3" />
            </span>
            <span class="min-w-0 break-words">{{ line.text }}</span>
          </button>
        </template>
      </div>

      <div v-if="steps.length" class="bg-card sticky bottom-0 px-4 pt-3 pb-5 sm:px-8">
        <Button variant="accent" class="h-14 w-full text-lg" @click="onNext">
          {{ current < 0 ? 'All done. Start over' : `Done with step ${current + 1}` }}
        </Button>
      </div>
    </div>
  </div>
</template>
