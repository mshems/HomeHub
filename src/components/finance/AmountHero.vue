<script setup lang="ts">
import { Card } from '@/components/ui/card'
import CategoryIcon from '@/components/ui/icon/CategoryIcon.vue'
import { cn } from '@/lib/utils'
import { balanceVariants, type BalanceVariantProps } from '@/lib/variants'

defineProps<{
  type: BalanceVariantProps['variant']
  categoryId?: string
}>()
</script>

<template>
  <Card
    :class="
      cn(
        balanceVariants({ variant: type }),
        'font-title flex min-h-24 items-center justify-between gap-3 p-6 text-3xl font-semibold sm:p-8 sm:text-4xl'
      )
    "
  >
    <CategoryIcon v-if="categoryId" no-color :category="categoryId" class="size-10" />
    <div class="ml-auto">
      <slot />
    </div>
  </Card>
</template>
