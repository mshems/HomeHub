<script setup lang="ts">
import { onClickOutside } from '@vueuse/core'
import { CalendarDays, ChevronDown, ChevronRight } from 'lucide-vue-next'
import { computed, ref, useTemplateRef, watch } from 'vue'

import { Card, CardContent } from '@/components/ui/card'
import CategoryIcon from '@/components/ui/icon/CategoryIcon.vue'
import { balanceType, formatBalance } from '@/lib/balance'
import { categoryColors } from '@/lib/icons'
import type { ICategory, ITransaction } from '@/lib/models'
import { getFinishedAverage, getSpendingTrend, type ITrendLayer } from '@/lib/trends'
import { balanceTextVariants } from '@/lib/variants'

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
// Saved is what was put into savings, and whatever income was not spent.
const typeLayers = computed<ITrendLayer[]>(() => {
  const { types, totals, income, months } = trend.value
  const savings = types.find(({ id }) => id === 'save')
  const saved = months.map(
    (_, index) => (savings?.totals[index] ?? 0) + Math.max(0, income[index] - totals[index])
  )
  return [
    ...types.filter(({ id }) => id !== 'save'),
    ...(saved.some((amount) => amount > 0) ? [{ id: 'save', name: 'Saved', totals: saved }] : [])
  ]
})
// The picked category goes to the bottom, where its months line up.
const layers = computed<ITrendLayer[]>(() => {
  if (split.value === 'type') return typeLayers.value
  const others = trend.value.smaller.filter(({ id }) => id !== focused.value?.id)
  return [
    ...(focused.value ? [focused.value] : []),
    ...trend.value.largest.filter(({ id }) => id !== focused.value?.id),
    ...(others.length ? [{ id: SMALLER, name: 'Smaller', totals: add(others) }] : [])
  ]
})
// What each month's bar is made of.
const stacks = computed(() =>
  trend.value.months.map((_, index) => {
    const filled = layers.value.filter(({ totals }) => totals[index] > 0)
    return { layers: filled, total: filled.reduce((sum, { totals }) => sum + totals[index], 0) }
  })
)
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

// Choosing a month shows its amounts until it is chosen again.
const chosen = ref<number>()
const reset = () => (chosen.value = undefined)
watch(() => props.months, reset)
onClickOutside(useTemplateRef<HTMLElement>('content'), reset)
const choose = (index: number) => (chosen.value = chosen.value === index ? undefined : index)

const money = (amount: number) => formatBalance(amount, true, 0)
const amount = (totals: number[]) =>
  chosen.value === undefined ? getFinishedAverage(totals) : totals[chosen.value]
const shown = (totals: number[]) => money(amount(totals))
// Income less spending in an average finished month.
const net = computed(
  () => getFinishedAverage(trend.value.income) - getFinishedAverage(trend.value.totals)
)
const netMoney = computed(() => formatBalance(Math.round(net.value) || 0, false, 0))
const netColor = computed(() =>
  balanceTextVariants({ variant: balanceType(Math.round(net.value)) })
)
// Listed largest first by the amounts on show. The bars keep their own order, so that a
// category stays in the same place from month to month.
const sorted = (list: ITrendLayer[]) =>
  [...list].sort((a, b) => amount(b.totals) - amount(a.totals))
const largest = computed(() => sorted(trend.value.largest))
const smaller = computed(() => sorted(trend.value.smaller))
const period = computed(() => {
  if (chosen.value === undefined) return 'Monthly average'
  const month = trend.value.months[chosen.value].toFormat('LLLL yyyy')
  return month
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

// The chosen month's transactions, and the picked category's page for that month or this one.
const monthLink = computed(() => {
  if (chosen.value === undefined) return
  const { month, year } = trend.value.months[chosen.value]
  return { name: 'transactions-list', query: { m: month, y: year } }
})
const categoryLink = computed(() => {
  if (!focused.value) return
  const { month, year } = trend.value.months[chosen.value ?? current.value]
  return { name: 'category-detail', params: { id: focused.value.id }, query: { m: month, y: year } }
})
</script>

<template>
  <Card>
    <CardContent class="p-4 sm:p-6">
      <div ref="content">
        <div class="flex flex-wrap-reverse items-end justify-between gap-x-3 gap-y-4">
          <div class="font-title min-w-0">
            <p class="text-muted-foreground font-sans text-sm">Monthly average net</p>
            <p class="text-3xl font-semibold tabular-nums" :class="netColor">{{ netMoney }}</p>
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

        <div class="relative mt-6 ml-11 h-56 sm:h-72">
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
              :class="chosen === index ? 'bg-chart-grid' : 'hover:bg-chart-grid/50'"
              :aria-pressed="chosen === index"
              :aria-label="`${month.toFormat('LLLL yyyy')}: ${money(headline[index])}`"
              @click="choose(index)"
            >
              <!-- The current month is lighter, as it is not finished. -->
              <span
                class="flex h-full w-3/5 max-w-8 flex-col justify-end"
                :class="index === current && 'opacity-45'"
              >
                <!-- Rounded as a whole, so a thin top layer does not lose the corners. -->
                <span
                  class="flex flex-col-reverse gap-px overflow-hidden rounded-t"
                  :style="{ height: height(stacks[index].total) }"
                >
                  <span
                    v-for="layer in stacks[index].layers"
                    :key="layer.id"
                    class="min-h-0 bg-current"
                    :class="[
                      layerColor(layer.id),
                      focused && layer.id !== focused.id && 'opacity-25'
                    ]"
                    :style="{ flex: `${layer.totals[index]} 0 0` }"
                  />
                </span>
              </span>
              <!-- Only drawn when spending went over income, across the bar like the budget's. -->
              <svg
                v-if="income && trend.totals[index] > income[index]"
                class="absolute h-px w-3/5 max-w-8"
                :style="{ bottom: height(income[index]) }"
                aria-hidden="true"
              >
                <line
                  x1="0"
                  y1="0.5"
                  x2="100%"
                  y2="0.5"
                  stroke="#000000aa"
                  stroke-dasharray="4 3"
                />
              </svg>
            </button>
          </div>
        </div>
        <div class="text-muted-foreground mt-1.5 ml-11 flex text-xs" aria-hidden="true">
          <span
            v-for="(month, index) in axis"
            :key="month.key"
            class="flex min-w-0 flex-1 flex-col items-center whitespace-nowrap"
            :class="chosen === index && 'text-foreground font-semibold'"
          >
            <span v-if="months === 12" class="sm:hidden">{{ month.name[0] }}</span>
            <span :class="months === 12 && 'hidden sm:inline'">{{ month.name }}</span>
            <span class="h-4">{{ month.year }}</span>
          </span>
        </div>

        <!-- What the amounts below are of, laid out like their rows. Its height is fixed, so that
             choosing moves nothing. -->
        <div class="mt-4 flex h-8 items-center gap-2 text-sm" aria-live="polite">
          <template v-if="focused && categoryLink">
            <CategoryIcon :category="focused.id" class="size-4 shrink-0" />
            <RouterLink
              :to="categoryLink"
              class="font-title hover:text-accent-typography focus-visible:ring-ring flex min-w-0 items-center gap-1 rounded-md font-semibold focus-visible:ring-2 focus-visible:outline-hidden"
            >
              <span class="truncate capitalize">{{ focused.name }}</span>
              <ChevronRight class="size-4 shrink-0" />
            </RouterLink>
          </template>
          <CalendarDays v-else class="text-muted-foreground size-4 shrink-0" />
          <RouterLink
            v-if="monthLink"
            :to="monthLink"
            class="font-title hover:text-accent-typography focus-visible:ring-ring flex min-w-0 flex-1 items-center gap-1 rounded-md font-semibold focus-visible:ring-2 focus-visible:outline-hidden"
          >
            <span class="truncate">{{ period }}</span>
            <ChevronRight class="size-4 shrink-0" />
            <span class="ml-auto shrink-0 pl-2 tabular-nums">
              <template v-if="focused">Total </template>{{ shown(trend.totals) }}
            </span>
          </RouterLink>
          <template v-else>
            <span class="text-muted-foreground truncate">{{ period }}</span>
            <span class="font-title ml-auto shrink-0 pl-2 font-semibold tabular-nums">
              Net <span :class="netColor">{{ netMoney }}</span>
            </span>
          </template>
        </div>

        <ul class="mt-2 grid grid-cols-2 gap-x-5 gap-y-1 text-sm sm:grid-cols-3 sm:gap-x-8">
          <template v-if="split === 'category'">
            <li v-for="category in largest" :key="category.id">
              <button
                type="button"
                class="hover:bg-foreground/5 focus-visible:ring-ring -mx-1.5 flex w-[calc(100%+0.75rem)] items-center gap-2 rounded-md px-1.5 py-1.5 text-left focus-visible:ring-2 focus-visible:outline-hidden"
                :class="focused?.id === category.id && 'bg-foreground/10 font-semibold'"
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
              <svg class="text-muted-foreground h-px w-2.5" aria-hidden="true">
                <line
                  x1="0"
                  y1="0.5"
                  x2="100%"
                  y2="0.5"
                  stroke="currentColor"
                  stroke-dasharray="4 2"
                />
              </svg>
              Income
              <span class="ml-auto font-medium tabular-nums">{{ shown(income) }}</span>
            </li>
          </template>
        </ul>

        <ul
          v-if="split === 'category' && expanded && trend.smaller.length"
          class="bg-muted mt-2 grid grid-cols-2 gap-x-5 rounded-lg px-3 py-2 text-sm sm:grid-cols-3 sm:gap-x-8"
        >
          <li v-for="category in smaller" :key="category.id">
            <button
              type="button"
              class="hover:bg-foreground/5 focus-visible:ring-ring -mx-1.5 flex w-[calc(100%+0.75rem)] items-center gap-2 rounded-md px-1.5 py-1.5 text-left focus-visible:ring-2 focus-visible:outline-hidden"
              :class="focused?.id === category.id && 'bg-foreground/10 font-semibold'"
              :aria-pressed="focused?.id === category.id"
              @click="pick(category.id)"
            >
              <CategoryIcon :category="category.id" class="size-4 shrink-0" />
              <span class="truncate capitalize">{{ category.name }}</span>
              <span class="ml-auto tabular-nums">{{ shown(category.totals) }}</span>
            </button>
          </li>
        </ul>
      </div>
    </CardContent>
  </Card>
</template>
