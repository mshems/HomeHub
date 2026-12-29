<script setup lang="ts">
import { onClickOutside } from '@vueuse/core'
import { CalendarDays, ChevronDown, ChevronRight, Ellipsis } from 'lucide-vue-next'
import { computed, ref, useTemplateRef, watch } from 'vue'

import TrendCategoryButton from '@/components/finance/trends/TrendCategoryButton.vue'
import SegmentedControl from '@/components/form/SegmentedControl.vue'
import { Card, CardContent } from '@/components/ui/card'
import CategoryIcon from '@/components/ui/icon/CategoryIcon.vue'
import { balanceType, formatBalance } from '@/lib/balance'
import { categoryColors, defaultCategoryColor } from '@/lib/icons'
import type { ICategory, ITransaction } from '@/lib/models'
import {
  getFinishedAverage,
  getSpendingTrend,
  type ITrendLayer,
  sortForStack,
  splitLargest
} from '@/lib/trends'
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
  need: 'text-chart-highlight',
  want: 'text-chart-accent',
  save: 'text-chart-positive'
}

const trend = computed(() => getSpendingTrend(props.transactions, props.categories, props.months))
const current = computed(() => trend.value.months.length - 1)

// Choosing a month shows its amounts until it is chosen again.
const chosen = ref<number>()
const reset = () => (chosen.value = undefined)
watch(() => props.months, reset)
onClickOutside(useTemplateRef<HTMLElement>('content'), reset)
const choose = (index: number) => (chosen.value = chosen.value === index ? undefined : index)

// What the list shows: the largest categories of the chosen month, or of all months.
const groups = computed(() => splitLargest(trend.value.categories, chosen.value))

const add = (layers: ITrendLayer[]) =>
  trend.value.months.map((_, index) => layers.reduce((sum, { totals }) => sum + totals[index], 0))
const focused = computed(() =>
  split.value === 'category'
    ? trend.value.categories.find(({ id }) => id === focus.value)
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
// Bars stack the categories in the same order, except that the picked one goes to the bottom, where
// its months line up.
const layers = computed<ITrendLayer[]>(() => {
  if (split.value === 'type') return typeLayers.value
  const others = sortForStack(trend.value.categories).filter(({ id }) => id !== focused.value?.id)
  return focused.value ? [focused.value, ...others] : others
})
// Categories other than the picked one are lighter, and so is the current month, as it is not
// finished.
const segmentOpacity = (id: string, index: number) =>
  (focused.value && id !== focused.value.id ? 0.25 : 1) * (index === current.value ? 0.45 : 1)
const smallerTotals = computed(() => add(groups.value.smaller))
const layerColor = (id: string) =>
  id === COMBINED
    ? 'text-muted-foreground/50'
    : (typeColors[id] ?? categoryColors[id] ?? defaultCategoryColor)

// Saved fills the bars up to the income.
const highest = computed(() =>
  Math.max(1, ...trend.value.totals, ...(split.value === 'type' ? trend.value.income : []))
)
// Round gridlines, at most four of them above zero.
const step = computed(() => {
  const power = 10 ** Math.floor(Math.log10(highest.value / 4))
  return (
    [1, 2, 2.5, 5, 10].map((n) => n * power).find((n) => n * 4 >= highest.value) ?? highest.value
  )
})
const top = computed(() => Math.ceil(highest.value / step.value) * step.value)
const ticks = computed(() =>
  Array.from({ length: Math.round(top.value / step.value) + 1 }, (_, index) => index * step.value)
)
const height = (amount: number) => `${(amount / top.value) * 100}%`

/** Segments under this share of the chart's height are too thin to tell apart. */
const THIN = 0.02
const COMBINED = 'combined'
// What each month's bar is made of, from the bottom up. Thin categories share a segment at the top,
// except for the picked one.
const stacks = computed(() =>
  trend.value.months.map((_, index) => {
    const segments = layers.value
      .map(({ id, totals }) => ({ id, amount: totals[index] }))
      .filter(({ amount }) => amount > 0)
    const total = segments.reduce((sum, { amount }) => sum + amount, 0)
    const isThin = ({ id, amount }: (typeof segments)[number]) =>
      split.value === 'category' && id !== focused.value?.id && amount < top.value * THIN
    const thin = segments.filter(isThin)
    if (thin.length < 2) return { segments, total }
    const combined = thin.reduce((sum, { amount }) => sum + amount, 0)
    return {
      segments: [
        ...segments.filter((segment) => !isThin(segment)),
        { id: COMBINED, amount: combined }
      ],
      total
    }
  })
)

const money = (amount: number) => formatBalance(amount, true, 0)
const amount = (totals: number[]) =>
  chosen.value === undefined ? getFinishedAverage(totals) : totals[chosen.value]
const shown = (totals: number[]) => money(amount(totals))
const shareOfIncome = (totals: number[]) => {
  const income = amount(trend.value.income)
  return income > 0 ? `${Math.round((amount(totals) / income) * 100)}%` : '—'
}
// Income less spending in an average finished month.
const net = computed(
  () => getFinishedAverage(trend.value.income) - getFinishedAverage(trend.value.totals)
)
const netMoney = computed(() => formatBalance(Math.round(net.value) || 0, false, 0))
const netColor = computed(() =>
  balanceTextVariants({ variant: balanceType(Math.round(net.value)) })
)
// Listed largest first by the amounts on show. The bars keep their own order, so that a
// category stays in much the same place from bar to bar.
const sorted = (list: ITrendLayer[]) =>
  [...list].sort((a, b) => amount(b.totals) - amount(a.totals))
const largest = computed(() => sorted(groups.value.largest))
const smaller = computed(() => sorted(groups.value.smaller))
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
          <SegmentedControl
            v-model="split"
            :options="splits"
            label="Split spending"
            size="sm"
            class="bg-muted"
          />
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
              <span class="relative flex h-full w-3/5 max-w-8 flex-col justify-end">
                <!-- Rounded as a whole, so a thin top layer does not lose the corners. Solid, so that
                     gridlines do not show through lighter segments. -->
                <span
                  class="bg-card flex flex-col-reverse gap-px overflow-hidden rounded-t"
                  :style="{ height: height(stacks[index].total) }"
                >
                  <span
                    v-for="segment in stacks[index].segments"
                    :key="segment.id"
                    class="min-h-0 bg-current"
                    :class="layerColor(segment.id)"
                    :style="{
                      flex: `${segment.amount} 0 0`,
                      opacity: segmentOpacity(segment.id, index)
                    }"
                  />
                </span>
              </span>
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

        <ul
          class="mt-2 grid gap-x-5 gap-y-1 text-sm sm:grid-cols-3 sm:gap-x-8"
          :class="split === 'category' && 'grid-cols-2'"
        >
          <template v-if="split === 'category'">
            <li v-for="category in largest" :key="category.id">
              <TrendCategoryButton
                :category="category"
                :picked="focused?.id === category.id"
                @pick="pick(category.id)"
              >
                <span class="font-medium">{{ shown(category.totals) }}</span>
              </TrendCategoryButton>
            </li>
            <li v-if="smaller.length">
              <button
                type="button"
                class="hover:bg-foreground/5 focus-visible:ring-ring -mx-1.5 flex w-[calc(100%+0.75rem)] items-center gap-2 rounded-md px-1.5 py-1.5 text-left focus-visible:ring-2 focus-visible:outline-hidden"
                :aria-expanded="expanded"
                @click="expanded = !expanded"
              >
                <Ellipsis class="text-muted-foreground size-4 shrink-0" />
                <span class="truncate">{{ smaller.length }} more</span>
                <ChevronDown class="size-4 shrink-0" :class="expanded && 'rotate-180'" />
                <span class="ml-auto font-medium tabular-nums">{{ shown(smallerTotals) }}</span>
              </button>
            </li>
          </template>
          <template v-else>
            <li v-for="layer in typeLayers" :key="layer.id" class="flex items-center gap-2 py-1.5">
              <span class="grid size-4 shrink-0 place-items-center">
                <span class="size-2.5 rounded-full bg-current" :class="layerColor(layer.id)" />
              </span>
              {{ layer.name }}
              <span class="ml-auto font-medium tabular-nums">{{ shown(layer.totals) }}</span>
              <span
                class="text-muted-foreground w-10 text-right tabular-nums"
                title="Share of income"
              >
                {{ shareOfIncome(layer.totals) }}
              </span>
            </li>
          </template>
        </ul>

        <ul
          v-if="split === 'category' && expanded && smaller.length"
          class="bg-muted mt-2 grid grid-cols-2 gap-x-5 rounded-lg px-3 py-2 text-sm sm:grid-cols-3 sm:gap-x-8"
        >
          <li v-for="category in smaller" :key="category.id">
            <TrendCategoryButton
              :category="category"
              :picked="focused?.id === category.id"
              @pick="pick(category.id)"
            >
              {{ shown(category.totals) }}
            </TrendCategoryButton>
          </li>
        </ul>
      </div>
    </CardContent>
  </Card>
</template>
