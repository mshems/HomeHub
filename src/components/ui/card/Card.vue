<script setup lang="ts">
import { cva, type VariantProps } from 'class-variance-authority'
import type { HTMLAttributes } from 'vue'

import { cn } from '@/lib/utils'

const cardVariants = cva('rounded-lg', {
  variants: {
    variant: {
      default: 'bg-card text-card-foreground',
      positive: 'bg-positive text-positive-foreground',
      negative: 'bg-negative text-negative-foreground',
      warning: 'bg-warning text-warning-foreground'
    },
    hoverable: {
      true: '',
      false: ''
    }
  },
  compoundVariants: [
    { variant: 'default', hoverable: true, class: 'hover:bg-card-focus' },
    { variant: 'positive', hoverable: true, class: 'hover:bg-positive-focus' },
    { variant: 'negative', hoverable: true, class: 'hover:bg-negative-focus' },
    { variant: 'warning', hoverable: true, class: 'hover:bg-warning-focus' }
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
