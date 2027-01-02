<script setup lang="ts">
import { ChevronDown, Repeat2 } from 'lucide-vue-next'
import { ref, useId } from 'vue'

import { Button } from '@/components/ui/button'

/** Folds away how a transaction repeats. Opening it turns repeating on. */
const props = defineProps<{
  /** What is being edited always repeats. */
  always?: boolean
}>()
const enabled = defineModel<boolean>({ required: true })
const open = ref(enabled.value)
const panelId = useId()

const toggle = () => {
  open.value = !open.value
  if (open.value) enabled.value = true
}
const stop = () => {
  open.value = false
  enabled.value = false
}
</script>

<template>
  <div class="border-border border-t">
    <button
      type="button"
      class="focus-visible:ring-ring flex min-h-12 w-full items-center gap-3 rounded-md text-left focus-visible:ring-2 focus-visible:outline-hidden"
      :aria-expanded="open"
      :aria-controls="open ? panelId : undefined"
      @click="toggle"
    >
      <Repeat2 class="text-muted-foreground size-5" />
      <span class="flex-1">Repeat</span>
      <span class="text-muted-foreground text-sm">{{ enabled ? 'On' : 'Never' }}</span>
      <ChevronDown
        class="text-muted-foreground size-4.5 transition-transform"
        :class="open && 'rotate-180'"
      />
    </button>
    <div v-if="open" :id="panelId" class="bg-muted space-y-3.5 rounded-md p-3.5">
      <slot />
      <Button
        v-if="!props.always"
        type="button"
        variant="link"
        class="text-accent-typography h-11 px-0"
        @click="stop"
      >
        Don't repeat
      </Button>
    </div>
  </div>
</template>
