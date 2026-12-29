<script setup lang="ts">
import { breakpointsTailwind, useBreakpoints } from '@vueuse/core'
import { Check, ChevronDown } from 'lucide-vue-next'
import { RouterLink, useRoute } from 'vue-router'

import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger
} from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import CategoryTile from '@/components/ui/icon/CategoryTile.vue'
import type { ICategory } from '@/lib/models'

/** The title of a category's page, which opens a list of them all to switch to. */
defineProps<{ id: string; name: string; categories: ICategory[] }>()

const route = useRoute()
// A dialog on small screens, and a menu below the title on others.
const small = useBreakpoints(breakpointsTailwind).smaller('sm')

// Links replace the page, as changing the month does, so that Back leaves the categories.
const linkTo = (id: string) => ({ name: 'category-detail', params: { id }, query: route.query })
</script>

<template>
  <component :is="small ? Dialog : DropdownMenu">
    <component
      :is="small ? DialogTrigger : DropdownMenuTrigger"
      class="group hover:bg-foreground/5 focus-visible:ring-ring -m-1 flex min-w-0 items-center gap-3 rounded-lg p-1 pr-2 text-left capitalize focus-visible:ring-2 focus-visible:outline-hidden"
      title="Switch category"
    >
      <CategoryTile :category="id" />
      <span class="min-w-0 break-words">{{ name }}</span>
      <ChevronDown
        class="text-muted-foreground size-6 shrink-0 transition-transform group-data-[state=open]:rotate-180"
        aria-hidden="true"
      />
    </component>

    <DialogContent
      v-if="small"
      class="max-h-[calc(100dvh-2rem)] grid-rows-[auto_minmax(0,1fr)] gap-3 p-4"
    >
      <DialogHeader class="text-left"
        ><DialogTitle>Switch category</DialogTitle
        ><DialogDescription class="sr-only"
          >Choose the category to show.</DialogDescription
        ></DialogHeader
      >
      <ul class="-mx-2 overflow-y-auto">
        <li v-for="category in categories" :key="category.id">
          <DialogClose as-child>
            <RouterLink
              :to="linkTo(category.id)"
              replace
              class="hover:bg-foreground/5 focus-visible:ring-ring flex items-center gap-3 rounded-md px-2 py-1.5 focus-visible:ring-2 focus-visible:outline-hidden focus-visible:ring-inset"
              :class="category.id === id && 'bg-foreground/10 font-semibold'"
            >
              <CategoryTile :category="category.id" class="size-9" />
              <span class="min-w-0 grow truncate capitalize">{{ category.name }}</span>
              <Check v-if="category.id === id" class="size-5 shrink-0" aria-hidden="true" />
            </RouterLink>
          </DialogClose>
        </li>
      </ul>
    </DialogContent>

    <DropdownMenuContent
      v-else
      align="start"
      :align-offset="4"
      class="max-h-(--reka-dropdown-menu-content-available-height) min-w-56 overflow-y-auto"
    >
      <DropdownMenuItem v-for="category in categories" :key="category.id" as-child>
        <RouterLink :to="linkTo(category.id)" replace class="cursor-pointer gap-3">
          <CategoryTile :category="category.id" class="size-7 rounded-md" />
          <span class="grow capitalize">{{ category.name }}</span>
          <Check v-if="category.id === id" class="size-4 shrink-0" aria-hidden="true" />
        </RouterLink>
      </DropdownMenuItem>
    </DropdownMenuContent>
  </component>
</template>
