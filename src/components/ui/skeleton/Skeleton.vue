<script setup lang="ts">
import type { HTMLAttributes } from 'vue'

import { cn } from '@/lib/utils'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<!-- A translucent tint, so that it shows on the page as well as on every kind of card. -->
<template>
  <span
    :class="
      cn('bg-foreground/10 block animate-pulse rounded-md motion-reduce:animate-none', props.class)
    "
  />
</template>
