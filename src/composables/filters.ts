import { ref, unref, type Ref } from 'vue'

import type { Filters } from '@/lib/filters'

export type FilterContext = {
  filters: Ref<Filters>
  setFilter: (key: string, value: any) => void
  deleteFilter: (key: string) => void
  hasFilter: (key: string) => boolean
  hasFilters: () => boolean
  clearFilters: () => void
  swoggleFilter: (key: string, value: any) => void
  toggleCategory: (id: string) => void
}

// Showing active recurrences is the default, so it doesn't count as filtering.
export const hasRecurrenceFilters = ({ filters, hasFilter }: FilterContext) =>
  (unref(filters.value.byRecurrenceStatus?.status) ?? 'active') !== 'active' ||
  hasFilter('byCategory')

export const useFilters = (initial: Filters = {}): FilterContext => {
  const filters = ref<Filters>({ ...initial } as Filters)
  const setFilter = (key: string, value: any) => {
    filters.value[key] = value
  }
  const deleteFilter = (key: string) => {
    delete filters.value[key]
  }
  const hasFilter = (key: string) => {
    return key in filters.value
  }
  const hasFilters = () => {
    return Object.keys(filters.value).length > 0
  }
  const clearFilters = () => {
    for (const key in filters.value) {
      deleteFilter(key)
    }
  }
  /** Swaps in a filter value, or removes the filter if it already has that value. */
  const swoggleFilter = (key: string, value: any) => {
    if (JSON.stringify(filters.value[key]) === JSON.stringify(value)) deleteFilter(key)
    else setFilter(key, value)
  }
  const toggleCategory = (id: string) => {
    const selected = unref(filters.value.byCategory?.categories) ?? []
    const categories = selected.includes(id)
      ? selected.filter((category) => category !== id)
      : [...selected, id]
    if (categories.length) setFilter('byCategory', { categories })
    else deleteFilter('byCategory')
  }
  return {
    filters,
    setFilter,
    deleteFilter,
    hasFilter,
    hasFilters,
    clearFilters,
    swoggleFilter,
    toggleCategory
  }
}
