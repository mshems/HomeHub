<script setup lang="ts">
import { ChefHat, House, UtensilsCrossed, Wallet } from 'lucide-vue-next'
import { useRoute } from 'vue-router'

import { useAuth } from '@/composables/auth'

const sections = [
  { key: 'home', label: 'Home', icon: House, to: { name: 'dashboard' } },
  { key: 'finance', label: 'Finance', icon: Wallet, to: { name: 'transactions-list' } },
  { key: 'recipes', label: 'Recipes', icon: ChefHat, to: { name: 'recipes-list' } },
  { key: 'mealprep', label: 'Meals', icon: UtensilsCrossed, to: { name: 'meal-prep' } }
]

const route = useRoute()
const { authorized } = useAuth()

// Choosing the page you are already on scrolls back to its top.
const onSelect = (isCurrent: boolean) => {
  if (isCurrent) window.scrollTo({ top: 0, behavior: 'smooth' })
}
</script>

<template>
  <nav v-if="authorized" aria-label="Main" class="hidden gap-1 sm:flex">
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
        <component :is="section.icon" class="size-4" />
        {{ section.label }}
      </a>
    </RouterLink>
  </nav>
</template>
