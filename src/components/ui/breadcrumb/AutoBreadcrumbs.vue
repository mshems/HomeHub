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
  noDashboard: {
    type: Boolean,
    default: false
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
    <BreadcrumbList>
      <template v-if="!noDashboard">
        <BreadcrumbItem>
          <BreadcrumbLink as-child>
            <a :href="href('/')" @click="onCrumb($event, '/')"> Dashboard </a>
          </BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbSeparator />
      </template>
      <template v-for="[k, v] in Object.entries(items)" :key="k">
        <BreadcrumbItem>
          <BreadcrumbLink as-child>
            <a :href="href(v)" @click="onCrumb($event, v)"> {{ k }} </a>
          </BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbSeparator />
      </template>
      <BreadcrumbItem>
        <BreadcrumbPage>{{ page }}</BreadcrumbPage>
      </BreadcrumbItem>
    </BreadcrumbList>
  </Breadcrumb>
</template>
