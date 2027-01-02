<script setup lang="ts">
import { addSection, getSections, toggleHeading } from './recipeSections'
import type { Editor } from '@tiptap/vue-3'
import { Bold, Heading, List, ListOrdered, Plus, Undo2 } from 'lucide-vue-next'
import { computed } from 'vue'

import { Button } from '@/components/ui/button'

/** Formats the recipe's text, and adds the sections that it does not have yet. */
const props = defineProps<{ editor: Editor }>()

const sections = computed(() => getSections(props.editor.state.doc))
const isActive = (name: string) => props.editor.isFocused && props.editor.isActive(name)
const tools = computed(() => [
  {
    label: 'Heading',
    icon: Heading,
    active: isActive('heading'),
    run: () => toggleHeading(props.editor)
  },
  {
    label: 'Bullets',
    icon: List,
    active: isActive('bulletList'),
    run: () => props.editor.chain().focus().toggleBulletList().run()
  },
  {
    label: 'Numbers',
    icon: ListOrdered,
    active: isActive('orderedList'),
    run: () => props.editor.chain().focus().toggleOrderedList().run()
  },
  {
    label: 'Bold',
    icon: Bold,
    active: isActive('bold'),
    run: () => props.editor.chain().focus().toggleBold().run()
  }
])
const canUndo = computed(() => props.editor.can().undo())
</script>

<template>
  <!-- Pressing a button would otherwise take the cursor out of the text, and hide the keyboard. -->
  <div class="bg-muted space-y-2 p-2" @mousedown.prevent>
    <div class="flex gap-2">
      <Button
        v-if="!sections.ingredients"
        type="button"
        variant="highlight"
        class="h-11 px-3"
        aria-label="Add Ingredients"
        @click="addSection(editor, 'Ingredients')"
      >
        <Plus :size="16" class="mr-1.5" /> Ingredients
      </Button>
      <Button
        v-if="!sections.steps"
        type="button"
        variant="highlight"
        class="h-11 px-3"
        aria-label="Add Steps"
        @click="addSection(editor, 'Steps')"
      >
        <Plus :size="16" class="mr-1.5" /> Steps
      </Button>
      <Button
        type="button"
        variant="highlight"
        class="h-11 px-3"
        aria-label="Add other section"
        @click="addSection(editor)"
      >
        <Plus :size="16" class="mr-1.5" /> Other section
      </Button>
    </div>
    <div role="toolbar" aria-label="Formatting" class="grid grid-cols-5 gap-1">
      <Button
        v-for="tool in tools"
        :key="tool.label"
        type="button"
        :variant="tool.active ? 'accent' : 'ghost'"
        class="h-13 flex-col gap-1 p-0 text-xs"
        :aria-pressed="tool.active"
        @click="tool.run"
      >
        <component :is="tool.icon" :size="20" class="shrink-0" /> {{ tool.label }}
      </Button>
      <Button
        type="button"
        variant="ghost"
        class="h-13 flex-col gap-1 p-0 text-xs"
        :disabled="!canUndo"
        @click="editor.chain().focus().undo().run()"
      >
        <Undo2 :size="20" class="shrink-0" /> Undo
      </Button>
    </div>
  </div>
</template>
