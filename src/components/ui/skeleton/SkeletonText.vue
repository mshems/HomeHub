<script setup lang="ts">
import Skeleton from './Skeleton.vue'
import type { HTMLAttributes } from 'vue'

import { cn } from '@/lib/utils'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<!--
  Stands in for a piece of text, inside the element that will hold it. Sized by that element's font
  and leaving its line height alone, so nothing moves when the text arrives.
-->
<template>
  <Skeleton
    :class="cn('inline-block h-[0.75em] max-w-full rounded-sm align-middle', props.class)"
  />
</template>
