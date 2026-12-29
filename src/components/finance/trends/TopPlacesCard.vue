<script setup lang="ts">
import { DateTime } from 'luxon'
import { computed } from 'vue'

import LoadingRegion from '@/components/layout/LoadingRegion.vue'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import CategoryTile from '@/components/ui/icon/CategoryTile.vue'
import { Skeleton, SkeletonText } from '@/components/ui/skeleton'
import { formatBalance } from '@/lib/balance'
import type { ICategory, ITransaction } from '@/lib/models'
import { getTopPlaces } from '@/lib/trends'

const props = defineProps<{
  transactions: ITransaction[]
  /** Finished months to cover. */
  months: number
  /** Only this category, instead of all spending. */
  category?: ICategory
  loading?: boolean
}>()

const places = computed(() => getTopPlaces(props.transactions, props.months, props.category?.id))
const range = computed(() => {
  const end = DateTime.now().startOf('month')
  const month = (monthsAgo: number) => end.minus({ months: monthsAgo }).toFormat('LLL yyyy')
  return `${month(props.months)} – ${month(1)}`
})
const money = (amount: number) => formatBalance(amount, true, 0)
</script>

<template>
  <Card>
    <CardHeader class="p-4 sm:p-6 sm:pb-4">
      <CardTitle>Top Spending</CardTitle>
      <p class="text-muted-foreground font-serif text-sm">
        <template v-if="category"
          ><span class="capitalize">{{ category.name }}</span
          >, </template
        >{{ range }}
      </p>
    </CardHeader>
    <CardContent class="p-4 pt-0 sm:p-6 sm:pt-0">
      <LoadingRegion v-if="loading" label="Loading top spending..." class="flex flex-col gap-3">
        <div v-for="row in 8" :key="row" class="flex items-center gap-3">
          <Skeleton class="size-8 shrink-0 rounded-lg" />
          <div class="min-w-0 grow">
            <div class="flex items-baseline justify-between gap-2">
              <span><SkeletonText class="w-36" /></span>
              <span><SkeletonText class="w-12" /></span>
            </div>
            <Skeleton class="mt-1 h-1.5 rounded-full" :style="{ width: `${100 - row * 10}%` }" />
          </div>
        </div>
      </LoadingRegion>
      <p v-else-if="!places.length" class="text-muted-foreground text-sm">Nothing was spent.</p>
      <ol v-else class="flex flex-col gap-3">
        <li v-for="place in places" :key="place.name" class="flex items-center gap-3">
          <CategoryTile :category="place.category" class="size-8" />
          <div class="min-w-0 grow">
            <div class="flex items-baseline gap-2">
              <span class="truncate font-medium">{{ place.name }}</span>
              <span class="text-muted-foreground shrink-0 font-serif text-sm">
                {{ place.count }} {{ place.count === 1 ? 'time' : 'times' }}
              </span>
              <span class="ml-auto font-medium tabular-nums">{{ money(place.total) }}</span>
            </div>
            <div
              class="bg-accent-typography mt-1 h-1.5 rounded-full"
              :style="{ width: `${(place.total / places[0].total) * 100}%` }"
            />
          </div>
        </li>
      </ol>
    </CardContent>
  </Card>
</template>
