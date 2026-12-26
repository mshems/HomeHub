<script setup lang="ts">
import { cva, type VariantProps } from 'class-variance-authority'
import type { HTMLAttributes } from 'vue'

import { cn } from '@/lib/utils'

const cardVariants = cva('rounded-lg', {
  variants: {
    variant: {
      default: 'bg-card text-card-foreground',
      muted: 'bg-muted text-muted-foreground',
      accent: 'bg-accent text-accent-foreground',
      positive: 'bg-positive text-positive-foreground',
      negative: 'bg-negative text-negative-foreground',
      warning: 'bg-warning text-warning-foreground',
      // Outlined rather than bordered, so it takes the same space as the other variants
      pending:
        'bg-warning/10 text-card-foreground outline-1 -outline-offset-1 outline-warning-typography/50'
    },
    hoverable: {
      true: '',
      false: ''
    }
  },
  compoundVariants: [
    { variant: 'default', hoverable: true, class: 'hover:bg-card-focus' },
    { variant: 'muted', hoverable: true, class: 'hover:bg-muted-focus' },
    { variant: 'accent', hoverable: true, class: 'hover:bg-accent-focus' },
    { variant: 'positive', hoverable: true, class: 'hover:bg-positive-focus' },
    { variant: 'negative', hoverable: true, class: 'hover:bg-negative-focus' },
    { variant: 'warning', hoverable: true, class: 'hover:bg-warning-focus' },
    { variant: 'pending', hoverable: true, class: 'hover:bg-warning/25' }
  ],
  defaultVariants: {
    variant: 'default'
  }
})

export type CardVariants = VariantProps<typeof cardVariants>

interface Props {
  variant?: CardVariants['variant']
  hoverable?: CardVariants['hoverable']
  class?: HTMLAttributes['class']
}

const props = defineProps<Props>()
</script>

<template>
  <div :class="cn(cardVariants({ variant, hoverable }), props.class)">
    <slot />
  </div>
</template>
