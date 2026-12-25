import { useFilters } from './filters'
import { useFilteredTransactions } from './transactions'
import { ref as dbRef } from 'firebase/database'
import { computed, toValue, type Ref, type MaybeRef, type MaybeRefOrGetter } from 'vue'
import { useDatabase, useDatabaseList, useDatabaseObject } from 'vuefire'

import type { ITransaction, IUser } from '@/lib/models'

export const getUsersList = () => {
  const db = useDatabase()
  const users = useDatabaseList<IUser>(dbRef(db, 'data/users'))
  return users
}

export const getUser = (id: MaybeRefOrGetter<string | undefined>) => {
  const db = useDatabase()
  const user = useDatabaseObject<IUser>(
    () => {
      const userId = toValue(id)
      return userId ? dbRef(db, 'data/users/' + userId) : null
    },
    { reset: true }
  )
  return user
}

export const getUserByEmail = (email: MaybeRefOrGetter<string | null | undefined>) => {
  const db = useDatabase()
  const users = useDatabaseList<IUser>(() => {
    return toValue(email) ? dbRef(db, 'data/users') : null
  })
  return computed(() => {
    const userEmail = toValue(email)
    return userEmail ? users.value.find((user) => user.email === userEmail) : undefined
  })
}

export const useUserTransactions = (
  userId: MaybeRef<string>,
  transactions: Ref<ITransaction[]>
) => {
  const { filters } = useFilters({ byUser: { user_id: userId } })
  const { transactions: tx, total } = useFilteredTransactions(transactions, filters)
  return { transactions: tx, total }
}
