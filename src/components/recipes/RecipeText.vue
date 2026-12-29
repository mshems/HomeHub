<script setup lang="ts">
import { computed, h, type VNodeChild } from 'vue'

import '@/assets/recipe-text.scss'

/** Shows text written in the recipe editor, without loading the editor. */
const props = defineProps<{ html: string }>()

// What the editor can write. Attributes are left out, apart from where a numbered list starts.
const TAGS = /^(p|h[1-6]|ul|ol|li|blockquote|pre|code|strong|b|em|i|s|mark|br|hr)$/
const HIDDEN = /^(script|style|template|title)$/

const render = (node: Node): VNodeChild => {
  if (node.nodeType === Node.TEXT_NODE) return node.textContent
  if (!(node instanceof Element)) return null
  const tag = node.localName
  if (HIDDEN.test(tag)) return null
  const children = Array.from(node.childNodes, render)
  if (!TAGS.test(tag)) return children
  if (tag === 'br' || tag === 'hr') return h(tag)
  // Blank lines keep their height, as in the editor.
  if (tag === 'p' && !children.length) return h('p', h('br'))
  const start = tag === 'ol' && Number(node.getAttribute('start'))
  return h(tag, start ? { start } : null, children)
}

const content = computed(() => {
  // Parsing into a separate document neither runs scripts nor loads images.
  const { body } = new DOMParser().parseFromString(props.html, 'text/html')
  return Array.from(body.childNodes, render)
})
const Content = () => content.value
</script>

<template>
  <div class="content text-foreground max-w-full rounded-md p-4 font-sans break-words">
    <Content />
  </div>
</template>
