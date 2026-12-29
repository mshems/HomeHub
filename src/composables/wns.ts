import { useFilters } from './filters'
import { useFilteredTransactions } from './transactions'
import type { MaybeRef, Ref } from 'vue'

import type { ICategory, ITransaction } from '@/lib/models'

/** Net totals of the transactions in need and in want categories. */
export const useWNS = (transactions: Ref<ITransaction[]>, categories: MaybeRef<ICategory[]>) => {
  const totalOf = (type: ICategory['type']) =>
    useFilteredTransactions(transactions, useFilters({ byType: { type, categories } }).filters)
      .total
  return { needsTotal: totalOf('need'), wantsTotal: totalOf('want') }
}
