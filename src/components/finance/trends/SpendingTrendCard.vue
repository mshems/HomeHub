<script setup lang="ts">
import { onClickOutside } from '@vueuse/core'
import { ChevronDown, ChevronRight } from 'lucide-vue-next'
import { computed, ref, useTemplateRef, watch } from 'vue'

import { Card, CardContent } from '@/components/ui/card'
import CategoryIcon from '@/components/ui/icon/CategoryIcon.vue'
import { formatBalance } from '@/lib/balance'
import { categoryColors } from '@/lib/icons'
import type { ICategory, ITransaction } from '@/lib/models'
import { getFinishedAverage, getSpendingTrend, type ITrendLayer } from '@/lib/trends'

const props = defineProps<{
  transactions: ITransaction[]
  categories: ICategory[]
  /** Finished months to show, before the current one. */
  months: number
}>()
/** What the bars are split by. */
const split = defineModel<'category' | 'type'>('split', { required: true })
/** The category to pick out of the bars, if any. */
const focus = defineModel<string | undefined>('focus', { required: true })

const splits = [
  { value: 'category', label: 'By category' },
  { value: 'type', label: 'Needs and wants' }
] as const
const typeColors: Record<string, string> = {
  need: 'text-chart-warning',
  want: 'text-chart-negative',
  save: 'text-chart-positive'
}

const trend = computed(() => getSpendingTrend(props.transactions, props.categories, props.months))
const current = computed(() => trend.value.months.length - 1)

const SMALLER = 'smaller'
const add = (layers: ITrendLayer[]) =>
  trend.value.months.map((_, index) => layers.reduce((sum, { totals }) => sum + totals[index], 0))
const focused = computed(() =>
  split.value === 'category'
    ? [...trend.value.largest, ...trend.value.smaller].find(({ id }) => id === focus.value)
    : undefined
)
// The picked category goes to the bottom, where its months line up.
const layers = computed<ITrendLayer[]>(() => {
  if (split.value === 'type') return trend.value.types
  const others = trend.value.smaller.filter(({ id }) => id !== focused.value?.id)
  return [
    ...(focused.value ? [focused.value] : []),
    ...trend.value.largest.filter(({ id }) => id !== focused.value?.id),
    ...(others.length ? [{ id: SMALLER, name: 'Smaller', totals: add(others) }] : [])
  ]
})
const income = computed(() => (split.value === 'type' ? trend.value.income : undefined))
const smallerTotals = computed(() => add(trend.value.smaller))
const layerColor = (id: string) =>
  typeColors[id] ?? categoryColors[id] ?? (id === SMALLER ? 'text-muted-foreground/60' : '')

// Round gridlines, at most four of them above zero.
const step = computed(() => {
  const highest = Math.max(1, ...trend.value.totals, ...(income.value ?? []))
  const power = 10 ** Math.floor(Math.log10(highest / 4))
  return [1, 2, 2.5, 5, 10].map((n) => n * power).find((n) => n * 4 >= highest) ?? highest
})
const top = computed(
  () =>
    Math.ceil(Math.max(1, ...trend.value.totals, ...(income.value ?? [])) / step.value) * step.value
)
const ticks = computed(() =>
  Array.from({ length: Math.round(top.value / step.value) + 1 }, (_, index) => index * step.value)
)
const height = (amount: number) => `${(amount / top.value) * 100}%`

// Pointing at a month previews its amounts; choosing it keeps them until it is chosen again.
const pointed = ref<number>()
const chosen = ref<number>()
const active = computed(() => pointed.value ?? chosen.value)
const reset = () => (pointed.value = chosen.value = undefined)
watch(() => props.months, reset)
onClickOutside(useTemplateRef<HTMLElement>('content'), reset)
const point = (event: PointerEvent, index: number) => {
  if (event.pointerType === 'mouse') pointed.value = index
}
const choose = (index: number) => (chosen.value = chosen.value === index ? undefined : index)

const money = (amount: number) => formatBalance(amount, true, 0)
const shown = (totals: number[]) =>
  money(active.value === undefined ? getFinishedAverage(totals) : totals[active.value])
const period = computed(() => {
  if (active.value === undefined) return 'Monthly average'
  const month = trend.value.months[active.value].toFormat('LLLL yyyy')
  return active.value === current.value ? `${month}, so far` : month
})
const headline = computed(() => focused.value?.totals ?? trend.value.totals)

// With many months only some are named.
const every = computed(() => (props.months <= 12 ? 1 : props.months <= 24 ? 3 : 6))
const axis = computed(() =>
  trend.value.months.map((month) => ({
    key: month.toISODate()!,
    name: (month.month - 1) % every.value ? '' : month.monthShort!,
    year: month.month === 1 ? month.toFormat('yyyy') : ''
  }))
)

const expanded = ref(false)
const pick = (id: string) => (focus.value = focus.value === id ? undefined : id)

const monthLink = computed(() => {
  if (chosen.value === undefined) return
  const { month, year, monthLong } = trend.value.months[chosen.value]
  return {
    label: `View ${monthLong} transactions`,
    to: {
      name: 'transactions-list',
      query: { m: month, y: year, ...(focused.value && { category: focused.value.id }) }
    }
  }
})
const categoryLink = computed(() => {
  if (!focused.value) return
  const { month, year } = trend.value.months[chosen.value ?? current.value]
  return {
    label: `Open ${focused.value.name}`,
    to: { name: 'category-detail', params: { id: focused.value.id }, query: { m: month, y: year } }
  }
})
const links = computed(() =>
  [monthLink.value, categoryLink.value].flatMap((link) => (link ? [link] : []))
)
</script>

<template>
  <Card>
    <CardContent class="p-4 sm:p-6">
      <div ref="content">
        <div class="flex flex-wrap-reverse items-end justify-between gap-x-3 gap-y-4">
          <div class="font-title min-w-0" aria-live="polite">
            <p class="text-muted-foreground font-sans text-sm">
              <template v-if="focused"
                ><span class="capitalize">{{ focused.name }}</span
                >, </template
              >{{ focused && active === undefined ? 'monthly average' : period }}
            </p>
            <p class="text-3xl font-semibold tabular-nums">{{ shown(headline) }}</p>
          </div>
          <div
            class="bg-muted font-title flex rounded-lg p-1 text-sm font-medium"
            role="group"
            aria-label="Split spending"
          >
            <button
              v-for="option in splits"
              :key="option.value"
              type="button"
              class="focus-visible:ring-ring rounded-md px-2.5 py-1 focus-visible:ring-2 focus-visible:outline-hidden"
              :class="
                option.value === split
                  ? 'bg-accent text-accent-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              "
              :aria-pressed="option.value === split"
              @click="split = option.value"
            >
              {{ option.label }}
            </button>
          </div>
        </div>

        <div class="relative mt-6 ml-11 h-56 sm:h-72" @pointerleave="pointed = undefined">
          <template v-for="tick in ticks" :key="tick">
            <span
              class="absolute inset-x-0 h-px"
              :class="tick ? 'bg-chart-grid' : 'bg-foreground/25'"
              :style="{ bottom: height(tick) }"
            />
            <span
              class="text-muted-foreground absolute right-full mr-2 translate-y-1/2 text-xs tabular-nums"
              :style="{ bottom: height(tick) }"
            >
              {{ money(tick) }}
            </span>
          </template>
          <div class="absolute inset-0 flex">
            <button
              v-for="(month, index) in trend.months"
              :key="axis[index].key"
              type="button"
              class="focus-visible:ring-ring relative flex h-full min-w-0 flex-1 items-end justify-center rounded-t focus-visible:ring-2 focus-visible:outline-hidden"
              :class="active === index && 'bg-chart-grid'"
              :aria-pressed="chosen === index"
              :aria-label="`${month.toFormat('LLLL yyyy')}: ${money(headline[index])}`"
              @pointerenter="point($event, index)"
              @click="choose(index)"
            >
              <!-- The current month is lighter, as it is not finished. -->
              <span
                class="flex h-full w-3/5 max-w-8 flex-col-reverse"
                :class="index === current && 'opacity-45'"
              >
                <span
                  v-for="layer in layers.filter(({ totals }) => totals[index] > 0)"
                  :key="layer.id"
                  class="border-card shrink-0 border-t-2 bg-current bg-clip-padding last:rounded-t-md"
                  :class="[
                    layerColor(layer.id),
                    focused && layer.id !== focused.id && 'opacity-25'
                  ]"
                  :style="{ height: height(layer.totals[index]) }"
                />
              </span>
              <span
                v-if="income"
                class="bg-foreground absolute inset-x-[8%] h-0.5 rounded-full"
                :style="{ bottom: height(income[index]) }"
              />
            </button>
          </div>
        </div>
        <div class="text-muted-foreground mt-1.5 ml-11 flex text-xs" aria-hidden="true">
          <span
            v-for="(month, index) in axis"
            :key="month.key"
            class="flex min-w-0 flex-1 flex-col items-center whitespace-nowrap"
            :class="active === index && 'text-foreground font-semibold'"
          >
            <span v-if="months === 12" class="sm:hidden">{{ month.name[0] }}</span>
            <span :class="months === 12 && 'hidden sm:inline'">{{ month.name }}</span>
            <span class="h-4">{{ month.year }}</span>
          </span>
        </div>

        <ul class="mt-4 grid grid-cols-2 gap-x-5 gap-y-1 text-sm sm:grid-cols-3 sm:gap-x-8">
          <template v-if="split === 'category'">
            <li v-for="category in trend.largest" :key="category.id">
              <button
                type="button"
                class="hover:bg-foreground/5 focus-visible:ring-ring -mx-1.5 flex w-[calc(100%+0.75rem)] items-center gap-2 rounded-md px-1.5 py-1.5 text-left focus-visible:ring-2 focus-visible:outline-hidden"
                :class="focused?.id === category.id && 'bg-foreground/5'"
                :aria-pressed="focused?.id === category.id"
                @click="pick(category.id)"
              >
                <CategoryIcon :category="category.id" class="size-4 shrink-0" />
                <span class="truncate capitalize">{{ category.name }}</span>
                <span class="ml-auto font-medium tabular-nums">{{ shown(category.totals) }}</span>
              </button>
            </li>
            <li v-if="trend.smaller.length">
              <button
                type="button"
                class="hover:bg-foreground/5 focus-visible:ring-ring -mx-1.5 flex w-[calc(100%+0.75rem)] items-center gap-2 rounded-md px-1.5 py-1.5 text-left focus-visible:ring-2 focus-visible:outline-hidden"
                :aria-expanded="expanded"
                @click="expanded = !expanded"
              >
                <span class="grid size-4 shrink-0 place-items-center">
                  <span class="size-2.5 rounded-full bg-current" :class="layerColor(SMALLER)" />
                </span>
                <span class="truncate">{{ trend.smaller.length }} smaller</span>
                <ChevronDown class="size-4 shrink-0" :class="expanded && 'rotate-180'" />
                <span class="ml-auto font-medium tabular-nums">{{ shown(smallerTotals) }}</span>
              </button>
            </li>
          </template>
          <template v-else>
            <li v-for="layer in layers" :key="layer.id" class="flex items-center gap-2 py-1.5">
              <span class="size-2.5 rounded-full bg-current" :class="layerColor(layer.id)" />
              {{ layer.name }}
              <span class="ml-auto font-medium tabular-nums">{{ shown(layer.totals) }}</span>
            </li>
            <li v-if="income" class="flex items-center gap-2 py-1.5">
              <span class="bg-foreground h-0.5 w-2.5 rounded-full" />
              Income
              <span class="ml-auto font-medium tabular-nums">{{ shown(income) }}</span>
            </li>
          </template>
        </ul>

        <ul
          v-if="split === 'category' && expanded && trend.smaller.length"
          class="bg-muted mt-2 grid grid-cols-2 gap-x-5 rounded-lg px-3 py-2 text-sm sm:grid-cols-3 sm:gap-x-8"
        >
          <li v-for="category in trend.smaller" :key="category.id">
            <button
              type="button"
              class="hover:bg-foreground/5 focus-visible:ring-ring -mx-1.5 flex w-[calc(100%+0.75rem)] items-center gap-2 rounded-md px-1.5 py-1.5 text-left focus-visible:ring-2 focus-visible:outline-hidden"
              :class="focused?.id === category.id && 'bg-foreground/5'"
              :aria-pressed="focused?.id === category.id"
              @click="pick(category.id)"
            >
              <CategoryIcon :category="category.id" class="size-4 shrink-0" />
              <span class="truncate capitalize">{{ category.name }}</span>
              <span class="ml-auto tabular-nums">{{ shown(category.totals) }}</span>
            </button>
          </li>
        </ul>

        <!-- Always takes a line, so that choosing something does not move the page. -->
        <div class="mt-3 flex min-h-5 flex-wrap gap-x-5 gap-y-1 text-sm">
          <RouterLink
            v-for="link in links"
            :key="link.label"
            :to="link.to"
            class="text-accent-typography flex items-center gap-1 font-medium hover:underline"
          >
            {{ link.label }}
            <ChevronRight class="size-4" />
          </RouterLink>
          <p v-if="!links.length" class="text-muted-foreground font-serif">
            The lighter bar is {{ trend.months[current].monthLong }} so far, which averages leave
            out.
          </p>
        </div>
      </div>
    </CardContent>
  </Card>
</template>
