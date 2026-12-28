<script setup lang="ts">
import { ChevronRight } from 'lucide-vue-next'
import type { RouteLocationRaw } from 'vue-router'

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

defineProps<{ title: string; to: RouteLocationRaw; replace?: boolean }>()
</script>

<template>
  <Card class="w-full">
    <CardHeader class="flex-row items-center justify-between gap-3 pb-4">
      <CardTitle>
        <RouterLink
          :to="to"
          :replace="replace"
          class="hover:text-accent-typography flex items-center gap-1"
        >
          {{ title }}
          <ChevronRight class="size-5" />
        </RouterLink>
      </CardTitle>
      <slot name="action" />
    </CardHeader>
    <CardContent class="flex flex-col gap-3">
      <slot />
    </CardContent>
  </Card>
</template>
