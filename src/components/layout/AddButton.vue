<script setup lang="ts">
import { Plus } from 'lucide-vue-next'
import { RouterLink, type RouteLocationRaw } from 'vue-router'

import { Button } from '@/components/ui/button'

/**
 * The one "create" action of a page or widget. Without `to`, it can trigger a dialog.
 * `quiet` is for widgets, so that they do not compete with each other or the page's own action.
 */
defineProps<{ label: string; to?: RouteLocationRaw; quiet?: boolean }>()
</script>

<template>
  <Button
    :variant="quiet ? 'ghostaccent' : 'primary'"
    class="gap-2 px-3"
    :class="quiet && '-mr-3'"
    :aria-label="label"
    :title="label"
    :as="to ? RouterLink : 'button'"
    v-bind="to ? { to } : { type: 'button' }"
  >
    <Plus class="size-5" />
    <span class="hidden sm:inline">Add</span>
  </Button>
</template>
