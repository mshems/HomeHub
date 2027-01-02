<script setup lang="ts">
import RecipeTextToolbar from './RecipeTextToolbar.vue'
import Highlight from '@tiptap/extension-highlight'
import Typography from '@tiptap/extension-typography'
import StarterKit from '@tiptap/starter-kit'
import { useEditor, EditorContent, type Content } from '@tiptap/vue-3'
import { watch } from 'vue'

import '@/assets/recipe-text.scss'

/**
 * The recipe's text. Its toolbar is above it, except on phones, where the page shows one above the
 * keyboard for the exposed `editor`.
 */
const model = defineModel<string>()
const editor = useEditor({
  extensions: [StarterKit, Highlight, Typography],
  // Formatting chosen before tapping into the text applies to its end, not to the first title.
  onCreate: ({ editor }) => {
    editor.commands.setTextSelection(editor.state.doc.content.size)
  },
  onUpdate: ({ editor }) => {
    model.value = editor.getHTML()
  },
  editorProps: {
    attributes: {
      role: 'textbox',
      'aria-multiline': 'true',
      'aria-label': 'Recipe',
      class: 'content min-h-60 max-w-full font-sans text-foreground sm:min-h-80 sm:p-4'
    }
  },
  content: model.value
})

defineExpose({ editor })

watch(
  () => model.value,
  (newValue) => {
    if (editor && editor.value?.getHTML() !== newValue) {
      editor?.value?.commands.setContent(newValue as Content)
    }
  },
  { immediate: true }
)
</script>

<template>
  <div
    class="sm:border-border sm:focus-within:border-ring sm:focus-within:ring-ring/50 sm:rounded-md sm:border-2 sm:focus-within:ring-[3px]"
  >
    <RecipeTextToolbar
      v-if="editor"
      :editor="editor"
      class="border-border rounded-t-md border-b max-sm:hidden"
    />
    <div class="relative">
      <p
        v-if="editor?.isEmpty"
        class="text-muted-foreground pointer-events-none absolute leading-7 sm:p-4"
        aria-hidden="true"
      >
        Write or paste the recipe
      </p>
      <editor-content :editor="editor" class="max-w-full!" />
    </div>
  </div>
</template>

<style lang="scss">
.ProseMirror:focus {
  outline: none;
}
</style>
