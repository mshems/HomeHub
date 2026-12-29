<script setup lang="ts">
import { computed } from 'vue'

import { Badge } from '@/components/ui/badge'

const props = defineProps<{
  tags?: string[]
  /** How many to show before counting the rest. */
  max?: number
  small?: boolean
  badgeClass?: string
}>()

const visible = computed(() => props.tags?.slice(0, props.max) ?? [])
const hidden = computed(() => (props.tags?.length ?? 0) - visible.value.length)
</script>

<template>
  <div class="flex flex-wrap" :class="small ? 'gap-1' : 'gap-2'">
    <Badge
      v-for="tag in visible"
      :key="tag"
      variant="secondary"
      :class="[small && 'text-xs', badgeClass]"
    >
      {{ tag }}
    </Badge>
    <span v-if="hidden" class="text-muted-foreground" :class="small ? 'text-xs' : 'text-sm'">
      +{{ hidden }} more
    </span>
  </div>
</template>
