<script setup lang="ts">
import { TagIcon } from 'lucide-vue-next'
import { computed, ref, useId, watch } from 'vue'

import CategoryIcon from '@/components/ui/icon/CategoryIcon.vue'
import { InputWithIcon } from '@/components/ui/input'
import type { INameSuggestion } from '@/lib/suggestions'

/** A transaction's name, with suggestions to complete it below. */
defineOptions({ inheritAttrs: false })
const props = defineProps<{ suggestions: INameSuggestion[] }>()
const name = defineModel<string>({ required: true })

const listId = useId()
const open = ref(false)
// None at first, so that Enter saves a new name instead of replacing it.
const highlighted = ref(-1)
const shown = computed(() => open.value && props.suggestions.length > 0)
watch([() => props.suggestions, open], () => (highlighted.value = -1))

const optionId = (index: number) => `${listId}-${index}`
const pick = (suggestion: INameSuggestion) => {
  name.value = suggestion.name
  open.value = false
}
const move = (step: 1 | -1) => {
  if (!shown.value) {
    open.value = true
    return
  }
  // One more stop than there are suggestions: the name as typed.
  const stops = props.suggestions.length + 1
  highlighted.value = ((highlighted.value + 1 + step + stops) % stops) - 1
}
const onKeydown = (event: KeyboardEvent) => {
  if (event.isComposing) return
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault()
    move(event.key === 'ArrowDown' ? 1 : -1)
  } else if (event.key === 'Enter' && shown.value && highlighted.value >= 0) {
    event.preventDefault()
    pick(props.suggestions[highlighted.value])
  } else if (event.key === 'Escape' && shown.value) {
    event.preventDefault()
    open.value = false
  }
}
</script>

<template>
  <div class="relative">
    <InputWithIcon
      v-bind="$attrs"
      v-model="name"
      role="combobox"
      autocomplete="off"
      aria-autocomplete="list"
      :aria-expanded="shown"
      :aria-controls="shown ? listId : undefined"
      :aria-activedescendant="shown && highlighted >= 0 ? optionId(highlighted) : undefined"
      @input="open = true"
      @keydown="onKeydown"
      @blur="open = false"
    >
      <TagIcon class="h-4 w-4" />
    </InputWithIcon>
    <ul
      v-if="shown"
      :id="listId"
      role="listbox"
      aria-label="Past transactions"
      class="bg-popover text-popover-foreground absolute inset-x-0 top-full z-50 mt-1 rounded-md p-1 shadow-md"
    >
      <!-- Pressing the mouse would otherwise blur the input, which closes the list. -->
      <li
        v-for="(suggestion, index) in suggestions"
        :id="optionId(index)"
        :key="suggestion.name"
        role="option"
        :aria-selected="index === highlighted"
        class="text-md flex cursor-default items-center gap-5 rounded-sm px-2 py-1.5 select-none"
        :class="index === highlighted && 'bg-accent text-accent-foreground'"
        @mousedown.prevent
        @mousemove="highlighted = index"
        @click="pick(suggestion)"
      >
        <CategoryIcon :category="suggestion.category" class="size-5 shrink-0" />
        <span class="truncate">{{ suggestion.name }}</span>
      </li>
    </ul>
  </div>
</template>
