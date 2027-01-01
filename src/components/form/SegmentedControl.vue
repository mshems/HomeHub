<script setup lang="ts" generic="T extends string | number">
import type { HTMLAttributes } from 'vue'

import { cn } from '@/lib/utils'

/** Picks one of a few options. `label` names the group; the slot follows the options. */
const props = defineProps<{
  options: readonly { value: T; label: string; ariaLabel?: string }[]
  label: string
  size?: 'sm' | 'default'
  /** Shares the full width between the options, tall enough to tap. */
  fill?: boolean
  class?: HTMLAttributes['class']
}>()
const model = defineModel<T>({ required: true })
</script>

<template>
  <div
    :class="
      cn('bg-card font-title flex items-center rounded-lg p-1 text-sm font-medium', props.class)
    "
    role="group"
    :aria-label="label"
  >
    <button
      v-for="option in options"
      :key="option.value"
      type="button"
      class="focus-visible:ring-ring rounded-md tabular-nums focus-visible:ring-2 focus-visible:outline-hidden"
      :class="[
        fill ? 'min-h-11 flex-auto px-1.5' : size === 'sm' ? 'px-2.5 py-1' : 'px-3 py-1.5',
        option.value === model
          ? 'bg-accent text-accent-foreground'
          : 'text-muted-foreground hover:text-foreground'
      ]"
      :aria-pressed="option.value === model"
      :aria-label="option.ariaLabel"
      @click="model = option.value"
    >
      {{ option.label }}
    </button>
    <slot />
  </div>
</template>
