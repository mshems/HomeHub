<script setup lang="ts">
import { ChevronRight } from 'lucide-vue-next'
import type { Component } from 'vue'
import { RouterLink, type RouteLocationRaw } from 'vue-router'

/** A line of a detail page: an icon, what it says, and optionally a value on the right. */
defineProps<{
  icon?: Component
  iconClass?: string
  to?: RouteLocationRaw
  /** Keeps the chevron at the far right even when there is a value. */
  chevronLast?: boolean
}>()
</script>

<template>
  <component
    :is="to ? RouterLink : 'div'"
    v-bind="to ? { to } : {}"
    class="block"
    :class="to && 'hover:text-accent-typography'"
  >
    <div class="flex items-center gap-3">
      <slot name="icon">
        <component :is="icon" :size="20" class="shrink-0" :class="iconClass" aria-hidden="true" />
      </slot>
      <!-- By default the chevron follows the text when there is a value, and is far right otherwise. -->
      <template v-if="$slots.value">
        <span class="flex items-center gap-1">
          <slot />
          <ChevronRight
            v-if="to && !chevronLast"
            :size="16"
            class="text-muted-foreground shrink-0"
          />
        </span>
        <span class="ml-auto flex items-center"><slot name="value" /></span>
        <ChevronRight v-if="to && chevronLast" :size="16" class="text-muted-foreground shrink-0" />
      </template>
      <template v-else>
        <slot />
        <ChevronRight v-if="to" :size="16" class="text-muted-foreground ml-auto shrink-0" />
      </template>
    </div>
    <!-- Lined up with the text rather than the icon. -->
    <div v-if="$slots.below" class="ml-8"><slot name="below" /></div>
  </component>
</template>
