<script setup lang="ts">
import Highlight from '@tiptap/extension-highlight'
import Typography from '@tiptap/extension-typography'
import StarterKit from '@tiptap/starter-kit'
import { useEditor, EditorContent, type Content } from '@tiptap/vue-3'
import { watch } from 'vue'

import '@/assets/recipe-text.scss'

const model = defineModel<string>()
const editor = useEditor({
  extensions: [StarterKit, Highlight, Typography],
  onUpdate: ({ editor }) => {
    model.value = editor.getHTML()
  },
  editorProps: {
    attributes: {
      class:
        'border-2 border-border bg-input content rounded-md font-sans p-4 max-w-full text-foreground focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px]'
    }
  },
  content: model.value
})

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
  <editor-content :editor="editor" class="max-w-full!" />
</template>

<style lang="scss">
.ProseMirror:focus {
  outline: none;
}
</style>
