import { useDbList, useDbRecord } from './rtdb'
import type { MaybeRefOrGetter } from 'vue'

import type { ICategory } from '@/lib/models'

const CATEGORIES = 'data/finance/categories'

export const useCategoriesList = () => useDbList<ICategory>(CATEGORIES)

export const useCategory = (id: MaybeRefOrGetter<string | undefined>) =>
  useDbRecord<ICategory>(CATEGORIES, id)
