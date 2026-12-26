<script setup lang="ts">
import { CircleAlert, LoaderCircle } from 'lucide-vue-next'
import type { Component } from 'vue'

import { cn } from '@/lib/utils'

withDefaults(
  defineProps<{ kind?: 'loading' | 'empty' | 'error'; icon?: Component; iconColor?: string }>(),
  { kind: 'empty' }
)
</script>

<template>
  <div
    :role="kind === 'error' ? 'alert' : 'status'"
    class="flex flex-col items-center gap-3 px-3 py-5 text-center"
    :class="kind === 'error' ? 'text-negative-typography' : 'text-muted-foreground'"
  >
    <div class="flex items-center justify-center gap-2">
      <component
        :is="icon || (kind === 'loading' ? LoaderCircle : CircleAlert)"
        :class="
          cn(
            'size-5 shrink-0',
            kind === 'loading' && 'animate-spin',
            kind === 'empty' && 'text-warning-typography',
            iconColor
          )
        "
      />
      <p><slot /></p>
    </div>
    <slot name="action" />
  </div>
</template>
