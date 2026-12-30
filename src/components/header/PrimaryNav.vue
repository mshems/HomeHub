<script setup lang="ts">
import { useRoute } from 'vue-router'

import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { useAuth } from '@/composables/auth'

import HeaderIcon, { type HeaderIconName } from './HeaderIcon.vue'

withDefaults(defineProps<{ placement?: 'header' | 'mobile' }>(), { placement: 'header' })

const sections: { key: string; label: string; icon: HeaderIconName; to: { name: string } }[] = [
  { key: 'home', label: 'Home', icon: 'house', to: { name: 'dashboard' } },
  { key: 'finance', label: 'Finance', icon: 'wallet', to: { name: 'finance' } },
  { key: 'recipes', label: 'Recipes', icon: 'chef-hat', to: { name: 'recipes-list' } },
  { key: 'mealprep', label: 'Meals', icon: 'utensils-crossed', to: { name: 'meal-prep' } }
]

const route = useRoute()
// Shown while the session is being checked, as its pages ask to log in by themselves if needed.
const { signedOut } = useAuth()

// Choosing the page you are already on scrolls back to its top.
const onSelect = (isCurrent: boolean) => {
  if (isCurrent) window.scrollTo({ top: 0, behavior: 'smooth' })
}
</script>

<template>
  <DropdownMenu v-if="!signedOut && placement === 'mobile'">
    <DropdownMenuTrigger as-child>
      <Button
        variant="ghost"
        size="icon"
        class="data-[state=open]:bg-foreground/10 sm:hidden"
        aria-label="Navigation"
      >
        <HeaderIcon name="layout-grid" />
      </Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent
      align="end"
      :side-offset="8"
      class="border-border w-52 border p-1.5 shadow-lg"
    >
      <!-- A plain RouterLink: with `custom`, the menu's attributes and listeners are dropped. -->
      <DropdownMenuItem
        v-for="section in sections"
        :key="section.key"
        as-child
        class="focus:bg-foreground/10 min-h-11 cursor-pointer gap-3 rounded-md px-3 text-base font-medium"
        :class="
          route.meta.section === section.key
            ? 'text-primary focus:text-primary'
            : 'text-muted-foreground focus:text-foreground'
        "
      >
        <RouterLink
          :to="section.to"
          :aria-current="route.meta.section === section.key ? 'page' : undefined"
          @click="onSelect(route.name === section.to.name)"
        >
          <HeaderIcon :name="section.icon" class="size-5" />
          {{ section.label }}
        </RouterLink>
      </DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>
  <nav v-else-if="!signedOut" aria-label="Main" class="hidden gap-1 sm:flex">
    <RouterLink
      v-for="section in sections"
      :key="section.key"
      v-slot="{ href, navigate, isExactActive }"
      :to="section.to"
      custom
    >
      <a
        :href="href"
        :aria-current="route.meta.section === section.key ? 'page' : undefined"
        class="focus-visible:ring-ring flex items-center rounded-md font-medium transition-colors focus-visible:ring-2 focus-visible:outline-hidden"
        :class="[
          'gap-2 px-3 py-2 text-sm',
          route.meta.section === section.key
            ? 'text-primary'
            : 'text-muted-foreground hover:text-foreground'
        ]"
        @click="
          (event) => {
            onSelect(isExactActive)
            navigate(event)
          }
        "
      >
        <HeaderIcon :name="section.icon" class="size-4" />
        {{ section.label }}
      </a>
    </RouterLink>
  </nav>
</template>
