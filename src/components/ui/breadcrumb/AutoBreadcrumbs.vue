<script setup lang="ts">
import { useRouter } from 'vue-router'

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator
} from '@/components/ui/breadcrumb'
import { useNavigation } from '@/composables/navigation'

const props = defineProps({
  page: {
    type: String,
    required: true
  },
  items: {
    type: Object,
    required: true
  },
  // Set on forms, so that following a crumb does not leave them in the history.
  replace: {
    type: Boolean,
    default: false
  }
})

const router = useRouter()
const { up } = useNavigation()
const href = (target: string) => router.resolve(target).href

const onCrumb = (event: MouseEvent, target: string) => {
  // Leave modified clicks to the browser so crumbs can still open in a new tab.
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  event.preventDefault()
  up(target, { replace: props.replace })
}
</script>

<template>
  <Breadcrumb class="font-title font-medium">
    <BreadcrumbList class="flex-nowrap">
      <template v-for="[k, v] in Object.entries(items)" :key="k">
        <BreadcrumbItem class="max-w-[40%] min-w-0 shrink-0">
          <BreadcrumbLink as-child>
            <a :href="href(v)" class="truncate" @click="onCrumb($event, v)"> {{ k }} </a>
          </BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbSeparator />
      </template>
      <BreadcrumbItem class="min-w-0">
        <BreadcrumbPage class="truncate">{{ page }}</BreadcrumbPage>
      </BreadcrumbItem>
    </BreadcrumbList>
  </Breadcrumb>
</template>
